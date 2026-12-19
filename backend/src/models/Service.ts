import mongoose, { Schema, Document, Model } from 'mongoose';

export type ServiceStatus = 'active' | 'inactive';

export interface IService extends Document {
  studioId: mongoose.Types.ObjectId;
  name: string;
  code: string;
  description: string;
  price?: number | null;
  status: ServiceStatus;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceSchema = new Schema<IService>(
  {
    studioId: { type: Schema.Types.ObjectId, ref: 'Studio', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, default: '', trim: true, uppercase: true, maxlength: 24 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    price: { type: Number, min: 0, default: null },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ServiceSchema.index({ studioId: 1, name: 1 }, { unique: true });
ServiceSchema.index({ studioId: 1, status: 1 });

export const Service: Model<IService> =
  mongoose.models.Service || mongoose.model<IService>('Service', ServiceSchema);
