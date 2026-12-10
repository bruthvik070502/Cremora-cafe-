import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { store } from '../data/store.js';
import { notFound } from '../lib/errors.js';
import { validateBody } from '../middleware/validate.js';
import { priceComposition } from '../services/pricingService.js';

const router = Router();

const CATEGORY_LABELS: Record<string, string> = {
  'signature-iced': 'Signature & Iced Pours',
  'hot-coffee': 'Hot Specialty Coffee',
  'matcha-tea': 'Matcha, Tea & Cacao',
  bakery: 'Artisanal Bakery & Croissants',
  savoury: 'Sandwiches & Savoury',
  pizzas: 'Wood-Fired Sourdough Pizzas',
  desserts: 'Breakfast & Desserts',
};

router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await store.listMenuItems();
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }

    const categories = Object.entries(CATEGORY_LABELS).map(([id, label]) => ({
      id,
      label,
      count: counts.get(id) ?? 0,
    }));

    res.status(200).json({ data: categories });
  } catch (err) {
    next(err);
  }
});

router.get('/menu', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : undefined;
    const tag = typeof req.query.tag === 'string' ? req.query.tag.toLowerCase() : undefined;
    const featured = req.query.featured === 'true';
    const availableOnly = req.query.availableOnly === 'true';

    let items = await store.listMenuItems();

    if (category && category !== 'all') {
      items = items.filter((i) => i.category === category);
    }
    if (featured) {
      items = items.filter((i) => i.isFeatured);
    }
    if (availableOnly) {
      items = items.filter((i) => i.isAvailable);
    }
    if (tag) {
      items = items.filter((i) => i.tags.some((t) => t.toLowerCase() === tag));
    }
    if (q) {
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }

    res.status(200).json({ data: items, meta: { total: items.length } });
  } catch (err) {
    next(err);
  }
});

router.get('/menu/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = String(req.params.slug ?? '');
    const item = await store.findMenuItemBySlug(slug);
    if (!item) {
      throw notFound(`Menu item "${slug}" not found`);
    }
    res.status(200).json({ data: item });
  } catch (err) {
    next(err);
  }
});

const composePriceSchema = z.object({
  menuItemSlug: z.string().min(1),
  sizeId: z.string().min(1),
  selections: z.record(z.string(), z.array(z.string())).default({}),
  quantity: z.number().int().min(1).max(20).default(1),
  couponCode: z.string().trim().min(1).optional(),
});

router.post(
  '/compose/price',
  validateBody(composePriceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload = req.body as z.infer<typeof composePriceSchema>;
      const item = await store.findMenuItemBySlug(payload.menuItemSlug);
      const coupon = payload.couponCode
        ? await store.findCouponByCode(payload.couponCode)
        : null;

      const priced = priceComposition(item, payload, coupon);
      res.status(200).json({ data: priced });
    } catch (err) {
      next(err);
    }
  },
);

export const menuRouter = router;
