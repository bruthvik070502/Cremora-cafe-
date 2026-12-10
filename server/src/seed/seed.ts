import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { logger } from '../lib/logger.js';
import { MenuItemModel } from '../models/MenuItem.js';
import { CouponModel, ReviewModel } from '../models/Supporting.js';
import { UserModel } from '../models/User.js';
import { SEED_MENU_ITEMS } from './menuSeedData.js';

export const SEED_COUPONS = [
  {
    code: 'WELCOME10',
    type: 'percent' as const,
    value: 10,
    minOrderAmount: 20000,
    maxDiscount: 10000,
    usageLimit: 500,
    usedCount: 12,
    isActive: true,
  },
  {
    code: 'POUR50',
    type: 'fixed' as const,
    value: 5000,
    minOrderAmount: 30000,
    usageLimit: 200,
    usedCount: 4,
    isActive: true,
  },
];

export const SEED_REVIEWS = [
  {
    userName: 'Aarav M.',
    menuItemSlug: 'the-tiramisu-pour',
    rating: 5,
    comment:
      'Watching the pistachio praline marble through cold oat milk and tasting that mascarpone cap with Dutch cocoa is genuinely unforgettable.',
    isApproved: true,
  },
  {
    userName: 'Elena K.',
    menuItemSlug: 'almond-croissant',
    rating: 5,
    comment:
      'Slicing the warm croissant open for Sicilian pistachio cream felt like Paris meets Milan. Shatteringly flaky crust.',
    isApproved: true,
  },
  {
    userName: 'Rohan S.',
    menuItemSlug: 'pistachio-matcha',
    rating: 5,
    comment:
      'First-harvest Uji matcha balanced against toasted pistachio without being overly sweet. My daily ritual now.',
    isApproved: true,
  },
];

async function runSeed(): Promise<void> {
  const connected = await connectDatabase();
  if (!connected) {
    logger.error('Cannot run standalone seed script without MongoDB connection');
    process.exit(1);
  }

  for (const item of SEED_MENU_ITEMS) {
    await MenuItemModel.findOneAndUpdate({ slug: item.slug }, item, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });
  }

  for (const coupon of SEED_COUPONS) {
    await CouponModel.findOneAndUpdate({ code: coupon.code }, coupon, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });
  }

  const demoPasswordHash = await bcrypt.hash('Cremora@2026', 12);
  const demoUsers = [
    { email: 'admin@cremora.cafe', name: 'Cremora Atelier Admin', role: 'admin', passwordHash: demoPasswordHash },
    { email: 'barista@cremora.cafe', name: 'Head Barista', role: 'staff', passwordHash: demoPasswordHash },
    { email: 'guest@cremora.cafe', name: 'Maya Kapoor', role: 'customer', passwordHash: demoPasswordHash },
  ];

  for (const user of demoUsers) {
    await UserModel.findOneAndUpdate(
      { email: user.email },
      { $setOnInsert: user },
      { upsert: true, new: true },
    );
  }

  const existingReviews = await ReviewModel.countDocuments();
  if (existingReviews === 0) {
    await ReviewModel.insertMany(SEED_REVIEWS);
  }

  logger.info(
    { menuItems: SEED_MENU_ITEMS.length, coupons: SEED_COUPONS.length },
    'Cremora seed completed',
  );
  await disconnectDatabase();
}

const isDirectRun =
  process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');

if (isDirectRun) {
  runSeed().catch((err) => {
    logger.error({ err }, 'Seed failed');
    process.exit(1);
  });
}
