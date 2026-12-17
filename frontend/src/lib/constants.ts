import { PlanDefinition, PlanId } from '@/types';

export const TRIAL_DURATION_DAYS = 10;

export const CANONICAL_PLANS: PlanDefinition[] = [
  {
    id: 'starter',
    name: 'Starter',
    monthlyPriceInr: 1,
    annualPriceInr: 1499,
    storageLimitBytes: 21474836480, // 20 GB (monthly)
    storageLabel: '20 GB',
    annualStorageLimitBytes: 53687091200, // 50 GB (annual)
    annualStorageLabel: '50 GB',
    galleryLimit: 10,
    galleryLabel: '10 Galleries',
    tagline: 'Built for solo wedding & portrait photographers.',
    features: [
      '20 GB Cloudflare R2 cloud storage',
      'Up to 10 active client galleries',
      'Up to 10 GB link-based file transfer',
      'Client photo selection & comments',
      'One-click ZIP archive downloads',
      'Bookings, calendar & invoicing CRM',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    monthlyPriceInr: 399,
    annualPriceInr: 3990,
    storageLimitBytes: 53687091200, // 50 GB
    storageLabel: '50 GB',
    galleryLimit: -1,
    galleryLabel: 'Unlimited Galleries',
    tagline: 'Full proofing power, branding protection, and analytics.',
    popular: true,
    features: [
      '50 GB Cloudflare R2 cloud storage',
      'Unlimited client galleries',
      'Up to 25 GB link-based file transfer',
      'Custom watermark overlay protection',
      'Password-protected & expiring links',
      'Gallery engagement & selection analytics',
      'Resumable multipart RAW uploads',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    monthlyPriceInr: 799,
    annualPriceInr: 7990,
    storageLimitBytes: 107374182400, // 100 GB
    storageLabel: '100 GB',
    galleryLimit: -1,
    galleryLabel: 'Unlimited Galleries',
    tagline: 'Scale multi-shooter studios with white-label delivery.',
    features: [
      '100 GB Cloudflare R2 cloud storage',
      'Unlimited galleries & team members',
      'Up to 25 GB link-based file transfer',
      'White-label client gallery portal',
      'Advanced revenue & client analytics',
      'Priority support & SLA onboarding',
    ],
  },
];

export const PLAN_MAP: Record<PlanId, PlanDefinition> = {
  free: CANONICAL_PLANS[0],
  starter: CANONICAL_PLANS[0],
  professional: CANONICAL_PLANS[1],
  business: CANONICAL_PLANS[2],
};

/** Resolve storage label and feature text for the selected billing cycle. */
export function getPlanDisplayStorage(
  plan: PlanDefinition,
  cycle: 'monthly' | 'annual'
): { storageLabel: string; features: string[] } {
  if (cycle === 'annual' && plan.annualStorageLabel) {
    const annualLabel = plan.annualStorageLabel;
    return {
      storageLabel: annualLabel,
      features: (plan.features || []).map((f) =>
        f.includes('Cloud Storage') || f.includes('cloud storage')
          ? f.replace(plan.storageLabel, annualLabel)
          : f
      ),
    };
  }
  return { storageLabel: plan.storageLabel, features: plan.features || [] };
}

export const RAW_EXTENSIONS = [
  '.cr2',
  '.cr3',
  '.nef',
  '.nrw',
  '.arw',
  '.srf',
  '.sr2',
  '.dng',
  '.raf',
  '.orf',
  '.rw2',
  '.pef',
  '.raw',
];

export function isRawFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  return RAW_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = bytes / Math.pow(k, i);
  return `${val.toFixed(i === 0 ? 0 : dm)} ${sizes[i]}`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return formatDate(value);
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const CANONICAL_EVENT_TYPES: string[] = [
  'Wedding',
  'Pre-Wedding',
  'Engagement',
  'Reception',
  'Birthday',
  'Baby Shoot',
  'Maternity Shoot',
  'Newborn Shoot',
  'Naming Ceremony',
  'Anniversary',
  'Corporate Event',
  'Other',
];
