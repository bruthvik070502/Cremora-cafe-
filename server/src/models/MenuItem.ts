import mongoose, { Schema } from 'mongoose';

const LayerSchema = new Schema(
  {
    kind: {
      type: String,
      enum: ['liquid', 'solid', 'foam', 'topping', 'filling', 'bread', 'garnish'],
      required: true,
    },
    colors: { type: [String], required: true },
    heightPct: { type: Number, required: true, min: 0, max: 100 },
    blend: {
      type: String,
      enum: ['normal', 'multiply', 'screen', 'overlay', 'soft-light'],
      default: 'normal',
    },
    swirl: { type: Number, default: 0, min: 0, max: 1 },
    opacity: { type: Number, default: 1, min: 0, max: 1 },
    imageUrl: { type: String },
    annotationLabel: { type: String },
    annotationDetail: { type: String },
  },
  { _id: false },
);

const ActionSchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        'pour',
        'drop',
        'sprinkle',
        'sift',
        'pipe',
        'spread',
        'slice',
        'stack',
        'drizzle',
        'squeeze',
        'torch',
      ],
      required: true,
    },
    source: {
      type: String,
      enum: [
        'milk-jug',
        'shot-glass',
        'pitcher',
        'syrup-bottle',
        'cream-whipper',
        'shaker',
        'spoon',
        'piping-bag',
        'knife',
        'tongs',
        'hand',
      ],
      required: true,
    },
    durationMs: { type: Number, required: true, min: 150, max: 4000 },
    easing: { type: String, default: 'power2.inOut' },
    particleCount: { type: Number, default: 0, min: 0, max: 500 },
    streamWidth: { type: Number, default: 0, min: 0, max: 40 },
  },
  { _id: false },
);

const OptionSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    detail: { type: String },
    priceDelta: { type: Number, required: true },
    calories: { type: Number, required: true, min: 0 },
    allergens: { type: [String], default: [] },
    available: { type: Boolean, default: true },
    swatchColor: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
    incompatibleWith: { type: [String], default: [] },
    layer: { type: LayerSchema, required: true },
    action: { type: ActionSchema, required: true },
  },
  { _id: false },
);

const StepSchema = new Schema(
  {
    id: { type: String, required: true },
    order: { type: Number, required: true },
    title: { type: String, required: true },
    ghostWord: { type: String, required: true },
    selection: { type: String, enum: ['single', 'multi', 'none'], required: true },
    required: { type: Boolean, default: false },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 1 },
    options: { type: [OptionSchema], default: [] },
  },
  { _id: false },
);

const SizeSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    volumeLabel: { type: String, required: true },
    priceDelta: { type: Number, required: true },
    calorieMultiplier: { type: Number, default: 1 },
  },
  { _id: false },
);

const MenuItemSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    category: {
      type: String,
      enum: ['signature-iced', 'hot-coffee', 'matcha-tea', 'bakery', 'savoury', 'pizzas', 'desserts'],
      required: true,
      index: true,
    },
    description: { type: String, required: true },
    basePrice: { type: Number, required: true, min: 0 },
    image: { type: String, default: '' },
    vessel: {
      type: String,
      enum: ['tall-glass', 'mug', 'cup-and-saucer', 'plate', 'box', 'bowl'],
      required: true,
    },
    ghostWord: { type: String, required: true },
    finalGhostWord: { type: String, default: 'enjoy' },
    isHot: { type: Boolean, default: false },
    latteArt: { type: String, enum: ['none', 'heart', 'rosetta'], default: 'none' },
    sizes: { type: [SizeSchema], required: true },
    steps: { type: [StepSchema], default: [] },
    isAvailable: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    baseCalories: { type: Number, default: 0 },
    allergens: { type: [String], default: [] },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const MenuItemModel: mongoose.Model<Record<string, unknown>> =
  (mongoose.models.MenuItem as mongoose.Model<Record<string, unknown>> | undefined) ??
  mongoose.model<Record<string, unknown>>('MenuItem', MenuItemSchema);
