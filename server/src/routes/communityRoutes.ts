import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { store } from '../data/store.js';
import { badRequest, notFound } from '../lib/errors.js';
import { sendMail } from '../lib/mailer.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { calculateCouponDiscount } from '../services/pricingService.js';

const router = Router();

// ---------------- SAVED CREATIONS ----------------
const savedCreationSchema = z.object({
  name: z.string().min(2).max(80),
  menuItemSlug: z.string().min(1),
  sizeId: z.string().min(1),
  selections: z.record(z.string(), z.array(z.string())),
  isUsual: z.boolean().default(false),
});

router.get(
  '/saved-creations',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const list = await store.listSavedCreations(req.user!.sub);
      res.status(200).json({ data: list });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/saved-creations',
  requireAuth,
  validateBody(savedCreationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof savedCreationSchema>;
      const item = await store.findMenuItemBySlug(body.menuItemSlug);
      if (!item) {
        throw notFound('Menu item not found');
      }
      const created = await store.createSavedCreation({
        userId: req.user!.sub,
        ...body,
      });
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/saved-creations/:id',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const deleted = await store.deleteSavedCreation(String(req.params.id ?? ''), req.user!.sub);
      if (!deleted) {
        throw notFound('Saved creation not found');
      }
      res.status(200).json({ data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------- COUPONS VALIDATE ----------------
const validateCouponSchema = z.object({
  code: z.string().min(2).max(40),
  subtotal: z.number().int().min(0),
});

router.post(
  '/coupons/validate',
  validateBody(validateCouponSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { code, subtotal } = req.body as z.infer<typeof validateCouponSchema>;
      const coupon = await store.findCouponByCode(code);
      if (!coupon) {
        throw badRequest('COUPON_NOT_FOUND', `Coupon "${code}" not found`);
      }
      const discountAmount = calculateCouponDiscount(coupon, subtotal);
      res.status(200).json({
        data: {
          code: coupon.code,
          type: coupon.type,
          value: coupon.value,
          discountAmount,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------- RESERVATIONS ----------------
const reservationSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(6).max(30),
  partySize: z.number().int().min(1).max(12),
  dateTime: z.string().min(8),
  seatingPreference: z.enum(['window', 'courtyard', 'bar', 'quiet']).default('window'),
  notes: z.string().max(300).optional(),
});

router.post(
  '/reservations',
  validateBody(reservationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof reservationSchema>;
      const reservationCode = `RES-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const created = await store.createReservation({
        reservationCode,
        userId: req.user?.sub,
        ...body,
        status: 'confirmed',
      });

      await sendMail({
        to: created.email,
        subject: `Cremora Reservation Confirmed — ${created.reservationCode}`,
        text: `Your table for ${created.partySize} on ${created.dateTime} is confirmed (${created.reservationCode}).`,
        html: `<p>Your Cremora table for <strong>${created.partySize}</strong> on <strong>${created.dateTime}</strong> is confirmed. Code: <code>${created.reservationCode}</code></p>`,
      });

      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/reservations/mine',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const list = await store.listReservations(req.user!.sub);
      res.status(200).json({ data: list });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------- REVIEWS ----------------
const reviewSchema = z.object({
  menuItemSlug: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(5).max(600),
  userName: z.string().min(2).max(80).optional(),
});

router.get('/reviews', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = typeof req.query.slug === 'string' ? req.query.slug : undefined;
    const reviews = await store.listReviews({ slug, includeUnapproved: false });
    res.status(200).json({ data: reviews });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/reviews',
  validateBody(reviewSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof reviewSchema>;
      const created = await store.createReview({
        userId: req.user?.sub,
        userName: req.user?.name ?? body.userName ?? 'Cremora Guest',
        menuItemSlug: body.menuItemSlug,
        rating: body.rating,
        comment: body.comment,
        isApproved: true,
      });
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------- CONTACT ----------------
const contactSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  subject: z.string().min(2).max(120),
  message: z.string().min(8).max(1500),
});

router.post(
  '/contact',
  validateBody(contactSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof contactSchema>;
      await sendMail({
        to: 'hello@cremora.cafe',
        subject: `[Cremora Contact] ${body.subject}`,
        text: `From ${body.name} <${body.email}>:\n\n${body.message}`,
        html: `<p><strong>${body.name}</strong> (${body.email})</p><p>${body.message}</p>`,
      });
      res.status(200).json({ data: { sent: true } });
    } catch (err) {
      next(err);
    }
  },
);

export const communityRouter = router;
