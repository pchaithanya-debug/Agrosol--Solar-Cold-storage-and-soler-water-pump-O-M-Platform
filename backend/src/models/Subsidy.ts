import { Schema, model, type InferSchemaType } from 'mongoose';
import { SUBSIDY_STATUSES, type SubsidyStatus } from '../constants';
import { applyJsonTransform } from './plugins';

const subsidySchema = new Schema(
  {
    loan: { type: Schema.Types.ObjectId, ref: 'LoanApplication', required: true, index: true },
    farmer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    percent: { type: Number, required: true, min: 0, max: 100 },
    amountPaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: [...SUBSIDY_STATUSES], default: 'PENDING', index: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    note: { type: String },
  },
  { timestamps: true },
);

applyJsonTransform(subsidySchema);

export type Subsidy = InferSchemaType<typeof subsidySchema> & { status: SubsidyStatus };
export const SubsidyModel = model<Subsidy>('Subsidy', subsidySchema);
