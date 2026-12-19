import mongoose, { Schema, Document, Model } from 'mongoose';

export type PackageStatus = 'active' | 'inactive';

export interface IPackage extends Document {
  studioId: mongoose.Types.ObjectId;
  name: string;
  category: string;
  price: number;
  items: string[];
  description: string;
  status: PackageStatus;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const PackageSchema = new Schema<IPackage>(
  {
    studioId: { type: Schema.Types.ObjectId, ref: 'Studio', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, default: 'Wedding', maxlength: 60 },
    price: { type: Number, required: true, min: 0, default: 0 },
    items: { type: [String], default: [] },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
    sortOrder: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

PackageSchema.index({ studioId: 1, sortOrder: 1 });
PackageSchema.index({ studioId: 1, category: 1 });

export const Package: Model<IPackage> =
  mongoose.models.Package || mongoose.model<IPackage>('Package', PackageSchema);
