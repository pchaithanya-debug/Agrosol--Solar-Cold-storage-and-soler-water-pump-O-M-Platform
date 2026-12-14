import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import bcrypt from 'bcryptjs';
import { USER_ROLES, type UserRole } from '../constants';
import { applyJsonTransform } from './plugins';

const addressSchema = new Schema(
  {
    village: { type: String, trim: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: [...USER_ROLES], required: true, default: 'FARMER', index: true },
    phone: { type: String, trim: true },
    address: { type: addressSchema, default: () => ({}) },
    active: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.pre('save', async function (this: HydratedDocument<User>) {
  if (!this.isModified('passwordHash')) return;
  if (!this.passwordHash || this.passwordHash.startsWith('$2')) return;
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
});

applyJsonTransform(userSchema);

export type User = InferSchemaType<typeof userSchema> & { role: UserRole };
export type UserDoc = HydratedDocument<User>;
export const UserModel = model<User>('User', userSchema);

export function publicUser(user: Pick<User, 'name' | 'email' | 'role' | 'phone' | 'address' | 'active'> & { _id: unknown }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    active: user.active,
  };
}
