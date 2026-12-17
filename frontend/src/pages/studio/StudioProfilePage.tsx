import React, { useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, ImagePlus, Mail, MapPin, Phone, Save, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';
import { getStudioCache, setStudioCache, STUDIO_CACHE_KEYS } from '@/lib/studioCache';
import { InvoiceStudioDetails } from '@/types';

const EMPTY_PROFILE: InvoiceStudioDetails = {
  studioName: '',
  logoUrl: '',
  address: '',
  phone: '',
  email: '',
};

export const StudioProfilePage: React.FC = () => {
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<InvoiceStudioDetails>(
    () => getStudioCache<InvoiceStudioDetails>(STUDIO_CACHE_KEYS.studioProfile) ?? EMPTY_PROFILE
  );
  const [loading, setLoading] = useState(
    () => getStudioCache<InvoiceStudioDetails>(STUDIO_CACHE_KEYS.studioProfile) === undefined
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.auth
      .getStudioProfile()
      .then((res) => {
        setStudioCache(STUDIO_CACHE_KEYS.studioProfile, res);
        if (active) setProfile(res);
      })
      .catch((err) => {
        if (active && !getStudioCache<InvoiceStudioDetails>(STUDIO_CACHE_KEYS.studioProfile)) {
          toast(err instanceof Error ? err.message : 'Unable to load studio profile', { variant: 'error' });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      toast('Please upload a PNG or JPG logo image.', { variant: 'error' });
      return;
    }
    if (file.size > 400 * 1024) {
      toast('Logo image should be under 400 KB.', { variant: 'error' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        setProfile((prev) => ({ ...prev, logoUrl: dataUrl }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.studioName.trim()) {
      toast('Studio Name is required.', { variant: 'error' });
      return;
    }
    setSaving(true);
    setSavedNotice('');
    try {
      const updated = await api.auth.updateStudioProfile({
        studioName: profile.studioName.trim(),
        phone: profile.phone?.trim() || '',
        email: profile.email?.trim() || '',
        address: profile.address?.trim() || '',
        logoUrl: profile.logoUrl?.trim() || '',
      });
      setStudioCache(STUDIO_CACHE_KEYS.studioProfile, updated);
      setProfile(updated);
      setSavedNotice('Studio profile saved. New invoices will automatically use these details.');
      toast('Studio profile updated!', { variant: 'success' });
      void refreshUser().catch(() => {});
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save studio profile', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
          <Building2 className="w-7 h-7 text-[#F59E0B]" />
          Studio Profile
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Save your studio name, contact info, and logo once. Every new invoice automatically pulls these details.
        </p>
      </div>

      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="glass-panel p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#94A3B8] mb-1.5">Studio Name *</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  disabled={loading}
                  value={profile.studioName}
                  onChange={(e) => setProfile({ ...profile, studioName: e.target.value })}
                  placeholder="Lumen & Grace Studio"
                  className="input-field pl-9 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">Studio Phone</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  disabled={loading}
                  value={profile.phone || ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="input-field pl-9 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">Studio Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  disabled={loading}
                  value={profile.email || ''}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  placeholder="studio@phoenixora.app"
                  className="input-field pl-9 text-sm"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-[#94A3B8] mb-1.5">Studio Address</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
                <textarea
                  rows={2}
                  disabled={loading}
                  value={profile.address || ''}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  placeholder="Indiranagar, Bengaluru, Karnataka"
                  className="input-field pl-9 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#080B14]/80 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F8FAFC]">Studio Logo</span>
              {profile.logoUrl && (
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, logoUrl: '' })}
                  className="text-[11px] text-rose-300 hover:underline flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {profile.logoUrl ? (
                <img
                  src={profile.logoUrl}
                  alt="Studio Logo"
                  className="w-16 h-16 rounded-xl object-contain bg-white p-1.5 border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-[#111827] border border-dashed border-white/20 flex items-center justify-center text-[#94A3B8] shrink-0">
                  <ImagePlus className="w-6 h-6" />
                </div>
              )}
              <div className="flex-1 space-y-1.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => logoInputRef.current?.click()}
                  className="btn-secondary py-1.5 px-3 text-xs w-full justify-center"
                >
                  Upload PNG / JPG
                </button>
                <p className="text-[10px] text-[#94A3B8]">Max 400 KB • Used on invoices</p>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Or paste logo URL</label>
              <input
                type="text"
                disabled={loading}
                value={profile.logoUrl || ''}
                onChange={(e) => setProfile({ ...profile, logoUrl: e.target.value })}
                placeholder="https://..."
                className="input-field text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-white/10">
          <button type="submit" disabled={loading || saving} className="btn-primary text-xs px-5 py-2.5">
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Studio Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
