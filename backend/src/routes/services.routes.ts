import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Service } from '../models';
import { AuthenticatedRequest, requireAuth, requireRole, resolveStudioId } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import {
  COMMON_PHOTOGRAPHY_SERVICES,
  ensureStudioDefaultServices,
  transformServiceNameCase,
} from '../services/catalog';
import { recordActivity } from '../services/activity';

const router = Router();
router.use(requireAuth, requireRole('studio_owner', 'studio_team', 'super_admin'));

const createServiceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required').max(120),
  code: z.string().trim().max(24).optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
  price: z.number().min(0).optional().nullable(),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

const updateServiceSchema = createServiceSchema.partial();

const bulkAddSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        code: z.string().trim().max(24).optional().default(''),
        description: z.string().trim().max(1000).optional().default(''),
        price: z.number().min(0).optional().nullable(),
      })
    )
    .min(1)
    .max(50),
});

const renameCaseSchema = z.object({
  caseType: z.enum(['upper', 'lower', 'title', 'sentence']),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function deriveServiceCode(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'SVC';
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w.slice(0, 3).toUpperCase())
    .join('-');
}

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    await ensureStudioDefaultServices(studioId);

    const filter: Record<string, unknown> = { studioId };
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    if (statusParam === 'active' || statusParam === 'inactive') {
      filter.status = statusParam;
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ name: rx }, { code: rx }, { description: rx }];
    }

    const services = await Service.find(filter).sort({ isDefault: -1, createdAt: 1 }).lean();
    res.json({
      success: true,
      services: services.map((svc) => ({ ...svc, id: String(svc._id) })),
      presets: COMMON_PHOTOGRAPHY_SERVICES,
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    const body = createServiceSchema.parse(req.body);

    const duplicate = await Service.findOne({
      studioId,
      name: { $regex: new RegExp(`^${escapeRegex(body.name)}$`, 'i') },
    });
    if (duplicate) {
      throw new AppError(`A service named "${body.name}" already exists.`, 409, 'DUPLICATE_SERVICE');
    }

    const code = (body.code || deriveServiceCode(body.name)).toUpperCase();
    const service = await Service.create({
      studioId,
      name: body.name,
      code,
      description: body.description || '',
      price: body.price === undefined ? null : body.price,
      status: body.status || 'active',
      isDefault: false,
    });

    await recordActivity({
      studioId,
      userId: req.user!._id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'service.created',
      resourceType: 'Service',
      resourceId: String(service._id),
      details: { name: service.name, code: service.code, price: service.price },
    });

    res.status(201).json({
      success: true,
      service: { ...service.toObject(), id: String(service._id) },
    });
  })
);

router.post(
  '/bulk',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    const body = bulkAddSchema.parse(req.body);

    const existing = await Service.find({ studioId }).select('name').lean();
    const existingLower = new Set(existing.map((s) => s.name.toLowerCase()));

    const toInsert = body.items
      .filter((item) => !existingLower.has(item.name.toLowerCase()))
      .map((item) => ({
        studioId,
        name: item.name,
        code: (item.code || deriveServiceCode(item.name)).toUpperCase(),
        description: item.description || '',
        price: item.price === undefined ? null : item.price,
        status: 'active' as const,
        isDefault: false,
      }));

    if (toInsert.length > 0) {
      await Service.insertMany(toInsert, { ordered: false });
    }

    const services = await Service.find({ studioId }).sort({ isDefault: -1, createdAt: 1 }).lean();
    res.status(201).json({
      success: true,
      addedCount: toInsert.length,
      services: services.map((svc) => ({ ...svc, id: String(svc._id) })),
    });
  })
);

router.post(
  '/rename-case',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    const { caseType } = renameCaseSchema.parse(req.body);

    const services = await Service.find({ studioId });
    const bulkOps = services.map((svc) => ({
      updateOne: {
        filter: { _id: svc._id },
        update: { $set: { name: transformServiceNameCase(svc.name, caseType) } },
      },
    }));

    if (bulkOps.length > 0) {
      await Service.bulkWrite(bulkOps);
    }

    const updated = await Service.find({ studioId }).sort({ isDefault: -1, createdAt: 1 }).lean();
    res.json({
      success: true,
      services: updated.map((svc) => ({ ...svc, id: String(svc._id) })),
    });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    const body = updateServiceSchema.parse(req.body);
    const service = await Service.findOne({ _id: req.params.id, studioId });
    if (!service) {
      throw new AppError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    if (body.name !== undefined && body.name.toLowerCase() !== service.name.toLowerCase()) {
      const duplicate = await Service.findOne({
        studioId,
        _id: { $ne: service._id },
        name: { $regex: new RegExp(`^${escapeRegex(body.name)}$`, 'i') },
      });
      if (duplicate) {
        throw new AppError(`A service named "${body.name}" already exists.`, 409, 'DUPLICATE_SERVICE');
      }
      service.name = body.name;
    }

    if (body.code !== undefined) service.code = body.code.toUpperCase();
    if (body.description !== undefined) service.description = body.description;
    if (body.price !== undefined) service.price = body.price;
    if (body.status !== undefined) service.status = body.status;

    await service.save();

    await recordActivity({
      studioId,
      userId: req.user!._id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'service.updated',
      resourceType: 'Service',
      resourceId: String(service._id),
      details: { name: service.name, status: service.status, price: service.price },
    });

    res.json({
      success: true,
      service: { ...service.toObject(), id: String(service._id) },
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const studioId = resolveStudioId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    const deleted = await Service.findOneAndDelete({ _id: req.params.id, studioId });
    if (!deleted) {
      throw new AppError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    await recordActivity({
      studioId,
      userId: req.user!._id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'service.deleted',
      resourceType: 'Service',
      resourceId: String(deleted._id),
      details: { name: deleted.name },
    });

    res.json({ success: true });
  })
);

export default router;
