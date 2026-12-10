import mongoose, { Schema } from 'mongoose';

const SavedCreationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    menuItemSlug: { type: String, required: true },
    sizeId: { type: String, required: true },
    selections: { type: Schema.Types.Mixed, required: true },
    isUsual: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const CouponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    type: { type: String, enum: ['percent', 'fixed'], required: true },
    value: { type: Number, required: true, min: 0 },
    minOrderAmount: { type: Number, default: 0 },
    maxDiscount: { type: Number },
    usageLimit: { type: Number },
    usedCount: { type: Number, default: 0 },
    startsAt: { type: Date },
    expiresAt: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

const ReservationSchema = new Schema(
  {
    reservationCode: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    partySize: { type: Number, required: true, min: 1, max: 12 },
    dateTime: { type: String, required: true },
    seatingPreference: {
      type: String,
      enum: ['window', 'courtyard', 'bar', 'quiet'],
      default: 'window',
    },
    notes: { type: String },
    status: {
      type: String,
      enum: ['confirmed', 'seated', 'completed', 'cancelled'],
      default: 'confirmed',
      index: true,
    },
  },
  { timestamps: true },
);

const ReviewSchema = new Schema(
  {
    userId: { type: String },
    userName: { type: String, required: true },
    menuItemSlug: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
    isApproved: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

const WebhookEventSchema = new Schema(
  {
    provider: { type: String, required: true },
    eventId: { type: String, required: true },
    eventType: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

WebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

type GenericModel = mongoose.Model<Record<string, unknown>>;

export const SavedCreationModel: GenericModel =
  (mongoose.models.SavedCreation as GenericModel | undefined) ??
  mongoose.model<Record<string, unknown>>('SavedCreation', SavedCreationSchema);
export const CouponModel: GenericModel =
  (mongoose.models.Coupon as GenericModel | undefined) ??
  mongoose.model<Record<string, unknown>>('Coupon', CouponSchema);
export const ReservationModel: GenericModel =
  (mongoose.models.Reservation as GenericModel | undefined) ??
  mongoose.model<Record<string, unknown>>('Reservation', ReservationSchema);
export const ReviewModel: GenericModel =
  (mongoose.models.Review as GenericModel | undefined) ??
  mongoose.model<Record<string, unknown>>('Review', ReviewSchema);
export const WebhookEventModel: GenericModel =
  (mongoose.models.WebhookEvent as GenericModel | undefined) ??
  mongoose.model<Record<string, unknown>>('WebhookEvent', WebhookEventSchema);
