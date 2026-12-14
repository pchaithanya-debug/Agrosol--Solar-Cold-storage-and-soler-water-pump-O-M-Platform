import { Schema, model, type InferSchemaType } from 'mongoose';
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SEVERITIES,
  type NotificationCategory,
  type NotificationSeverity,
} from '../constants';
import { applyJsonTransform } from './plugins';

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: [...NOTIFICATION_CATEGORIES], required: true },
    severity: { type: String, enum: [...NOTIFICATION_SEVERITIES], default: 'INFO' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String },
    readAt: { type: Date },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, readAt: 1 });
notificationSchema.index({ user: 1, createdAt: -1 });

applyJsonTransform(notificationSchema);

export type Notification = InferSchemaType<typeof notificationSchema> & {
  category: NotificationCategory;
  severity: NotificationSeverity;
};
export const NotificationModel = model<Notification>('Notification', notificationSchema);
