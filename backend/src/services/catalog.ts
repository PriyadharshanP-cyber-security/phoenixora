import mongoose from 'mongoose';
import { Package, Service, Studio } from '../models';

export interface ServicePreset {
  name: string;
  code: string;
  description: string;
  defaultSelected?: boolean;
}

export const COMMON_PHOTOGRAPHY_SERVICES: ServicePreset[] = [
  {
    name: 'Traditional Photography',
    code: 'TRD-PH',
    description: 'Full-event traditional photography coverage with posed and family portraits',
    defaultSelected: true,
  },
  {
    name: 'Traditional Videography',
    code: 'TRD-VID',
    description: 'Continuous traditional video coverage of ceremonies and rituals',
    defaultSelected: true,
  },
  {
    name: 'Candid Photography',
    code: 'CAN-PH',
    description: 'Natural storytelling candid moments and editorial couple portraits',
    defaultSelected: true,
  },
  {
    name: 'Candid Videography',
    code: 'CAN-VID',
    description: 'Cinematic highlight film and candid motion storytelling',
    defaultSelected: true,
  },
  {
    name: 'Drone',
    code: 'DRN',
    description: 'Aerial 4K drone photography and cinematic venue flyovers',
    defaultSelected: true,
  },
  {
    name: 'Pre-Wedding (Photos Only)',
    code: 'PRE-PH',
    description: 'Curated outdoor or studio pre-wedding portrait session',
    defaultSelected: true,
  },
  {
    name: 'Pre-Wedding (Photos and Video)',
    code: 'PRE-PV',
    description: 'Full pre-wedding photo shoot with cinematic save-the-date film',
    defaultSelected: true,
  },
  {
    name: 'Cinematic Wedding Film',
    code: 'CIN-FLM',
    description: 'Feature-length color-graded wedding cinema edit with licensed audio',
  },
  {
    name: 'Live Streaming',
    code: 'LIV-STR',
    description: 'Multi-camera HD live broadcast for remote family and guests',
  },
  {
    name: 'LED Wall Display',
    code: 'LED-WLL',
    description: 'Live event projection on high-brightness LED screen setup',
  },
  {
    name: '360 Photo Booth',
    code: 'PHT-BTH',
    description: 'Interactive guest photo booth with instant sharing & prints',
  },
  {
    name: 'Premium Karizma Album',
    code: 'PRM-ALB',
    description: 'Custom-designed layflat wedding album with protective box',
  },
  {
    name: 'Maternity Shoot',
    code: 'MAT-SHT',
    description: 'Styled indoor or outdoor maternity portrait session',
  },
  {
    name: 'Newborn & Baby Shoot',
    code: 'BBY-SHT',
    description: 'Themed newborn and milestone baby photography session',
  },
  {
    name: 'Engagement Coverage',
    code: 'ENG-COV',
    description: 'Ring ceremony, couple portraits, and family group coverage',
  },
  {
    name: 'Reception Coverage',
    code: 'REC-COV',
    description: 'Evening stage, couple entry, and candid reception coverage',
  },
];

export const DEFAULT_PACKAGE_CATEGORIES = [
  'Wedding',
  'Pre-Wedding',
  'Engagement',
  'Birthday',
  'Baby & Maternity',
  'Corporate',
];

export const DEFAULT_INITIAL_PACKAGES: Array<{
  name: string;
  category: string;
  price: number;
  items: string[];
  description: string;
  sortOrder: number;
}> = [
  {
    name: 'Wedding Package - 1',
    category: 'Wedding',
    price: 35000,
    items: [
      'TRADITIONAL PHOTOGRAPHY',
      'TRADITIONAL VIDEOGRAPHY',
      '1 PREMIUM ALBUM',
      'FRAMES-2',
      'CALENDAR-1',
      'PENDRIVE WITH HD EDITED PHOTOS AND EDITED VIDEOS',
      'UNLIMITED PHOTO & VIDEO CAPTURED',
    ],
    description: 'Essential traditional wedding coverage with album, frames, and edited deliverables.',
    sortOrder: 0,
  },
  {
    name: 'Wedding Package - 2',
    category: 'Wedding',
    price: 69000,
    items: [
      'TRADITIONAL PHOTOGRAPHY',
      'TRADITIONAL VIDEOGRAPHY',
      'CANDID PHOTOGRAPHY',
      'DRONE VIDEOGRAPHY (DRONE CINEMATIC VIDEO)',
      '1 PREMIUM ALBUM WITH SUITCASE BOX',
      'FRAMES-2',
      'CALENDAR-2',
      'PENDRIVE WITH HD EDITED PHOTOS AND EDITED VIDEOS',
      'PRIVATE ONLINE PHOTO GALLERY',
      'UNLIMITED PHOTO & VIDEO CAPTURED',
    ],
    description: 'Complete traditional + candid + drone wedding package with private online gallery.',
    sortOrder: 1,
  },
  {
    name: 'Wedding Package - 3',
    category: 'Wedding',
    price: 111000,
    items: [
      'TRADITIONAL PHOTOGRAPHY',
      'TRADITIONAL VIDEOGRAPHY',
      'CANDID PHOTOGRAPHY',
      'CANDID VIDEOGRAPHY (CINEMATIC VIDEO OF 5-6MINS)',
      'DRONE VIDEOGRAPHY (DRONE CINEMATIC VIDEO)',
      'PRE-WEDDING (PHOTO OR VIDEO)',
      '2 PREMIUM ALBUM WITH SUITCASE BOX',
      'FRAMES - 2',
      'CALENDAR - 2',
      'PENDRIVE WITH HD EDITED PHOTOS AND EDITED VIDEOS',
      'PRIVATE ONLINE PHOTO GALLERY',
      'UNLIMITED PHOTO & VIDEO CAPTURED',
    ],
    description: 'Signature luxury wedding suite with pre-wedding, candid cinema, drone, and 2 albums.',
    sortOrder: 2,
  },
];

const initializedServicesStudios = new Set<string>();
const initializedPackagesStudios = new Set<string>();

export async function ensureStudioDefaultServices(
  studioId: string | mongoose.Types.ObjectId
): Promise<void> {
  const key = String(studioId);
  if (initializedServicesStudios.has(key)) return;

  const studio = await Studio.findOneAndUpdate(
    { _id: studioId, servicesInitialized: { $ne: true } },
    { $set: { servicesInitialized: true } },
    { new: false }
  );

  if (!studio) {
    initializedServicesStudios.add(key);
    return;
  }

  const defaults = COMMON_PHOTOGRAPHY_SERVICES.filter((s) => s.defaultSelected);
  try {
    await Service.insertMany(
      defaults.map((svc) => ({
        studioId,
        name: svc.name,
        code: svc.code,
        description: svc.description,
        price: null,
        status: 'active',
        isDefault: true,
      })),
      { ordered: false }
    );
    initializedServicesStudios.add(key);
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      initializedServicesStudios.add(key);
    } else {
      throw err;
    }
  }
}

export async function ensureStudioDefaultPackages(
  studioId: string | mongoose.Types.ObjectId
): Promise<void> {
  const key = String(studioId);
  if (initializedPackagesStudios.has(key)) return;

  const studio = await Studio.findOneAndUpdate(
    { _id: studioId, packagesInitialized: { $ne: true } },
    {
      $set: {
        packagesInitialized: true,
      },
    },
    { new: false }
  );

  if (!studio) {
    initializedPackagesStudios.add(key);
    return;
  }

  if (!studio.packageCategories || studio.packageCategories.length === 0) {
    await Studio.updateOne(
      { _id: studioId },
      { $set: { packageCategories: DEFAULT_PACKAGE_CATEGORIES } }
    );
  }

  try {
    await Package.insertMany(
      DEFAULT_INITIAL_PACKAGES.map((pkg) => ({
        studioId,
        name: pkg.name,
        category: pkg.category,
        price: pkg.price,
        items: pkg.items,
        description: pkg.description,
        status: 'active',
        sortOrder: pkg.sortOrder,
      })),
      { ordered: false }
    );
    initializedPackagesStudios.add(key);
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      initializedPackagesStudios.add(key);
    } else {
      throw err;
    }
  }
}

export type CaseType = 'upper' | 'lower' | 'title' | 'sentence';

export function transformServiceNameCase(input: string, caseType: CaseType): string {
  const trimmed = input.trim();
  if (!trimmed) return trimmed;
  switch (caseType) {
    case 'upper':
      return trimmed.toUpperCase();
    case 'lower':
      return trimmed.toLowerCase();
    case 'sentence':
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
    case 'title':
      return trimmed
        .toLowerCase()
        .replace(/(^|[\s\-(/])([a-z])/g, (match, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`);
    default:
      return trimmed;
  }
}
