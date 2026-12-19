import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Package, Studio } from '../models';
import { AuthenticatedRequest, requireAuth, requireRole, resolveStudioId } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { DEFAULT_PACKAGE_CATEGORIES, ensureStudioDefaultPackages } from '../services/catalog';
import { recordActivity } from '../services/activity';

const router = Router();
router.use(requireAuth, requireRole('studio_owner', 'studio_team', 'super_admin'));

const createPackageSchema = z.object({
  name: z.string().trim().min(1, 'Package name is required').max(120),
  category: z.string().trim().min(1).max(60).optional().default('Wedding'),
  price: z.number().min(0, 'Price must be 0 or higher').default(0),
  items: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  description: z.string().trim().max(1000).optional().default(''),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

const updatePackageSchema = createPackageSchema.partial();

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

const categoriesSchema = z.object({
  categories: z.array(z.string().trim().min(1).max(60)).min(1).max(30),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    await ensureStudioDefaultPackages(studioId);

    const filter: Record<string, unknown> = { studioId };
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    if (statusParam === 'active' || statusParam === 'inactive') {
      filter.status = statusParam;
    }

    if (typeof req.query.category === 'string' && req.query.category.trim() && req.query.category !== 'all') {
      filter.category = req.query.category.trim();
    }

    const [packages, studio] = await Promise.all([
      Package.find(filter).sort({ sortOrder: 1, createdAt: 1 }).lean(),
      Studio.findById(studioId).select('packageCategories').lean(),
    ]);

    const categories =
      studio?.packageCategories && studio.packageCategories.length > 0
        ? studio.packageCategories
        : DEFAULT_PACKAGE_CATEGORIES;

    res.json({
      success: true,
      packages: packages.map((pkg) => ({ ...pkg, id: String(pkg._id) })),
      categories,
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    const body = createPackageSchema.parse(req.body);

    const duplicate = await Package.findOne({
      studioId,
      name: { $regex: new RegExp(`^${escapeRegex(body.name)}$`, 'i') },
    });
    if (duplicate) {
      throw new AppError(`A package named "${body.name}" already exists.`, 409, 'DUPLICATE_PACKAGE');
    }

    const maxOrderPkg = await Package.findOne({ studioId }).sort({ sortOrder: -1 }).select('sortOrder').lean();
    const nextOrder = maxOrderPkg ? (maxOrderPkg.sortOrder ?? 0) + 1 : 0;

    const pkg = await Package.create({
      studioId,
      name: body.name,
      category: body.category || 'Wedding',
      price: body.price,
      items: body.items || [],
      description: body.description || '',
      status: body.status || 'active',
      sortOrder: nextOrder,
    });

    // Ensure category is in studio's packageCategories list
    await Studio.updateOne(
      { _id: studioId },
      { $addToSet: { packageCategories: pkg.category } }
    );

    await recordActivity({
      studioId,
      userId: req.user!._id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'package.created',
      resourceType: 'Package',
      resourceId: String(pkg._id),
      details: { name: pkg.name, category: pkg.category, price: pkg.price },
    });

    res.status(201).json({
      success: true,
      package: { ...pkg.toObject(), id: String(pkg._id) },
    });
  })
);

router.patch(
  '/reorder',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    const { orderedIds } = reorderSchema.parse(req.body);

    const ops = orderedIds
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id, idx) => ({
        updateOne: {
          filter: { _id: id, studioId },
          update: { $set: { sortOrder: idx } },
        },
      }));

    if (ops.length > 0) {
      await Package.bulkWrite(ops);
    }

    const packages = await Package.find({ studioId }).sort({ sortOrder: 1, createdAt: 1 }).lean();
    res.json({
      success: true,
      packages: packages.map((pkg) => ({ ...pkg, id: String(pkg._id) })),
    });
  })
);

router.put(
  '/categories',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    const { categories } = categoriesSchema.parse(req.body);

    const deduped = Array.from(new Set(categories.map((c) => c.trim()).filter(Boolean)));
    await Studio.updateOne({ _id: studioId }, { $set: { packageCategories: deduped } });

    res.json({
      success: true,
      categories: deduped,
    });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Package not found.', 404, 'PACKAGE_NOT_FOUND');
    }

    const body = updatePackageSchema.parse(req.body);
    const pkg = await Package.findOne({ _id: req.params.id, studioId });
    if (!pkg) {
      throw new AppError('Package not found.', 404, 'PACKAGE_NOT_FOUND');
    }

    if (body.name !== undefined && body.name.toLowerCase() !== pkg.name.toLowerCase()) {
      const duplicate = await Package.findOne({
        studioId,
        _id: { $ne: pkg._id },
        name: { $regex: new RegExp(`^${escapeRegex(body.name)}$`, 'i') },
      });
      if (duplicate) {
        throw new AppError(`A package named "${body.name}" already exists.`, 409, 'DUPLICATE_PACKAGE');
      }
      pkg.name = body.name;
    }

    if (body.category !== undefined) {
      pkg.category = body.category;
      await Studio.updateOne(
        { _id: studioId },
        { $addToSet: { packageCategories: body.category } }
      );
    }
    if (body.price !== undefined) pkg.price = body.price;
    if (body.items !== undefined) pkg.items = body.items;
    if (body.description !== undefined) pkg.description = body.description;
    if (body.status !== undefined) pkg.status = body.status;

    await pkg.save();

    await recordActivity({
      studioId,
      userId: req.user!._id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'package.updated',
      resourceType: 'Package',
      resourceId: String(pkg._id),
      details: { name: pkg.name, category: pkg.category, price: pkg.price, status: pkg.status },
    });

    res.json({
      success: true,
      package: { ...pkg.toObject(), id: String(pkg._id) },
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Package not found.', 404, 'PACKAGE_NOT_FOUND');
    }

    const deleted = await Package.findOneAndDelete({ _id: req.params.id, studioId });
    if (!deleted) {
      throw new AppError('Package not found.', 404, 'PACKAGE_NOT_FOUND');
    }

    await recordActivity({
      studioId,
      userId: req.user!._id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'package.deleted',
      resourceType: 'Package',
      resourceId: String(deleted._id),
      details: { name: deleted.name },
    });

    res.json({ success: true });
  })
);

export default router;
