import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getStudioCache, setStudioCache, STUDIO_CACHE_KEYS } from '@/lib/studioCache';
import { useToast } from '@/context/ToastContext';
import { cn, formatINR } from '@/lib/constants';
import { ServiceCaseType, ServicePreset, StudioService, StudioServiceStatus } from '@/types';
import { Modal } from '@/components/ui/Modal';

export const ServicesManagementPage: React.FC = () => {
  const { toast } = useToast();

  const [services, setServices] = useState<StudioService[]>(
    () => getStudioCache<StudioService[]>(STUDIO_CACHE_KEYS.services) ?? []
  );
  const [presets, setPresets] = useState<ServicePreset[]>(
    () => getStudioCache<ServicePreset[]>(STUDIO_CACHE_KEYS.servicePresets) ?? []
  );
  const [loading, setLoading] = useState(
    () => getStudioCache<StudioService[]>(STUDIO_CACHE_KEYS.services) === undefined
  );
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudioService | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    price: '',
    status: 'active' as StudioServiceStatus,
  });

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<StudioService | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Pick from list modal
  const [pickOpen, setPickOpen] = useState(false);
  const [pickSearch, setPickSearch] = useState('');
  const [selectedPresetNames, setSelectedPresetNames] = useState<Set<string>>(new Set());
  const [addingPresets, setAddingPresets] = useState(false);

  // Rename case loading
  const [renamingCase, setRenamingCase] = useState<ServiceCaseType | null>(null);

  const loadServices = useCallback(async () => {
    const hasCached = getStudioCache<StudioService[]>(STUDIO_CACHE_KEYS.services) !== undefined;
    if (!hasCached) setLoading(true);
    setError('');
    try {
      const res = await api.services.list();
      setStudioCache(STUDIO_CACHE_KEYS.services, res.services);
      setStudioCache(STUDIO_CACHE_KEYS.servicePresets, res.presets);
      setServices(res.services);
      setPresets(res.presets);
    } catch (err) {
      if (!hasCached) {
        setError(err instanceof Error ? err.message : 'Unable to load studio services');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (svc) =>
        svc.name.toLowerCase().includes(q) ||
        svc.code.toLowerCase().includes(q) ||
        (svc.description || '').toLowerCase().includes(q)
    );
  }, [services, search]);

  const stats = useMemo(() => {
    const active = services.filter((s) => s.status === 'active');
    const totalValue = active.reduce((sum, s) => sum + (s.price && s.price > 0 ? s.price : 0), 0);
    return {
      activeCount: active.length,
      totalValue,
    };
  }, [services]);

  const syncCache = (next: StudioService[]) => {
    setServices(next);
    setStudioCache(STUDIO_CACHE_KEYS.services, next);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '', price: '', status: 'active' });
    setFormOpen(true);
  };

  const openEdit = (svc: StudioService) => {
    setEditing(svc);
    setForm({
      name: svc.name,
      code: svc.code || '',
      description: svc.description || '',
      price: svc.price !== undefined && svc.price !== null ? String(svc.price) : '',
      status: svc.status,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const parsedPrice = form.price.trim() !== '' ? Number(form.price) : null;
      if (parsedPrice !== null && (Number.isNaN(parsedPrice) || parsedPrice < 0)) {
        toast('Invalid price', { description: 'Service price must be 0 or higher.', variant: 'error' });
        setSaving(false);
        return;
      }

      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        price: parsedPrice,
        status: form.status,
      };

      if (editing) {
        const updated = await api.services.update(editing.id, payload);
        syncCache(services.map((s) => (s.id === editing.id ? updated : s)));
        toast('Service updated', { description: `${updated.name} saved.` });
      } else {
        const created = await api.services.create(payload);
        syncCache([...services, created]);
        toast('Service added', { description: `${created.name} added to your services menu.` });
      }
      setFormOpen(false);
    } catch (err) {
      toast('Failed to save service', {
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (svc: StudioService) => {
    const nextStatus: StudioServiceStatus = svc.status === 'active' ? 'inactive' : 'active';
    const prev = services;
    syncCache(services.map((s) => (s.id === svc.id ? { ...s, status: nextStatus } : s)));
    try {
      const updated = await api.services.update(svc.id, { status: nextStatus });
      syncCache(prev.map((s) => (s.id === svc.id ? updated : s)));
    } catch (err) {
      syncCache(prev);
      toast('Status update failed', {
        description: err instanceof Error ? err.message : 'Could not toggle service.',
        variant: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.services.delete(deleteTarget.id);
      syncCache(services.filter((s) => s.id !== deleteTarget.id));
      toast('Service removed', { description: `${deleteTarget.name} has been deleted.` });
      setDeleteTarget(null);
      setFormOpen(false);
    } catch (err) {
      toast('Delete failed', {
        description: err instanceof Error ? err.message : 'Unable to delete service.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleRenameCase = async (caseType: ServiceCaseType) => {
    if (services.length === 0) return;
    setRenamingCase(caseType);
    try {
      const updated = await api.services.renameCase(caseType);
      syncCache(updated);
      toast('Renamed all services', { description: 'Updated text casing across your services menu.' });
    } catch (err) {
      toast('Rename failed', {
        description: err instanceof Error ? err.message : 'Could not rename services.',
        variant: 'error',
      });
    } finally {
      setRenamingCase(null);
    }
  };

  const existingNamesLower = useMemo(
    () => new Set(services.map((s) => s.name.trim().toLowerCase())),
    [services]
  );

  const openPickFromList = () => {
    setPickSearch('');
    setSelectedPresetNames(new Set());
    setPickOpen(true);
  };

  const togglePresetSelection = (name: string) => {
    setSelectedPresetNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleAddSelectedPresets = async () => {
    const chosen = presets.filter((p) => selectedPresetNames.has(p.name));
    if (chosen.length === 0) return;
    setAddingPresets(true);
    try {
      const res = await api.services.bulkAdd(
        chosen.map((p) => ({ name: p.name, code: p.code, description: p.description, price: null }))
      );
      syncCache(res.services);
      toast('Services added', {
        description: `${res.addedCount} service${res.addedCount === 1 ? '' : 's'} added to your menu.`,
      });
      setPickOpen(false);
    } catch (err) {
      toast('Failed to add services', {
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setAddingPresets(false);
    }
  };

  const filteredPresets = useMemo(() => {
    const q = pickSearch.trim().toLowerCase();
    if (!q) return presets;
    return presets.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [presets, pickSearch]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#F59E0B]/30 bg-gradient-to-r from-[#78530A]/80 via-[#92650C]/70 to-[#5C3D06]/80 p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FDE68A]">
              <Sparkles className="w-3.5 h-3.5" />
              Services Menu
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-display font-bold text-[#F8FAFC]">
              All services you offer
            </h1>
            <p className="mt-1 text-sm text-[#FEF3C7]/85">
              Pick from common photography services or add your own — price optional.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="min-w-[96px] rounded-xl bg-[#080B14]/45 border border-white/15 px-4 py-3 text-center backdrop-blur-sm">
              <p className="text-2xl font-display font-bold text-[#F8FAFC] leading-none">
                {stats.activeCount}
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]/80">
                Active
              </p>
            </div>
            <div className="min-w-[118px] rounded-xl bg-[#080B14]/45 border border-white/15 px-4 py-3 text-center backdrop-blur-sm">
              <p className="text-2xl font-display font-bold text-[#F8FAFC] leading-none">
                {formatINR(stats.totalValue)}
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]/80">
                Total Value
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Search + Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or code..."
            className="input-field pl-10 text-sm"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openPickFromList}
            className="btn-outline text-sm px-4 py-2.5 inline-flex items-center gap-2"
          >
            <ListChecks className="w-4 h-4 text-[#FBBF24]" />
            Pick from list
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="btn-gold text-sm px-4 py-2.5 inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Custom service
          </button>
        </div>
      </div>

      {/* Rename All Case Toolbar */}
      <div className="card-surface px-4 py-2.5 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mr-1">
          Rename All:
        </span>
        {(
          [
            { key: 'upper', prefix: 'AA', label: 'ALL CAPS' },
            { key: 'lower', prefix: 'aa', label: 'all small' },
            { key: 'title', prefix: 'Aa Aa', label: 'Title Case' },
            { key: 'sentence', prefix: 'Aa aa', label: 'Sentence case' },
          ] as Array<{ key: ServiceCaseType; prefix: string; label: string }>
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            disabled={renamingCase !== null || services.length === 0}
            onClick={() => handleRenameCase(item.key)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border border-white/10 bg-[#080B14]/60 text-[#CBD5E1] hover:border-[#F59E0B]/45 hover:text-[#FBBF24] transition-colors disabled:opacity-50"
          >
            <span className="text-[10px] font-mono text-[#94A3B8]">{item.prefix}</span>
            <span className="font-medium">{item.label}</span>
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={loadServices} className="btn-outline text-xs px-3 py-1.5">
            Retry
          </button>
        </div>
      )}

      {/* Services Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card-surface p-4 h-24 animate-pulse" />
          ))}
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <Sparkles className="w-10 h-10 text-[#F59E0B]/70 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#F8FAFC]">No services found</h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            {search
              ? 'Try clearing your search query or add a custom service.'
              : 'Pick from common photography services or create your own.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredServices.map((svc) => {
            const isActive = svc.status === 'active';
            return (
              <div
                key={svc.id}
                className={cn(
                  'card-surface p-4 flex flex-col justify-between gap-3 transition-all',
                  isActive
                    ? 'border-white/10 hover:border-[#F59E0B]/35'
                    : 'opacity-65 border-white/5'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex items-center flex-wrap gap-1.5">
                    <h3 className="text-sm font-semibold text-[#F8FAFC] leading-snug break-words">
                      {svc.name}
                    </h3>
                    {svc.code && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/25 text-[10px] font-mono font-semibold text-[#FBBF24] uppercase shrink-0">
                        {svc.code}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    onClick={() => handleToggleStatus(svc)}
                    title={isActive ? 'Disable service' : 'Enable service'}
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

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    {svc.price !== null && svc.price !== undefined && svc.price > 0
                      ? formatINR(svc.price)
                      : 'ON REQUEST'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(svc)}
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#FBBF24] hover:bg-white/5 transition-colors"
                    title="Edit service"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom / Edit Service Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Service' : 'Add Custom Service'}
        subtitle="Configure service name, short code, and optional rate."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Service Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Candid Photography"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Short Code</label>
              <input
                type="text"
                maxLength={24}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. CAN-PH"
                className="input-field text-sm font-mono uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">
                Price (₹) — Optional
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="Leave blank for ON REQUEST"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudioServiceStatus })}
                className="input-field text-sm"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional deliverables or coverage details"
              className="input-field text-sm"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <button
                type="button"
                onClick={() => setDeleteTarget(editing)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FCA5A5] hover:text-[#EF4444]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete service
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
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
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Service'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Pick from List Modal */}
      <Modal
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        title="Pick from Photography Services"
        subtitle="Select services to add to your studio menu."
        size="lg"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={pickSearch}
              onChange={(e) => setPickSearch(e.target.value)}
              placeholder="Filter presets..."
              className="input-field pl-9 text-sm"
            />
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
            {filteredPresets.map((preset) => {
              const alreadyAdded = existingNamesLower.has(preset.name.toLowerCase());
              const isSelected = selectedPresetNames.has(preset.name);
              return (
                <button
                  key={preset.code}
                  type="button"
                  disabled={alreadyAdded}
                  onClick={() => togglePresetSelection(preset.name)}
                  className={cn(
                    'w-full text-left rounded-xl border p-3 flex items-start justify-between gap-3 transition-all',
                    alreadyAdded
                      ? 'border-white/5 bg-white/[0.02] opacity-55 cursor-not-allowed'
                      : isSelected
                      ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10'
                      : 'border-white/10 bg-[#080B14]/60 hover:border-white/25'
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#F8FAFC]">{preset.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-[#FBBF24]">
                        {preset.code}
                      </span>
                      {alreadyAdded && (
                        <span className="text-[10px] font-medium text-[#34D399]">Added</span>
                      )}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-0.5">{preset.description}</p>
                  </div>
                  <div
                    className={cn(
                      'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5',
                      alreadyAdded || isSelected
                        ? 'bg-[#F59E0B] border-[#F59E0B] text-[#080B14]'
                        : 'border-white/20'
                    )}
                  >
                    {(alreadyAdded || isSelected) && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs text-[#94A3B8]">
              {selectedPresetNames.size} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickOpen(false)}
                className="btn-outline text-xs px-4 py-2"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedPresetNames.size === 0 || addingPresets}
                onClick={handleAddSelectedPresets}
                className="btn-gold text-xs px-5 py-2 disabled:opacity-50"
              >
                {addingPresets
                  ? 'Adding…'
                  : `Add ${selectedPresetNames.size || ''} Service${selectedPresetNames.size === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Service"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-[#EF4444]/15 text-[#EF4444] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <p className="text-sm text-[#CBD5E1]">
              Are you sure you want to remove <strong className="text-[#F8FAFC]">{deleteTarget?.name}</strong> from your services menu?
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
