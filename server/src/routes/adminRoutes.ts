import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { store } from '../data/store.js';
import { badRequest, notFound } from '../lib/errors.js';
import { requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { emitMenuAvailability } from '../sockets/hub.js';
import type { MenuItemRecord } from '../types/domain.js';

const router = Router();

// All admin routes require staff or admin role
router.use(requireRole('staff', 'admin'));

router.get('/orders', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const orders = await store.listOrders({ status });
    res.status(200).json({ data: orders });
  } catch (err) {
    next(err);
  }
});

const availabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
  optionUpdates: z
    .array(
      z.object({
        stepId: z.string().min(1),
        optionId: z.string().min(1),
        available: z.boolean(),
      }),
    )
    .optional(),
});

router.patch(
  '/menu/:id/availability',
  validateBody(availabilitySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idParam = String(req.params.id ?? '');
      const item =
        (await store.findMenuItemById(idParam)) ??
        (await store.findMenuItemBySlug(idParam));
      if (!item) {
        throw notFound('Menu item not found');
      }

      const body = req.body as z.infer<typeof availabilitySchema>;
      const nextIsAvailable = body.isAvailable ?? item.isAvailable;
      const nextSteps = item.steps.map((step) => ({
        ...step,
        options: step.options.map((opt) => {
          const match = body.optionUpdates?.find(
            (u) => u.stepId === step.id && u.optionId === opt.id,
          );
          return match ? { ...opt, available: match.available } : opt;
        }),
      }));

      const updated = await store.updateMenuItem(item.id, {
        isAvailable: nextIsAvailable,
        steps: nextSteps,
      });

      emitMenuAvailability({
        menuItemSlug: item.slug,
        isAvailable: nextIsAvailable,
        optionUpdates: body.optionUpdates,
      });

      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  },
);

const menuCreateSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(120),
  category: z.enum([
    'signature-iced',
    'hot-coffee',
    'matcha-tea',
    'bakery',
    'savoury',
    'pizzas',
    'desserts',
  ]),
  description: z.string().min(5).max(600),
  basePrice: z.number().int().min(0),
  image: z.string().default(''),
  vessel: z.enum(['tall-glass', 'mug', 'cup-and-saucer', 'plate', 'box', 'bowl']),
  ghostWord: z.string().min(1).max(40),
  finalGhostWord: z.string().default('enjoy'),
  isHot: z.boolean().default(false),
  latteArt: z.enum(['none', 'heart', 'rosetta']).optional(),
  sizes: z.array(z.any()).min(1),
  steps: z.array(z.any()).default([]),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  baseCalories: z.number().int().min(0).default(0),
  allergens: z.array(z.string()).default([]),
  sortOrder: z.number().int().default(99),
});

router.post(
  '/menu',
  requireRole('admin'),
  validateBody(menuCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body as Omit<MenuItemRecord, 'id'>;
      const existing = await store.findMenuItemBySlug(data.slug);
      if (existing) {
        throw badRequest('SLUG_EXISTS', `Menu item slug "${data.slug}" already exists`);
      }
      const created = await store.createMenuItem(data);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/menu/:id',
  requireRole('admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idParam = String(req.params.id ?? '');
      const item =
        (await store.findMenuItemById(idParam)) ??
        (await store.findMenuItemBySlug(idParam));
      if (!item) {
        throw notFound('Menu item not found');
      }
      const updated = await store.updateMenuItem(item.id, req.body as Partial<MenuItemRecord>);
      if (updated) {
        emitMenuAvailability({
          menuItemSlug: updated.slug,
          isAvailable: updated.isAvailable,
        });
      }
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/menu/:id',
  requireRole('admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ok = await store.deleteMenuItem(String(req.params.id ?? ''));
      if (!ok) {
        throw notFound('Menu item not found');
      }
      res.status(200).json({ data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/coupons', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const coupons = await store.listCoupons();
    res.status(200).json({ data: coupons });
  } catch (err) {
    next(err);
  }
});

const couponCreateSchema = z.object({
  code: z.string().min(2).max(40).transform((s) => s.toUpperCase().trim()),
  type: z.enum(['percent', 'fixed']),
  value: z.number().int().min(1),
  minOrderAmount: z.number().int().min(0).default(0),
  maxDiscount: z.number().int().min(0).optional(),
  usageLimit: z.number().int().min(1).optional(),
  isActive: z.boolean().default(true),
});

router.post(
  '/coupons',
  requireRole('admin'),
  validateBody(couponCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof couponCreateSchema>;
      const created = await store.createCoupon({ ...body, usedCount: 0 });
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  '/coupons/:id',
  requireRole('admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await store.updateCoupon(String(req.params.id ?? ''), req.body);
      if (!updated) throw notFound('Coupon not found');
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/coupons/:id',
  requireRole('admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ok = await store.deleteCoupon(String(req.params.id ?? ''));
      if (!ok) throw notFound('Coupon not found');
      res.status(200).json({ data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/reservations', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await store.listReservations();
    res.status(200).json({ data: list });
  } catch (err) {
    next(err);
  }
});

router.patch('/reservations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await store.updateReservation(String(req.params.id ?? ''), req.body);
    if (!updated) throw notFound('Reservation not found');
    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/reviews', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await store.listReviews({ includeUnapproved: true });
    res.status(200).json({ data: list });
  } catch (err) {
    next(err);
  }
});

router.patch('/reviews/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await store.updateReview(String(req.params.id ?? ''), req.body);
    if (!updated) throw notFound('Review not found');
    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/customers', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await store.listUsers();
    const orders = await store.listOrders();
    const summaries = users.map((u) => {
      const userOrders = orders.filter((o) => o.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone ?? '',
        role: u.role,
        orderCount: userOrders.length,
        totalSpent: userOrders.reduce((sum, o) => sum + o.grandTotal, 0),
        createdAt: u.createdAt,
      };
    });
    res.status(200).json({ data: summaries });
  } catch (err) {
    next(err);
  }
});

router.get('/analytics', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const orders = await store.listOrders();
    const paidOrActive = orders.filter((o) => o.status !== 'Cancelled');
    const totalRevenue = paidOrActive.reduce((sum, o) => sum + o.grandTotal, 0);
    const totalOrders = orders.length;
    const avgOrderValue = paidOrActive.length > 0 ? Math.round(totalRevenue / paidOrActive.length) : 0;

    const itemCounts = new Map<string, { name: string; count: number; revenue: number }>();
    const addonCounts = new Map<string, number>();

    for (const order of paidOrActive) {
      for (const item of order.items) {
        const current = itemCounts.get(item.menuItemSlug) ?? {
          name: item.name,
          count: 0,
          revenue: 0,
        };
        current.count += item.quantity;
        current.revenue += item.lineTotal;
        itemCounts.set(item.menuItemSlug, current);

        for (const opt of item.selectedOptionLabels) {
          addonCounts.set(opt.label, (addonCounts.get(opt.label) ?? 0) + item.quantity);
        }
      }
    }

    const topItems = Array.from(itemCounts.entries())
      .map(([slug, v]) => ({ slug, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    const popularAddons = Array.from(addonCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const byStatus = ['New', 'Brewing', 'Ready', 'Completed', 'Cancelled'].map((status) => ({
      status,
      count: orders.filter((o) => o.status === status).length,
    }));

    res.status(200).json({
      data: {
        totalRevenue,
        totalOrders,
        avgOrderValue,
        topItems,
        popularAddons,
        byStatus,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Validated image-URL / base64 upload endpoint for photoreal layers
const uploadSchema = z.object({
  filename: z.string().min(3).max(120),
  mimeType: z.enum(['image/png', 'image/webp', 'image/jpeg', 'image/svg+xml']),
  dataUrl: z.string().startsWith('data:image/').max(1_500_000),
});

router.post(
  '/uploads',
  requireRole('admin'),
  validateBody(uploadSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof uploadSchema>;
      // RISK: Inline dataUrl echo is used for local/demo mode; production deploys should upload to S3/Cloudflare R2/Cloudinary.
      res.status(201).json({
        data: {
          url: body.dataUrl,
          filename: body.filename,
          mimeType: body.mimeType,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

export const adminRouter = router;
