import mongoose, { Schema } from 'mongoose';

const OrderItemSchema = new Schema(
  {
    menuItemSlug: { type: String, required: true },
    name: { type: String, required: true },
    vessel: { type: String, required: true },
    sizeId: { type: String, required: true },
    sizeLabel: { type: String, required: true },
    selections: { type: Schema.Types.Mixed, required: true },
    selectedOptionLabels: { type: [Schema.Types.Mixed], default: [] },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
    calories: { type: Number, default: 0 },
    allergens: { type: [String], default: [] },
  },
  { _id: false },
);

const OrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    userId: { type: String, index: true },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
    },
    fulfillmentType: { type: String, enum: ['pickup', 'dine-in', 'delivery'], required: true },
    timeSlot: { type: String, required: true },
    tableNumber: { type: String },
    deliveryAddress: { type: String },
    items: { type: [OrderItemSchema], required: true },
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String },
    taxAmount: { type: Number, required: true },
    tipAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['New', 'Brewing', 'Ready', 'Completed', 'Cancelled'],
      default: 'New',
      index: true,
    },
    statusHistory: {
      type: [{ status: String, at: Date, note: String }],
      default: [],
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    paymentProvider: { type: String, default: 'mock' },
    paymentIntentId: { type: String, sparse: true },
    notes: { type: String },
  },
  { timestamps: true },
);

OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });

export const OrderModel: mongoose.Model<Record<string, unknown>> =
  (mongoose.models.Order as mongoose.Model<Record<string, unknown>> | undefined) ??
  mongoose.model<Record<string, unknown>>('Order', OrderSchema);
