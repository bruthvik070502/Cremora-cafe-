import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { store } from '../data/store.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { createPaymentProvider, MockPaymentProvider } from '../lib/payments/PaymentProvider.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  CAFE_TAX_RATE,
  calculateCouponDiscount,
  priceComposition,
} from '../services/pricingService.js';
import { emitOrderCreated, emitOrderStatus } from '../sockets/hub.js';
import type { OrderItemSnapshot, OrderStatus } from '../types/domain.js';

const router = Router();
const paymentProvider = createPaymentProvider();

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  New: ['Brewing', 'Cancelled'],
  Brewing: ['Ready', 'Cancelled'],
  Ready: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

const orderItemInputSchema = z.object({
  menuItemSlug: z.string().min(1),
  sizeId: z.string().min(1),
  selections: z.record(z.string(), z.array(z.string())).default({}),
  quantity: z.number().int().min(1).max(20),
});

const createOrderSchema = z.object({
  customer: z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    phone: z.string().min(6).max(30),
  }),
  fulfillmentType: z.enum(['pickup', 'dine-in', 'delivery']),
  timeSlot: z.string().min(2).max(60),
  tableNumber: z.string().max(20).optional(),
  deliveryAddress: z.string().max(300).optional(),
  items: z.array(orderItemInputSchema).min(1).max(20),
  couponCode: z.string().trim().optional(),
  tipAmount: z.number().int().min(0).max(500000).default(0),
  notes: z.string().max(400).optional(),
  autoConfirmTestPayment: z.boolean().default(false),
});

router.post(
  '/orders',
  validateBody(createOrderSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const idempotencyKey = req.header('idempotency-key')?.trim();
      if (idempotencyKey) {
        const existing = await store.findOrderByIdempotencyKey(idempotencyKey);
        if (existing) {
          res.status(200).json({ data: existing, meta: { idempotentReplay: true } });
          return;
        }
      }

      const body = req.body as z.infer<typeof createOrderSchema>;
      if (body.fulfillmentType === 'delivery' && !body.deliveryAddress?.trim()) {
        throw badRequest('DELIVERY_ADDRESS_REQUIRED', 'Delivery address is required');
      }

      // Server-side canonical recomputation of EVERY line item — never trust client prices
      const snapshots: OrderItemSnapshot[] = [];
      let subtotal = 0;

      for (const itemInput of body.items) {
        const menuItem = await store.findMenuItemBySlug(itemInput.menuItemSlug);
        const priced = priceComposition(menuItem, {
          menuItemSlug: itemInput.menuItemSlug,
          sizeId: itemInput.sizeId,
          selections: itemInput.selections,
          quantity: itemInput.quantity,
        });

        subtotal += priced.subtotal;
        snapshots.push({
          menuItemSlug: priced.menuItemSlug,
          name: priced.name,
          vessel: priced.vessel,
          sizeId: priced.sizeId,
          sizeLabel: priced.sizeLabel,
          selections: itemInput.selections,
          selectedOptionLabels: priced.breakdown.map((b) => ({
            stepId: b.stepId,
            stepTitle: b.stepTitle,
            optionId: b.optionId,
            label: b.label,
            priceDelta: b.priceDelta,
          })),
          unitPrice: priced.unitPrice,
          quantity: priced.quantity,
          lineTotal: priced.subtotal,
          calories: priced.calories,
          allergens: priced.allergens,
        });
      }

      let discountAmount = 0;
      let appliedCouponCode: string | undefined;
      if (body.couponCode) {
        const coupon = await store.findCouponByCode(body.couponCode);
        if (!coupon) {
          throw badRequest('COUPON_NOT_FOUND', `Coupon "${body.couponCode}" not found`);
        }
        discountAmount = calculateCouponDiscount(coupon, subtotal);
        appliedCouponCode = coupon.code;
        await store.incrementCouponUsage(coupon.code);
      }

      const taxable = Math.max(0, subtotal - discountAmount);
      const taxAmount = Math.round(taxable * CAFE_TAX_RATE);
      const grandTotal = taxable + taxAmount + body.tipAmount;

      const orderNumber = store.nextOrderNumber();
      const now = new Date();
      const paymentStatus = body.autoConfirmTestPayment ? 'paid' : 'pending';

      const created = await store.createOrder({
        orderNumber,
        idempotencyKey: idempotencyKey || undefined,
        userId: req.user?.sub,
        customer: body.customer,
        fulfillmentType: body.fulfillmentType,
        timeSlot: body.timeSlot,
        tableNumber: body.tableNumber,
        deliveryAddress: body.deliveryAddress,
        items: snapshots,
        subtotal,
        discountAmount,
        couponCode: appliedCouponCode,
        taxAmount,
        tipAmount: body.tipAmount,
        grandTotal,
        currency: 'INR',
        status: 'New',
        statusHistory: [{ status: 'New', at: now }],
        paymentStatus,
        paymentProvider: paymentProvider.name,
        notes: body.notes,
      });

      const intent = await paymentProvider.createPaymentIntent({
        orderId: created.id,
        amount: created.grandTotal,
        currency: created.currency,
      });

      const withIntent = await store.updateOrder(created.id, {
        paymentIntentId: intent.intentId,
      });

      const finalOrder = withIntent ?? created;
      if (finalOrder.paymentStatus === 'paid') {
        emitOrderCreated(finalOrder);
      }

      res.status(201).json({
        data: finalOrder,
        meta: { paymentIntent: intent },
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/orders', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const orders = await store.listOrders({ userId: req.user!.sub });
    res.status(200).json({ data: orders });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const order = await store.findOrderById(String(req.params.id ?? ''));
    if (!order) {
      throw notFound('Order not found');
    }
    // Allow guest tracking by order ID/number OR owner/staff access
    if (
      order.userId &&
      req.user &&
      req.user.role === 'customer' &&
      req.user.sub !== order.userId
    ) {
      throw forbidden('Cannot access another customer order');
    }
    res.status(200).json({ data: order });
  } catch (err) {
    next(err);
  }
});

const statusPatchSchema = z.object({
  status: z.enum(['New', 'Brewing', 'Ready', 'Completed', 'Cancelled']),
  note: z.string().max(200).optional(),
});

router.patch(
  '/orders/:id/status',
  requireRole('staff', 'admin'),
  validateBody(statusPatchSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const order = await store.findOrderById(String(req.params.id ?? ''));
      if (!order) {
        throw notFound('Order not found');
      }

      const { status, note } = req.body as z.infer<typeof statusPatchSchema>;
      const allowed = VALID_TRANSITIONS[order.status];
      if (!allowed.includes(status)) {
        throw badRequest(
          'INVALID_STATUS_TRANSITION',
          `Cannot transition order from ${order.status} to ${status}`,
        );
      }

      const updated = await store.updateOrder(order.id, {
        status,
        statusHistory: [...order.statusHistory, { status, at: new Date(), note }],
      });

      if (updated) {
        emitOrderStatus(updated);
      }

      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  },
);

const createIntentSchema = z.object({
  orderId: z.string().min(1),
});

router.post(
  '/payments/create-intent',
  validateBody(createIntentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { orderId } = req.body as z.infer<typeof createIntentSchema>;
      const order = await store.findOrderById(orderId);
      if (!order) {
        throw notFound('Order not found');
      }

      const intent = await paymentProvider.createPaymentIntent({
        orderId: order.id,
        amount: order.grandTotal,
        currency: order.currency,
      });

      await store.updateOrder(order.id, {
        paymentIntentId: intent.intentId,
        paymentProvider: intent.provider,
      });

      res.status(200).json({ data: intent });
    } catch (err) {
      next(err);
    }
  },
);

// Raw-body signature-verified, idempotent webhook
router.post('/payments/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body ?? {}));

    const signature =
      req.header('stripe-signature') ?? req.header('x-cremora-signature') ?? '';

    const verified = paymentProvider.verifyWebhook(rawBody, signature);

    const isNew = await store.recordWebhookEventIfNew(
      verified.provider,
      verified.eventId,
      verified.eventType,
    );

    if (!isNew) {
      res.status(200).json({ data: { received: true, duplicate: true } });
      return;
    }

    const order =
      (await store.findOrderByPaymentIntent(verified.paymentIntentId)) ??
      (verified.orderId ? await store.findOrderById(verified.orderId) : null);

    if (order) {
      if (verified.eventType === 'payment_intent.succeeded') {
        const paid = await store.updateOrder(order.id, { paymentStatus: 'paid' });
        if (paid) {
          emitOrderCreated(paid);
        }
      } else if (verified.eventType === 'payment_intent.payment_failed') {
        await store.updateOrder(order.id, { paymentStatus: 'failed' });
      }
    }

    res.status(200).json({ data: { received: true, duplicate: false } });
  } catch (err) {
    next(err);
  }
});

// Helper exported for Vitest webhook tests
export function signMockWebhookForTest(payloadJson: string): string {
  return new MockPaymentProvider().signTestPayload(payloadJson);
}

export const orderRouter = router;
