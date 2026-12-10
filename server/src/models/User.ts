import mongoose, { Schema } from 'mongoose';

const RefreshTokenSchema = new Schema(
  {
    tokenHash: { type: String, required: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  { _id: false },
);

const UserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'staff', 'admin'], default: 'customer', index: true },
    refreshTokens: { type: [RefreshTokenSchema], default: [] },
    passwordResetTokenHash: { type: String },
    passwordResetExpiresAt: { type: Date },
    defaultAddress: { type: String },
  },
  { timestamps: true },
);

export const UserModel: mongoose.Model<Record<string, unknown>> =
  (mongoose.models.User as mongoose.Model<Record<string, unknown>> | undefined) ??
  mongoose.model<Record<string, unknown>>('User', UserSchema);
