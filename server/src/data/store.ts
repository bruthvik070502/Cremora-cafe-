import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { getDatabaseStatus } from '../config/db.js';
import { MenuItemModel } from '../models/MenuItem.js';
import { OrderModel } from '../models/Order.js';
import {
  CouponModel,
  ReservationModel,
  ReviewModel,
  SavedCreationModel,
  WebhookEventModel,
} from '../models/Supporting.js';
import { UserModel } from '../models/User.js';
import { SEED_MENU_ITEMS } from '../seed/menuSeedData.js';
import { SEED_COUPONS, SEED_REVIEWS } from '../seed/seed.js';
import type {
  CouponRecord,
  MenuItemRecord,
  OrderRecord,
  ReservationRecord,
  ReviewRecord,
  SavedCreationRecord,
  UserRecord,
  WebhookEventRecord,
} from '../types/domain.js';

function clone<T>(value: T): T {
  return structuredClone(value);
}

function normalizeDoc<T extends { id?: string }>(doc: unknown): T {
  const plain =
    typeof doc === 'object' && doc !== null && 'toObject' in doc
      ? (doc as { toObject: () => Record<string, unknown> }).toObject()
      : ({ ...(doc as Record<string, unknown>) } as Record<string, unknown>);
  if (plain._id && !plain.id) {
    plain.id = String(plain._id);
  }
  delete plain._id;
  delete plain.__v;
  return plain as T;
}

class DataStore {
  private menuItems: MenuItemRecord[] = [];
  private users: UserRecord[] = [];
  private orders: OrderRecord[] = [];
  private coupons: CouponRecord[] = [];
  private savedCreations: SavedCreationRecord[] = [];
  private reservations: ReservationRecord[] = [];
  private reviews: ReviewRecord[] = [];
  private webhookEvents: WebhookEventRecord[] = [];
  private initialized = false;
  private orderSeq = 100;

  async init(): Promise<void> {
    if (this.initialized) {
      return;
    }

    this.menuItems = SEED_MENU_ITEMS.map((item, idx) => ({
      ...clone(item),
      id: `menu-${idx + 1}`,
    }));

    this.coupons = SEED_COUPONS.map((c, idx) => ({
      ...clone(c),
      id: `coupon-${idx + 1}`,
    }));

    this.reviews = SEED_REVIEWS.map((r, idx) => ({
      ...clone(r),
      id: `rev-${idx + 1}`,
      createdAt: new Date(Date.now() - (idx + 1) * 86_400_000),
    }));

    const demoHash = await bcrypt.hash('Cremora@2026', 10);
    this.users = [
      {
        id: 'user-admin',
        email: 'admin@cremora.cafe',
        name: 'Cremora Atelier Admin',
        phone: '+91 98200 10001',
        passwordHash: demoHash,
        role: 'admin',
        refreshTokens: [],
        createdAt: new Date(Date.now() - 10 * 86_400_000),
      },
      {
        id: 'user-staff',
        email: 'barista@cremora.cafe',
        name: 'Head Barista',
        phone: '+91 98200 10002',
        passwordHash: demoHash,
        role: 'staff',
        refreshTokens: [],
        createdAt: new Date(Date.now() - 9 * 86_400_000),
      },
      {
        id: 'user-guest',
        email: 'guest@cremora.cafe',
        name: 'Maya Kapoor',
        phone: '+91 98200 10003',
        passwordHash: demoHash,
        role: 'customer',
        refreshTokens: [],
        defaultAddress: '14 Bandra West, Pali Hill, Mumbai',
        createdAt: new Date(Date.now() - 8 * 86_400_000),
      },
    ];

    this.savedCreations = [
      {
        id: 'saved-1',
        userId: 'user-guest',
        name: 'My Morning Tiramisu Pour',
        menuItemSlug: 'the-tiramisu-pour',
        sizeId: 'regular',
        selections: {
          ice: ['ice-standard'],
          milk: ['milk-oat'],
          pistachio: ['pistachio-sicilian'],
          espresso: ['espresso-double'],
          'tiramisu-cream': ['cream-mascarpone'],
          'cocoa-dust': ['cocoa-dutch'],
          crunch: ['crunch-pistachio'],
        },
        isUsual: true,
        createdAt: new Date(Date.now() - 2 * 86_400_000),
      },
    ];

    // Seed one sample active order for Admin Kanban visibility
    this.orders = [
      {
        id: 'order-seed-1',
        orderNumber: 'CRM-2026-0100',
        userId: 'user-guest',
        customer: {
          name: 'Maya Kapoor',
          email: 'guest@cremora.cafe',
          phone: '+91 98200 10003',
        },
        fulfillmentType: 'dine-in',
        timeSlot: 'Now (10–15 min)',
        tableNumber: 'T4',
        items: [
          {
            menuItemSlug: 'the-tiramisu-pour',
            name: 'The Tiramisu Pour',
            vessel: 'tall-glass',
            sizeId: 'regular',
            sizeLabel: 'Regular (300 ml)',
            selections: {
              ice: ['ice-standard'],
              milk: ['milk-oat'],
              pistachio: ['pistachio-sicilian'],
              espresso: ['espresso-double'],
              'tiramisu-cream': ['cream-mascarpone'],
              'cocoa-dust': ['cocoa-dutch'],
              crunch: ['crunch-pistachio'],
            },
            selectedOptionLabels: [
              { stepId: 'ice', stepTitle: 'Ice', optionId: 'ice-standard', label: 'Crystal Cubes', priceDelta: 0 },
              { stepId: 'milk', stepTitle: 'Cold Milk', optionId: 'milk-oat', label: 'Oat Milk', priceDelta: 3000 },
              { stepId: 'pistachio', stepTitle: 'Pistachio Swirl', optionId: 'pistachio-sicilian', label: 'Sicilian Pistachio', priceDelta: 5000 },
              { stepId: 'espresso', stepTitle: 'Espresso', optionId: 'espresso-double', label: 'Double Ristretto', priceDelta: 0 },
              { stepId: 'tiramisu-cream', stepTitle: 'Tiramisu Cream', optionId: 'cream-mascarpone', label: 'Tiramisu Cream', priceDelta: 4000 },
              { stepId: 'cocoa-dust', stepTitle: 'Cocoa Dust', optionId: 'cocoa-dutch', label: 'Dutch Cocoa Dust', priceDelta: 1500 },
              { stepId: 'crunch', stepTitle: 'The Crunch', optionId: 'crunch-pistachio', label: 'Pistachio Crumble', priceDelta: 3500 },
            ],
            unitPrice: 45000,
            quantity: 1,
            lineTotal: 45000,
            calories: 435,
            allergens: ['dairy', 'gluten', 'tree-nuts'],
          },
        ],
        subtotal: 45000,
        discountAmount: 0,
        taxAmount: 2250,
        tipAmount: 2000,
        grandTotal: 49250,
        currency: 'INR',
        status: 'Brewing',
        statusHistory: [
          { status: 'New', at: new Date(Date.now() - 480_000) },
          { status: 'Brewing', at: new Date(Date.now() - 240_000) },
        ],
        paymentStatus: 'paid',
        paymentProvider: 'mock',
        paymentIntentId: 'pi_mock_seed_0100',
        createdAt: new Date(Date.now() - 480_000),
        updatedAt: new Date(Date.now() - 240_000),
      },
    ];

    this.reservations = [
      {
        id: 'res-seed-1',
        reservationCode: 'RES-2026-8841',
        userId: 'user-guest',
        name: 'Maya Kapoor',
        email: 'guest@cremora.cafe',
        phone: '+91 98200 10003',
        partySize: 2,
        dateTime: new Date(Date.now() + 86_400_000).toISOString(),
        seatingPreference: 'window',
        notes: 'Afternoon sunlit table near the olive tree',
        status: 'confirmed',
        createdAt: new Date(Date.now() - 3600_000),
      },
    ];

    this.initialized = true;

    // If MongoDB is live and empty, auto-seed menu & coupons
    if (this.useMongo()) {
      const count = await MenuItemModel.countDocuments();
      if (count === 0) {
        await MenuItemModel.insertMany(SEED_MENU_ITEMS);
        await CouponModel.insertMany(SEED_COUPONS);
        await ReviewModel.insertMany(SEED_REVIEWS);
      }
    }
  }

  private useMongo(): boolean {
    return getDatabaseStatus() === 'connected';
  }

  // ---------------- MENU ----------------
  async listMenuItems(): Promise<MenuItemRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const docs = await MenuItemModel.find().sort({ sortOrder: 1, name: 1 }).lean();
      return docs.map((d) => normalizeDoc<MenuItemRecord>(d));
    }
    return clone(this.menuItems).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async findMenuItemBySlug(slug: string): Promise<MenuItemRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await MenuItemModel.findOne({ slug }).lean();
      return doc ? normalizeDoc<MenuItemRecord>(doc) : null;
    }
    const found = this.menuItems.find((m) => m.slug === slug);
    return found ? clone(found) : null;
  }

  async findMenuItemById(id: string): Promise<MenuItemRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await MenuItemModel.findById(id).lean();
      return doc ? normalizeDoc<MenuItemRecord>(doc) : null;
    }
    const found = this.menuItems.find((m) => m.id === id);
    return found ? clone(found) : null;
  }

  async createMenuItem(data: Omit<MenuItemRecord, 'id'>): Promise<MenuItemRecord> {
    await this.init();
    if (this.useMongo()) {
      const created = await MenuItemModel.create(data);
      return normalizeDoc<MenuItemRecord>(created);
    }
    const record: MenuItemRecord = {
      ...clone(data),
      id: `menu-${crypto.randomUUID().slice(0, 8)}`,
    };
    this.menuItems.push(record);
    return clone(record);
  }

  async updateMenuItem(
    id: string,
    patch: Partial<Omit<MenuItemRecord, 'id'>>,
  ): Promise<MenuItemRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const updated = await MenuItemModel.findByIdAndUpdate(id, patch, { new: true }).lean();
      return updated ? normalizeDoc<MenuItemRecord>(updated) : null;
    }
    const idx = this.menuItems.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    const updated: MenuItemRecord = { ...this.menuItems[idx]!, ...clone(patch), id };
    this.menuItems[idx] = updated;
    return clone(updated);
  }

  async deleteMenuItem(id: string): Promise<boolean> {
    await this.init();
    if (this.useMongo()) {
      const res = await MenuItemModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    const before = this.menuItems.length;
    this.menuItems = this.menuItems.filter((m) => m.id !== id);
    return this.menuItems.length < before;
  }

  // ---------------- USERS ----------------
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    await this.init();
    const norm = email.toLowerCase().trim();
    if (this.useMongo()) {
      const doc = await UserModel.findOne({ email: norm }).lean();
      return doc ? normalizeDoc<UserRecord>(doc) : null;
    }
    const found = this.users.find((u) => u.email === norm);
    return found ? clone(found) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await UserModel.findById(id).lean();
      return doc ? normalizeDoc<UserRecord>(doc) : null;
    }
    const found = this.users.find((u) => u.id === id);
    return found ? clone(found) : null;
  }

  async findUserByResetHash(hash: string): Promise<UserRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await UserModel.findOne({
        passwordResetTokenHash: hash,
        passwordResetExpiresAt: { $gt: new Date() },
      }).lean();
      return doc ? normalizeDoc<UserRecord>(doc) : null;
    }
    const now = Date.now();
    const found = this.users.find(
      (u) =>
        u.passwordResetTokenHash === hash &&
        u.passwordResetExpiresAt &&
        u.passwordResetExpiresAt.getTime() > now,
    );
    return found ? clone(found) : null;
  }

  async createUser(data: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    await this.init();
    if (this.useMongo()) {
      const created = await UserModel.create(data);
      return normalizeDoc<UserRecord>(created);
    }
    const record: UserRecord = {
      ...clone(data),
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date(),
    };
    this.users.push(record);
    return clone(record);
  }

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const updated = await UserModel.findByIdAndUpdate(id, patch, { new: true }).lean();
      return updated ? normalizeDoc<UserRecord>(updated) : null;
    }
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    const updated: UserRecord = { ...this.users[idx]!, ...clone(patch), id };
    this.users[idx] = updated;
    return clone(updated);
  }

  async listUsers(): Promise<UserRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const docs = await UserModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d) => normalizeDoc<UserRecord>(d));
    }
    return clone(this.users);
  }

  // ---------------- COUPONS ----------------
  async findCouponByCode(code: string): Promise<CouponRecord | null> {
    await this.init();
    const norm = code.toUpperCase().trim();
    if (this.useMongo()) {
      const doc = await CouponModel.findOne({ code: norm }).lean();
      return doc ? normalizeDoc<CouponRecord>(doc) : null;
    }
    const found = this.coupons.find((c) => c.code === norm);
    return found ? clone(found) : null;
  }

  async listCoupons(): Promise<CouponRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const docs = await CouponModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d) => normalizeDoc<CouponRecord>(d));
    }
    return clone(this.coupons);
  }

  async createCoupon(data: Omit<CouponRecord, 'id'>): Promise<CouponRecord> {
    await this.init();
    if (this.useMongo()) {
      const created = await CouponModel.create(data);
      return normalizeDoc<CouponRecord>(created);
    }
    const record: CouponRecord = { ...clone(data), id: `coupon-${crypto.randomUUID().slice(0, 8)}` };
    this.coupons.push(record);
    return clone(record);
  }

  async updateCoupon(id: string, patch: Partial<CouponRecord>): Promise<CouponRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const updated = await CouponModel.findByIdAndUpdate(id, patch, { new: true }).lean();
      return updated ? normalizeDoc<CouponRecord>(updated) : null;
    }
    const idx = this.coupons.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const updated = { ...this.coupons[idx]!, ...clone(patch), id };
    this.coupons[idx] = updated;
    return clone(updated);
  }

  async deleteCoupon(id: string): Promise<boolean> {
    await this.init();
    if (this.useMongo()) {
      return Boolean(await CouponModel.findByIdAndDelete(id));
    }
    const before = this.coupons.length;
    this.coupons = this.coupons.filter((c) => c.id !== id);
    return this.coupons.length < before;
  }

  async incrementCouponUsage(code: string): Promise<void> {
    await this.init();
    const norm = code.toUpperCase().trim();
    if (this.useMongo()) {
      await CouponModel.updateOne({ code: norm }, { $inc: { usedCount: 1 } });
      return;
    }
    const coupon = this.coupons.find((c) => c.code === norm);
    if (coupon) coupon.usedCount += 1;
  }

  // ---------------- ORDERS ----------------
  nextOrderNumber(): string {
    this.orderSeq += 1;
    return `CRM-2026-${String(this.orderSeq).padStart(4, '0')}`;
  }

  async findOrderByIdempotencyKey(key: string): Promise<OrderRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await OrderModel.findOne({ idempotencyKey: key }).lean();
      return doc ? normalizeDoc<OrderRecord>(doc) : null;
    }
    const found = this.orders.find((o) => o.idempotencyKey === key);
    return found ? clone(found) : null;
  }

  async findOrderById(id: string): Promise<OrderRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await OrderModel.findById(id).lean();
      return doc ? normalizeDoc<OrderRecord>(doc) : null;
    }
    const found = this.orders.find((o) => o.id === id || o.orderNumber === id);
    return found ? clone(found) : null;
  }

  async findOrderByPaymentIntent(intentId: string): Promise<OrderRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const doc = await OrderModel.findOne({ paymentIntentId: intentId }).lean();
      return doc ? normalizeDoc<OrderRecord>(doc) : null;
    }
    const found = this.orders.find((o) => o.paymentIntentId === intentId);
    return found ? clone(found) : null;
  }

  async createOrder(
    data: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<OrderRecord> {
    await this.init();
    if (this.useMongo()) {
      const created = await OrderModel.create(data);
      return normalizeDoc<OrderRecord>(created);
    }
    const now = new Date();
    const record: OrderRecord = {
      ...clone(data),
      id: `order-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: now,
      updatedAt: now,
    };
    this.orders.unshift(record);
    return clone(record);
  }

  async updateOrder(id: string, patch: Partial<OrderRecord>): Promise<OrderRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const updated = await OrderModel.findByIdAndUpdate(id, patch, { new: true }).lean();
      return updated ? normalizeDoc<OrderRecord>(updated) : null;
    }
    const idx = this.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    const updated: OrderRecord = {
      ...this.orders[idx]!,
      ...clone(patch),
      id,
      updatedAt: new Date(),
    };
    this.orders[idx] = updated;
    return clone(updated);
  }

  async listOrders(filter?: { userId?: string; status?: string }): Promise<OrderRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const query: Record<string, unknown> = {};
      if (filter?.userId) query.userId = filter.userId;
      if (filter?.status) query.status = filter.status;
      const docs = await OrderModel.find(query).sort({ createdAt: -1 }).lean();
      return docs.map((d) => normalizeDoc<OrderRecord>(d));
    }
    return clone(
      this.orders.filter((o) => {
        if (filter?.userId && o.userId !== filter.userId) return false;
        if (filter?.status && o.status !== filter.status) return false;
        return true;
      }),
    );
  }

  // ---------------- SAVED CREATIONS ----------------
  async listSavedCreations(userId: string): Promise<SavedCreationRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const docs = await SavedCreationModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return docs.map((d) => normalizeDoc<SavedCreationRecord>(d));
    }
    return clone(this.savedCreations.filter((s) => s.userId === userId));
  }

  async createSavedCreation(
    data: Omit<SavedCreationRecord, 'id' | 'createdAt'>,
  ): Promise<SavedCreationRecord> {
    await this.init();
    if (this.useMongo()) {
      if (data.isUsual) {
        await SavedCreationModel.updateMany({ userId: data.userId }, { isUsual: false });
      }
      const created = await SavedCreationModel.create(data);
      return normalizeDoc<SavedCreationRecord>(created);
    }
    if (data.isUsual) {
      for (const s of this.savedCreations) {
        if (s.userId === data.userId) s.isUsual = false;
      }
    }
    const record: SavedCreationRecord = {
      ...clone(data),
      id: `saved-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date(),
    };
    this.savedCreations.unshift(record);
    return clone(record);
  }

  async deleteSavedCreation(id: string, userId: string): Promise<boolean> {
    await this.init();
    if (this.useMongo()) {
      const res = await SavedCreationModel.findOneAndDelete({ _id: id, userId });
      return Boolean(res);
    }
    const before = this.savedCreations.length;
    this.savedCreations = this.savedCreations.filter((s) => !(s.id === id && s.userId === userId));
    return this.savedCreations.length < before;
  }

  // ---------------- RESERVATIONS ----------------
  async listReservations(userId?: string): Promise<ReservationRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const query = userId ? { userId } : {};
      const docs = await ReservationModel.find(query).sort({ createdAt: -1 }).lean();
      return docs.map((d) => normalizeDoc<ReservationRecord>(d));
    }
    return clone(
      userId ? this.reservations.filter((r) => r.userId === userId) : this.reservations,
    );
  }

  async createReservation(
    data: Omit<ReservationRecord, 'id' | 'createdAt'>,
  ): Promise<ReservationRecord> {
    await this.init();
    if (this.useMongo()) {
      const created = await ReservationModel.create(data);
      return normalizeDoc<ReservationRecord>(created);
    }
    const record: ReservationRecord = {
      ...clone(data),
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date(),
    };
    this.reservations.unshift(record);
    return clone(record);
  }

  async updateReservation(
    id: string,
    patch: Partial<ReservationRecord>,
  ): Promise<ReservationRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const updated = await ReservationModel.findByIdAndUpdate(id, patch, { new: true }).lean();
      return updated ? normalizeDoc<ReservationRecord>(updated) : null;
    }
    const idx = this.reservations.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const updated = { ...this.reservations[idx]!, ...clone(patch), id };
    this.reservations[idx] = updated;
    return clone(updated);
  }

  // ---------------- REVIEWS ----------------
  async listReviews(filter?: { slug?: string; includeUnapproved?: boolean }): Promise<ReviewRecord[]> {
    await this.init();
    if (this.useMongo()) {
      const query: Record<string, unknown> = {};
      if (filter?.slug) query.menuItemSlug = filter.slug;
      if (!filter?.includeUnapproved) query.isApproved = true;
      const docs = await ReviewModel.find(query).sort({ createdAt: -1 }).lean();
      return docs.map((d) => normalizeDoc<ReviewRecord>(d));
    }
    return clone(
      this.reviews.filter((r) => {
        if (filter?.slug && r.menuItemSlug !== filter.slug) return false;
        if (!filter?.includeUnapproved && !r.isApproved) return false;
        return true;
      }),
    );
  }

  async createReview(data: Omit<ReviewRecord, 'id' | 'createdAt'>): Promise<ReviewRecord> {
    await this.init();
    if (this.useMongo()) {
      const created = await ReviewModel.create(data);
      return normalizeDoc<ReviewRecord>(created);
    }
    const record: ReviewRecord = {
      ...clone(data),
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date(),
    };
    this.reviews.unshift(record);
    return clone(record);
  }

  async updateReview(id: string, patch: Partial<ReviewRecord>): Promise<ReviewRecord | null> {
    await this.init();
    if (this.useMongo()) {
      const updated = await ReviewModel.findByIdAndUpdate(id, patch, { new: true }).lean();
      return updated ? normalizeDoc<ReviewRecord>(updated) : null;
    }
    const idx = this.reviews.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const updated = { ...this.reviews[idx]!, ...clone(patch), id };
    this.reviews[idx] = updated;
    return clone(updated);
  }

  // ---------------- WEBHOOK IDEMPOTENCY ----------------
  async recordWebhookEventIfNew(
    provider: string,
    eventId: string,
    eventType: string,
  ): Promise<boolean> {
    await this.init();
    if (this.useMongo()) {
      try {
        await WebhookEventModel.create({ provider, eventId, eventType, processedAt: new Date() });
        return true;
      } catch (err: unknown) {
        if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
          return false;
        }
        throw err;
      }
    }
    const exists = this.webhookEvents.some((e) => e.provider === provider && e.eventId === eventId);
    if (exists) return false;
    this.webhookEvents.push({
      id: `wh-${crypto.randomUUID().slice(0, 8)}`,
      provider,
      eventId,
      eventType,
      processedAt: new Date(),
    });
    return true;
  }

  resetForTests(): void {
    this.initialized = false;
    this.webhookEvents = [];
    this.orders = [];
    this.orderSeq = 100;
  }
}

export const store = new DataStore();
