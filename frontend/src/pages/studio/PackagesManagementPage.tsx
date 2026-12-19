import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Edit3,
  FileText,
  GripVertical,
  Package as PackageIcon,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getStudioCache, setStudioCache, STUDIO_CACHE_KEYS } from '@/lib/studioCache';
import { useToast } from '@/context/ToastContext';
import { cn, formatINR } from '@/lib/constants';
import { StudioPackage, StudioPackageStatus, StudioService } from '@/types';
import { Modal } from '@/components/ui/Modal';

type SortMode = 'custom' | 'price_asc' | 'price_desc' | 'name_asc';

function parsePackageFromText(raw: string): { name: string; price: number; items: string[] } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { name: '', price: 0, items: [] };
  }

  let name = '';
  let price = 0;
  const items: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Strip leading bullets/checkmarks
    const cleaned = line.replace(/^[-*•✓✔☑➤→\d.)\s]+/, '').trim();

    if (i === 0 && !/[₹$]|\brs\.?/i.test(line)) {
      name = cleaned;
      continue;
    }

    // Detect standalone price line
    const priceMatch = line.match(/(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (
      price === 0 &&
      priceMatch &&
      (/[₹]|rs\.?|inr|price|rate|total/i.test(line) || /^[\d,]+$/.test(cleaned))
    ) {
      const numeric = Number(priceMatch[1].replace(/,/g, ''));
      if (!Number.isNaN(numeric) && numeric >= 0) {
        price = numeric;
        continue;
      }
    }

    if (!name) {
      name = cleaned;
    } else if (cleaned) {
      items.push(cleaned);
    }
  }

  return { name: name || 'Custom Package', price, items };
}

export const PackagesManagementPage: React.FC = () => {
  const { toast } = useToast();

  const [packages, setPackages] = useState<StudioPackage[]>(
    () => getStudioCache<StudioPackage[]>(STUDIO_CACHE_KEYS.packages) ?? []
  );
  const [categories, setCategories] = useState<string[]>(
    () =>
      getStudioCache<string[]>(STUDIO_CACHE_KEYS.packageCategories) ?? [
        'Wedding',
        'Pre-Wedding',
        'Engagement',
        'Birthday',
      ]
  );
  const [studioServices, setStudioServices] = useState<StudioService[]>(
    () => getStudioCache<StudioService[]>(STUDIO_CACHE_KEYS.services) ?? []
  );

  const [loading, setLoading] = useState(
    () => getStudioCache<StudioPackage[]>(STUDIO_CACHE_KEYS.packages) === undefined
  );
  const [error, setError] = useState('');

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('custom');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudioPackage | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'Wedding',
    price: '',
    itemsText: '',
    description: '',
    status: 'active' as StudioPackageStatus,
  });

  // Categories modal
  const [catOpen, setCatOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCats, setSavingCats] = useState(false);

  // Add from text modal
  const [textOpen, setTextOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [textCategory, setTextCategory] = useState('Wedding');
  const [savingTextPkg, setSavingTextPkg] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<StudioPackage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPackages = useCallback(async () => {
    const hasCached = getStudioCache<StudioPackage[]>(STUDIO_CACHE_KEYS.packages) !== undefined;
    if (!hasCached) setLoading(true);
    setError('');
    try {
      const [pkgRes, svcRes] = await Promise.all([
        api.packages.list(),
        api.services.list({ status: 'active' }).catch(() => null),
      ]);
      setStudioCache(STUDIO_CACHE_KEYS.packages, pkgRes.packages);
      setStudioCache(STUDIO_CACHE_KEYS.packageCategories, pkgRes.categories);
      setPackages(pkgRes.packages);
      setCategories(pkgRes.categories);
      if (svcRes) {
        setStudioServices(svcRes.services);
      }
    } catch (err) {
      if (!hasCached) {
        setError(err instanceof Error ? err.message : 'Unable to load photography packages');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  const syncPackages = (next: StudioPackage[]) => {
    setPackages(next);
    setStudioCache(STUDIO_CACHE_KEYS.packages, next);
  };

  const syncCategories = (next: string[]) => {
    setCategories(next);
    setStudioCache(STUDIO_CACHE_KEYS.packageCategories, next);
  };

  const countsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const pkg of packages) {
      const cat = pkg.category || 'Wedding';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return map;
  }, [packages]);

  const activeCount = useMemo(
    () => packages.filter((p) => p.status === 'active').length,
    [packages]
  );

  const displayedPackages = useMemo(() => {
    const filtered =
      activeCategory === 'all'
        ? packages
        : packages.filter((p) => p.category.toLowerCase() === activeCategory.toLowerCase());

    const copy = [...filtered];
    switch (sortMode) {
      case 'price_asc':
        return copy.sort((a, b) => a.price - b.price);
      case 'price_desc':
        return copy.sort((a, b) => b.price - a.price);
      case 'name_asc':
        return copy.sort((a, b) => a.name.localeCompare(b.name));
      case 'custom':
      default:
        return copy.sort((a, b) => a.sortOrder - b.sortOrder);
    }
  }, [packages, activeCategory, sortMode]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: activeCategory !== 'all' ? activeCategory : categories[0] || 'Wedding',
      price: '',
      itemsText: '',
      description: '',
      status: 'active',
    });
    setFormOpen(true);
  };

  const openEdit = (pkg: StudioPackage) => {
    setEditing(pkg);
    setForm({
      name: pkg.name,
      category: pkg.category || 'Wedding',
      price: String(pkg.price ?? 0),
      itemsText: (pkg.items || []).join('\n'),
      description: pkg.description || '',
      status: pkg.status,
    });
    setFormOpen(true);
  };

  const appendServiceToItems = (serviceName: string) => {
    const upper = serviceName.toUpperCase();
    const currentLines = form.itemsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (currentLines.some((l) => l.toUpperCase() === upper)) return;
    setForm((prev) => ({
      ...prev,
      itemsText: [...currentLines, upper].join('\n'),
    }));
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const parsedPrice = Number(form.price || 0);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      toast('Invalid price', { description: 'Package price must be 0 or higher.', variant: 'error' });
      return;
    }

    const items = form.itemsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim() || 'Wedding',
        price: parsedPrice,
        items,
        description: form.description.trim(),
        status: form.status,
      };

      if (editing) {
        const updated = await api.packages.update(editing.id, payload);
        syncPackages(packages.map((p) => (p.id === editing.id ? updated : p)));
        toast('Package updated', { description: `${updated.name} saved.` });
      } else {
        const created = await api.packages.create(payload);
        syncPackages([...packages, created]);
        if (!categories.includes(created.category)) {
          syncCategories([...categories, created.category]);
        }
        toast('Package created', { description: `${created.name} added.` });
      }
      setFormOpen(false);
    } catch (err) {
      toast('Failed to save package', {
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pkg: StudioPackage) => {
    const nextStatus: StudioPackageStatus = pkg.status === 'active' ? 'inactive' : 'active';
    const prev = packages;
    syncPackages(packages.map((p) => (p.id === pkg.id ? { ...p, status: nextStatus } : p)));
    try {
      const updated = await api.packages.update(pkg.id, { status: nextStatus });
      syncPackages(prev.map((p) => (p.id === pkg.id ? updated : p)));
    } catch (err) {
      syncPackages(prev);
      toast('Status update failed', {
        description: err instanceof Error ? err.message : 'Could not update package.',
        variant: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.packages.delete(deleteTarget.id);
      syncPackages(packages.filter((p) => p.id !== deleteTarget.id));
      toast('Package deleted', { description: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
    } catch (err) {
      toast('Delete failed', {
        description: err instanceof Error ? err.message : 'Unable to delete package.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  // Drag & Drop Reorder (in Custom sort mode)
  const handleDropOnCard = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || sortMode !== 'custom') return;
    const fromIdx = packages.findIndex((p) => p.id === draggedId);
    const toIdx = packages.findIndex((p) => p.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const reordered = [...packages];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const withOrders = reordered.map((p, idx) => ({ ...p, sortOrder: idx }));
    syncPackages(withOrders);
    setDraggedId(null);

    try {
      const saved = await api.packages.reorder(withOrders.map((p) => p.id));
      syncPackages(saved);
    } catch {
      toast('Reorder failed', { description: 'Could not save new package order.', variant: 'error' });
    }
  };

  // Categories management
  const handleAddCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      toast('Category exists', { description: `"${trimmed}" is already in your list.`, variant: 'error' });
      return;
    }
    setSavingCats(true);
    try {
      const next = await api.packages.updateCategories([...categories, trimmed]);
      syncCategories(next);
      setNewCategoryName('');
    } catch (err) {
      toast('Failed to add category', {
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSavingCats(false);
    }
  };

  const handleRemoveCategory = async (cat: string) => {
    if (categories.length <= 1) return;
    setSavingCats(true);
    try {
      const next = await api.packages.updateCategories(categories.filter((c) => c !== cat));
      syncCategories(next);
      if (activeCategory === cat) setActiveCategory('all');
    } catch (err) {
      toast('Failed to remove category', {
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSavingCats(false);
    }
  };

  // Add from text
  const parsedTextPreview = useMemo(() => parsePackageFromText(rawText), [rawText]);

  const handleCreateFromText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    setSavingTextPkg(true);
    try {
      const created = await api.packages.create({
        name: parsedTextPreview.name,
        category: textCategory,
        price: parsedTextPreview.price,
        items: parsedTextPreview.items,
        status: 'active',
      });
      syncPackages([...packages, created]);
      toast('Package imported', { description: `${created.name} created from text.` });
      setRawText('');
      setTextOpen(false);
    } catch (err) {
      toast('Import failed', {
        description: err instanceof Error ? err.message : 'Could not create package.',
        variant: 'error',
      });
    } finally {
      setSavingTextPkg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F8FAFC]">
            Photography Packages
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {packages.length} package{packages.length === 1 ? '' : 's'} • {activeCount} active
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="input-field pl-8 pr-8 py-2 text-xs font-medium"
              aria-label="Sort packages"
            >
              <option value="custom">Custom (drag)</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setCatOpen(true)}
            className="btn-outline text-xs px-3.5 py-2 inline-flex items-center gap-1.5"
          >
            <Tag className="w-3.5 h-3.5 text-[#FBBF24]" />
            Categories
          </button>

          <button
            type="button"
            onClick={() => {
              setRawText('');
              setTextCategory(categories[0] || 'Wedding');
              setTextOpen(true);
            }}
            className="btn-outline text-xs px-3.5 py-2 inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-[#FBBF24]" />
            Add from text
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="btn-gold text-xs px-4 py-2 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New package
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={cn(
            'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border',
            activeCategory === 'all'
              ? 'bg-[#F59E0B] text-[#080B14] border-[#F59E0B]'
              : 'bg-white/5 text-[#CBD5E1] border-white/10 hover:border-white/25'
          )}
        >
          All ({packages.length})
        </button>
        {categories.map((cat) => {
          const count = countsByCategory.get(cat) || 0;
          if (count === 0 && activeCategory !== cat) return null;
          const isSelected = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border',
                isSelected
                  ? 'bg-[#F59E0B] text-[#080B14] border-[#F59E0B]'
                  : 'bg-white/5 text-[#CBD5E1] border-white/10 hover:border-white/25'
              )}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={loadPackages} className="btn-outline text-xs px-3 py-1.5">
            Retry
          </button>
        </div>
      )}

      {/* Packages Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card-surface p-6 h-80 animate-pulse" />
          ))}
        </div>
      ) : displayedPackages.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <PackageIcon className="w-10 h-10 text-[#F59E0B]/70 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#F8FAFC]">No packages in this category</h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Create a new package or paste an existing one using “Add from text”.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
          {displayedPackages.map((pkg) => {
            const isActive = pkg.status === 'active';
            const canDrag = sortMode === 'custom';
            return (
              <div
                key={pkg.id}
                draggable={canDrag}
                onDragStart={() => setDraggedId(pkg.id)}
                onDragOver={(e) => {
                  if (canDrag) e.preventDefault();
                }}
                onDrop={() => handleDropOnCard(pkg.id)}
                onDragEnd={() => setDraggedId(null)}
                className={cn(
                  'card-surface p-5 flex flex-col justify-between transition-all',
                  isActive
                    ? 'border-white/10 hover:border-[#F59E0B]/35'
                    : 'opacity-65 border-white/5',
                  draggedId === pkg.id && 'ring-2 ring-[#F59E0B]/60'
                )}
              >
                <div>
                  {/* Top row: Drag + Category Badge + Edit/Delete */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {canDrag && (
                        <span
                          className="cursor-grab active:cursor-grabbing text-[#64748B] hover:text-[#CBD5E1]"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-md bg-white/10 border border-white/10 text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
                        {pkg.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(pkg)}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#FBBF24] hover:bg-white/5 transition-colors"
                        title="Edit package"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(pkg)}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                        title="Delete package"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Price */}
                  <h2 className="mt-3 text-lg font-display font-bold text-[#F8FAFC]">{pkg.name}</h2>
                  <p className="mt-1 text-2xl font-display font-bold text-[#FBBF24]">
                    {formatINR(pkg.price)}
                  </p>

                  {/* Included Items */}
                  {pkg.items.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {pkg.items.map((item, idx) => (
                        <li
                          key={`${pkg.id}-item-${idx}`}
                          className="flex items-start gap-2 text-xs text-[#CBD5E1] leading-relaxed"
                        >
                          <Check className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Footer */}
                <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    onClick={() => handleToggleStatus(pkg)}
                    className={cn(
                      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                      isActive ? 'bg-[#D97706]' : 'bg-white/15'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                        isActive ? 'translate-x-4' : 'translate-x-0'
                      )}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Package Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Package' : 'New Photography Package'}
        subtitle="Bundle services, deliverables, and pricing into a client-ready package."
        size="lg"
      >
        <form onSubmit={handleSavePackage} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Package Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Wedding Package - 1"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Price (₹) *</label>
              <input
                type="number"
                min={0}
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="e.g. 35000"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudioPackageStatus })}
                className="input-field text-sm"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {studioServices.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Quick-add from your Services Menu
              </label>
              <div className="flex flex-wrap gap-1.5">
                {studioServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => appendServiceToItems(svc.name)}
                    className="px-2.5 py-1 rounded-full text-[11px] bg-white/5 border border-white/10 text-[#CBD5E1] hover:border-[#F59E0B]/50 hover:text-[#FBBF24] transition-colors"
                  >
                    + {svc.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">
              Included Items (one per line)
            </label>
            <textarea
              rows={6}
              value={form.itemsText}
              onChange={(e) => setForm({ ...form, itemsText: e.target.value })}
              placeholder={'TRADITIONAL PHOTOGRAPHY\nTRADITIONAL VIDEOGRAPHY\n1 PREMIUM ALBUM\nFRAMES-2'}
              className="input-field text-xs font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-outline text-xs px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-gold text-xs px-5 py-2 disabled:opacity-60"
            >
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Package'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Categories Modal */}
      <Modal
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title="Package Categories"
        subtitle="Organize your photography packages by event or shoot type."
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name..."
              className="input-field text-sm flex-1"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAddCategory();
                }
              }}
            />
            <button
              type="button"
              disabled={savingCats || !newCategoryName.trim()}
              onClick={handleAddCategory}
              className="btn-gold text-xs px-4 py-2 disabled:opacity-50"
            >
              Add
            </button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {categories.map((cat) => (
              <div
                key={cat}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080B14]/60 px-3.5 py-2.5"
              >
                <span className="text-sm font-medium text-[#F8FAFC]">{cat}</span>
                {categories.length > 1 && (
                  <button
                    type="button"
                    disabled={savingCats}
                    onClick={() => handleRemoveCategory(cat)}
                    className="p-1 rounded-lg text-[#94A3B8] hover:text-[#EF4444]"
                    title="Remove category"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Add from Text Modal */}
      <Modal
        open={textOpen}
        onClose={() => setTextOpen(false)}
        title="Add Package from Text"
        subtitle="Paste a WhatsApp or plain-text package list. First line = title, ₹ line = price, rest = deliverables."
        size="md"
      >
        <form onSubmit={handleCreateFromText} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Category</label>
            <select
              value={textCategory}
              onChange={(e) => setTextCategory(e.target.value)}
              className="input-field text-sm"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Paste Package Text</label>
            <textarea
              rows={7}
              required
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                'Wedding Package - 4\n₹ 85,000\n✓ Traditional Photography\n✓ Candid Photography\n✓ Drone Videography\n✓ 1 Premium Album'
              }
              className="input-field text-xs font-mono"
            />
          </div>

          {rawText.trim() && (
            <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/5 p-3 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
                Parsed Preview
              </p>
              <p className="text-sm font-semibold text-[#F8FAFC]">{parsedTextPreview.name}</p>
              <p className="text-sm font-bold text-[#FBBF24]">{formatINR(parsedTextPreview.price)}</p>
              <p className="text-xs text-[#94A3B8]">
                {parsedTextPreview.items.length} deliverable item
                {parsedTextPreview.items.length === 1 ? '' : 's'} detected
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTextOpen(false)}
              className="btn-outline text-xs px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTextPkg || !rawText.trim()}
              className="btn-gold text-xs px-5 py-2 disabled:opacity-50"
            >
              {savingTextPkg ? 'Importing…' : 'Create Package'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Package"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-[#EF4444]/15 text-[#EF4444] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <p className="text-sm text-[#CBD5E1]">
              Are you sure you want to delete <strong className="text-[#F8FAFC]">{deleteTarget?.name}</strong>?
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="btn-outline text-xs px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EF4444] text-white hover:bg-[#DC2626] disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
