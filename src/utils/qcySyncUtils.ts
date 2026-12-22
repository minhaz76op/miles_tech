import type { Product, ProductSpecItem, ProductVariant } from '../types/models';
import {
  buildSearchKeywords,
  generateProductSku,
  generateVariantSku,
} from './productEditorUtils';
import {
  extractStructuredSpecsFromText,
  findDuplicateProduct,
  normalizeDuplicateTitle,
  roundBdtPrice,
  type AllowedAccessoryCategoryId,
  type DuplicateMatchResult,
} from './taobaoImporterUtils';
import {
  lookupVerifiedColorImageUrl,
  sanitizeProductVariants,
} from './variantUtils';

export interface QcyPricingConfig {
  usdToBdtRate: number; // e.g. 122 BDT per USD
  shippingDutyBdt: number; // e.g. ৳350 shipping/duty per earbud unit
  targetMarginPercent: number; // e.g. 25% target profit margin over landed cost
  roundToNearest: number; // e.g. 10 BDT
}

export const DEFAULT_QCY_PRICING_CONFIG: QcyPricingConfig = {
  usdToBdtRate: 122,
  shippingDutyBdt: 350,
  targetMarginPercent: 25,
  roundToNearest: 10,
};

export interface ShopifyQcyImage {
  id?: number;
  src: string;
  alt?: string | null;
}

export interface ShopifyQcyVariant {
  id?: number;
  title?: string;
  option1?: string | null;
  option2?: string | null;
  sku?: string | null;
  price?: string | number;
  compare_at_price?: string | number | null;
  available?: boolean;
  featured_image?: { src?: string } | null;
}

export interface ShopifyQcyProduct {
  id: number | string;
  title: string;
  handle: string;
  body_html?: string | null;
  vendor?: string | null;
  product_type?: string | null;
  tags?: string[] | string;
  variants?: ShopifyQcyVariant[];
  images?: ShopifyQcyImage[];
  _qcyCollection?: string;
}

export interface QcyFetchResponse {
  ok: boolean;
  fetchedAt?: string;
  totalRaw?: number;
  collections?: { slug: string; ok: boolean; count: number }[];
  products: ShopifyQcyProduct[];
  warnings?: string[];
  usedFallbackCatalog?: boolean;
  error?: string;
}

export interface QcyImportDraft {
  draftId: string;
  sourceUrl: string;
  sourceKey: string; // e.g., qcy:qcy-melobuds-pro
  collectionSlug: string;
  priorityId?: PriorityQcyModelId;
  isPriorityModel: boolean;
  priorityBadge?: string;
  sourceOrigin: 'live-qcy' | 'live-enriched' | 'priority-fallback';
  title: string;
  titleBn: string;
  brand: string;
  sku: string;
  categoryId: AllowedAccessoryCategoryId;
  categoryName:
    | 'Wireless Earbuds'
    | 'Smart Glasses'
    | 'Smartwatches'
    | 'Power Banks';
  minUsd: number;
  maxUsd: number;
  minPrice: number; // Landed cost in ৳ (Admin only)
  mainPrice: number; // Primary selling price in ৳
  maxPrice: number; // Highest / Customer selling price in ৳
  originalPrice?: number;
  profitAmount: number;
  profitPercent: number;
  imageUrl: string;
  galleryUrls: string[];
  isImgbbRehosted?: boolean;
  description: string;
  warranty: string;
  estimatedDeliveryDays: string;
  specs: ProductSpecItem[];
  variants: ProductVariant[];
  searchKeywords: string[];
  duplicate: DuplicateMatchResult;
  action: 'import' | 'merge' | 'skip';
}

export type PriorityQcyModelId = 'ht08' | 'ht05' | 'ht15' | 't13-anc';

interface PriorityQcyBlueprint {
  priorityId: PriorityQcyModelId;
  order: number;
  badge: string;
  canonicalTitle: string;
  canonicalTitleBn: string;
  canonicalHandle: string;
  matchHandles: string[];
  matchTitleRe: RegExp;
  defaultUsd: number;
  defaultCompareUsd: number;
  defaultSku: string;
  fallbackImageUrl: string;
  fallbackGalleryUrls: string[];
  fallbackDescription: string;
  fallbackVariants: {
    name: string;
    colorHex: string;
    skuSuffix: string;
    priceUsd: number;
    imageUrl: string;
  }[];
  completeSpecs: ProductSpecItem[];
}

/**
 * Four flagship high-review, high-margin QCY earbuds guaranteed to appear in the Admin
 * QCY Sync preview — enriching live QCY Shopify data when available and supplying
 * complete verified specs, color variants & working images whenever missed or offline.
 */
export const PRIORITY_QCY_BLUEPRINTS: PriorityQcyBlueprint[] = [
  {
    priorityId: 'ht08',
    order: 0,
    badge: 'Flagship • High Margin',
    canonicalTitle: 'QCY MeloBuds Pro (HT08)',
    canonicalTitleBn: 'কিউসিওয়াই মেলোবাডস প্রো (HT08)',
    canonicalHandle: 'qcy-melobuds-pro',
    matchHandles: ['qcy-melobuds-pro', 'melobuds-pro', 'qcy-ht08'],
    matchTitleRe: /\b(melobuds\s*pro|ht08)\b/i,
    defaultUsd: 39.99,
    defaultCompareUsd: 47.99,
    defaultSku: 'HT08-BLACK',
    fallbackImageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_aca60518-7636-48a3-adf8-a2df012c997b.png?v=1779672921',
    fallbackGalleryUrls: [
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_5100e3f6-1bb0-46d6-9f74-4b28d274fc1f.png?v=1779672930',
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_e67771a6-ff24-4132-94b9-0e574872825c.png?v=1779672941',
    ],
    fallbackDescription:
      'Hi-Res Wireless & LDAC certified TWS earbuds with up to 46dB Adaptive Hybrid ANC, 12mm dynamic drivers, 6-Mic AI call clarity, dual-device connection, 360° spatial audio, wear detection, and up to 34H total battery life.',
    fallbackVariants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLACK',
        priceUsd: 39.99,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_aca60518-7636-48a3-adf8-a2df012c997b.png?v=1779672921',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHITE',
        priceUsd: 39.99,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_5100e3f6-1bb0-46d6-9f74-4b28d274fc1f.png?v=1779672930',
      },
      {
        name: 'Gold',
        colorHex: '#D4AF37',
        skuSuffix: 'GOLD',
        priceUsd: 39.99,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_e67771a6-ff24-4132-94b9-0e574872825c.png?v=1779672941',
      },
    ],
    completeSpecs: [
      { key: 'Noise Cancellation', value: '46dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC / SBC', isHighlight: true },
      { key: 'Driver', value: '12mm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Dual-Device)', isHighlight: true },
      { key: 'Total Playtime', value: '34H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
      { key: 'Microphones', value: '6-Mic AI Call ENC', isHighlight: false },
      { key: 'Low Latency', value: '80ms Gaming Mode', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    priorityId: 'ht05',
    order: 1,
    badge: 'Flagship • High Review',
    canonicalTitle: 'QCY HT05 MeloBuds ANC',
    canonicalTitleBn: 'কিউসিওয়াই HT05 মেলোবাডস ANC',
    canonicalHandle: 'qcy-ht05',
    matchHandles: ['qcy-ht05', 'ht05', 'qcy-melobuds-anc', 'melobuds-anc'],
    matchTitleRe: /\b(ht05|melobuds\s*anc)\b/i,
    defaultUsd: 26.99,
    defaultCompareUsd: 39.99,
    defaultSku: 'HT05-BLACK',
    fallbackImageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_09f4dab1-7b63-4bd9-b59b-576a2c561cac.png?v=1782211835',
    fallbackGalleryUrls: [
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_1a23569e-6f57-4a3c-8370-81e8a23ed2c0.png?v=1782211852',
    ],
    fallbackDescription:
      'Best-selling QCY HT05 MeloBuds ANC featuring 40dB Hybrid ANC, 10mm LCP Bio-Diaphragm dynamic drivers, 6-Mic wind-noise-cancelling calls, Transparency Mode, Bluetooth 5.2, and up to 30H playtime.',
    fallbackVariants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLACK',
        priceUsd: 26.99,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_09f4dab1-7b63-4bd9-b59b-576a2c561cac.png?v=1782211835',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHITE',
        priceUsd: 26.99,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_1a23569e-6f57-4a3c-8370-81e8a23ed2c0.png?v=1782211852',
      },
    ],
    completeSpecs: [
      { key: 'Noise Cancellation', value: '40dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: '10mm Bio-Diaphragm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.2', isHighlight: true },
      { key: 'Total Playtime', value: '30H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Microphones', value: '6-Mic AI ENC + Wind Reduction', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    priorityId: 'ht15',
    order: 2,
    badge: 'Flagship • High Margin',
    canonicalTitle: 'QCY AilyBuds Pro (HT15)',
    canonicalTitleBn: 'কিউসিওয়াই আইলিবাডস প্রো (HT15)',
    canonicalHandle: 'qcy-ailybuds-pro-ht15',
    matchHandles: [
      'qcy-ailybuds-pro-ht15',
      'qcy-ailybuds-pro',
      'qcy-ht15',
      'qcy-buds-anc-ht15',
    ],
    matchTitleRe: /\b(ailybuds\s*pro|ht15|buds\s*anc.*ht15)\b/i,
    defaultUsd: 22.99,
    defaultCompareUsd: 31.99,
    defaultSku: 'HT15-BLACK',
    fallbackImageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-black-500x500.webp',
    fallbackGalleryUrls: [
      'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-01-500x500.webp',
    ],
    fallbackDescription:
      'Compact QCY AilyBuds Pro (HT15) with up to 45dB Adaptive Hybrid ANC, Bluetooth 5.4 Dual-Device multipoint, 10mm wool-paper bio-diaphragm dynamic drivers, 6-Mic AI call clarity, and 68ms low-latency gaming mode.',
    fallbackVariants: [
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLACK',
        priceUsd: 22.99,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-black-500x500.webp',
      },
      {
        name: 'Arctic White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHITE',
        priceUsd: 22.99,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-01-500x500.webp',
      },
    ],
    completeSpecs: [
      { key: 'Noise Cancellation', value: '45dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Dual-Device)', isHighlight: true },
      { key: 'Driver', value: '10mm Bio-Diaphragm Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '25H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Low Latency', value: '68ms Gaming Mode', isHighlight: false },
      { key: 'Microphones', value: '6-Mic AI Call ENC', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    priorityId: 't13-anc',
    order: 3,
    badge: 'Flagship • Bestseller',
    canonicalTitle: 'QCY T13 ANC',
    canonicalTitleBn: 'কিউসিওয়াই T13 ANC',
    canonicalHandle: 'qcy-t13-anc',
    matchHandles: ['qcy-t13-anc', 't13-anc', 'qcy-ht06'],
    matchTitleRe: /\b(t13\s*anc|ht06)\b/i,
    defaultUsd: 24.29,
    defaultCompareUsd: 32.99,
    defaultSku: 'HT06-BLACK',
    fallbackImageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_e1a505d9-3849-4a73-9b6f-8a3a1730d6f3.png?v=1782211889',
    fallbackGalleryUrls: [
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_0b87180c-ae67-4191-93e9-ab403599df1a.png?v=1782211898',
    ],
    fallbackDescription:
      'QCY T13 ANC true wireless earbuds offering up to 30dB active noise cancellation, 10mm bio-diaphragm driver, quad-mic wind-resistant call ENC, 68ms ultra-low latency, Bluetooth 5.3, IPX5 water resistance, and 30H playtime.',
    fallbackVariants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLACK',
        priceUsd: 24.29,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_e1a505d9-3849-4a73-9b6f-8a3a1730d6f3.png?v=1782211889',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHITE',
        priceUsd: 24.29,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_0b87180c-ae67-4191-93e9-ab403599df1a.png?v=1782211898',
      },
    ],
    completeSpecs: [
      { key: 'Noise Cancellation', value: '30dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: '10mm Bio-Diaphragm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Total Playtime', value: '30H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Low Latency', value: '68ms Gaming Mode', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
];

const NON_EARBUD_EXCLUSION_RE =
  /\b(headphone|headphones|over-ear|on-ear|headset|bluetooth\s*speaker|portable\s*speaker|soundbar|smartwatch|smart\s*watch|watch\s*(gt|gts|gs|elite|pro)|charging\s*cable|charger|ear\s*tips?\s*only|silicone\s*case\s*only|protective\s*case\s*only|power\s*bank|qcy\s*h[2346]\w*\b|h3\s*(pro|anc|lite|s)?\b|h4\b|h2\s*pro\b|h6\b|sp\d+\b|heroad\b)\b/i;

const OFFICIAL_EARBUD_SIGNAL_RE =
  /\b(earbud|earbuds|tws|true\s*wireless|open-ear|open\s*ear|in-ear|ows|melobuds|crossky|t13|t17|t20|arcbuds|ailybuds|ht0[5678]|ht1[05]|anc\s*earbuds?)\b/i;

/**
 * Strictly accepts official QCY True Wireless & Open-Ear Earbuds and rejects
 * headphones, speakers, smartwatches, combo bundles with headsets, standalone cables, or chargers.
 */
export function isOfficialQcyEarbud(raw: ShopifyQcyProduct): boolean {
  const tagsText = Array.isArray(raw.tags)
    ? raw.tags.join(' ')
    : String(raw.tags ?? '');
  const titleAndType = `${raw.title ?? ''} ${raw.handle ?? ''} ${raw.product_type ?? ''}`;

  if (NON_EARBUD_EXCLUSION_RE.test(titleAndType)) {
    return false;
  }

  // Reject multi-product bundle titles containing "+" alongside non-earbuds
  if (raw.title?.includes('+') && /head|speaker|watch|gt2|h3|h6/i.test(raw.title)) {
    return false;
  }

  if (OFFICIAL_EARBUD_SIGNAL_RE.test(`${titleAndType} ${tagsText}`)) {
    return true;
  }

  if (
    raw._qcyCollection === 'true-wireless-earbuds' ||
    raw._qcyCollection === 'open-ear-earbuds' ||
    raw._qcyCollection === 'half-in-ear-earbuds'
  ) {
    return true;
  }

  return false;
}

/**
 * Strips HTML tags and common entities from Shopify `body_html` cleanly.
 */
export function stripHtmlToCleanText(html?: string | null): string {
  if (!html) return '';
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : ' ';
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Converts official QCY USD ($) prices to BDT (৳) landed cost (`minPrice`),
 * `mainPrice`, `maxPrice` (highest / customer-facing selling price), and exact profit.
 */
export function calculateQcyUsdToBdtPricing(
  usdPrices: number[],
  config: QcyPricingConfig = DEFAULT_QCY_PRICING_CONFIG
): {
  minUsd: number;
  maxUsd: number;
  minPrice: number;
  mainPrice: number;
  maxPrice: number;
  profitAmount: number;
  profitPercent: number;
} {
  const valid = usdPrices
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return {
      minUsd: 0,
      maxUsd: 0,
      minPrice: 0,
      mainPrice: 0,
      maxPrice: 0,
      profitAmount: 0,
      profitPercent: 0,
    };
  }

  const minUsd = valid[0];
  const maxUsd = valid[valid.length - 1];
  const rate = Math.max(1, Number(config.usdToBdtRate) || 122);
  const ship = Math.max(0, Number(config.shippingDutyBdt) || 0);
  const margin = Math.max(0, Number(config.targetMarginPercent) || 0);
  const step = Math.max(1, Number(config.roundToNearest) || 10);

  const minPrice = Math.max(1, Math.ceil(minUsd * rate + ship));
  const rawMain = minPrice * (1 + margin / 100);
  const mainPrice = Math.max(minPrice, roundBdtPrice(rawMain, step));

  const maxLanded = Math.max(minPrice, Math.ceil(maxUsd * rate + ship));
  const rawMax = maxLanded * (1 + margin / 100);
  const maxPrice = Math.max(mainPrice, roundBdtPrice(rawMax, step));

  const profitAmount = Math.round(mainPrice - minPrice);
  const profitPercent =
    minPrice > 0 ? Math.round((profitAmount / minPrice) * 100) : 0;

  return {
    minUsd,
    maxUsd,
    minPrice,
    mainPrice,
    maxPrice,
    profitAmount,
    profitPercent,
  };
}

/**
 * Extracts rich QCY earbud technical specifications (`ANC dB`, `Driver`, `Bluetooth`,
 * `Total Playtime`, `IP Rating`, `Codec/LDAC`, and Open-Ear/In-Ear style).
 */
export function extractQcyEarbudSpecs(
  text: string,
  collectionSlug?: string
): ProductSpecItem[] {
  const base = extractStructuredSpecsFromText(text, 'audio');
  const map = new Map<string, ProductSpecItem>();
  base.forEach((item) => map.set(item.key.toLowerCase(), item));

  const upsert = (key: string, value: string, isHighlight = true) => {
    const k = key.toLowerCase();
    if (!map.has(k) && value.trim()) {
      map.set(k, { key, value: value.trim(), isHighlight });
    }
  };

  // Noise Cancellation / ANC dB
  const ancDb = text.match(
    /(\d{2})\s*dB(?:\s*(?:Hybrid|Adaptive|Smart|Active))?\s*(?:ANC|Noise\s*Cancell?ation)?/i
  );
  if (ancDb) {
    upsert('Noise Cancellation', `${ancDb[1]}dB Adaptive Hybrid ANC`, true);
  } else if (/\bhybrid\s*anc\b/i.test(text)) {
    upsert('Noise Cancellation', 'Hybrid ANC', true);
  } else if (/\bactive\s*noise\s*cancell?ation\b|\banc\b/i.test(text)) {
    upsert('Noise Cancellation', 'Active Noise Cancellation (ANC)', true);
  } else if (/\b(6|4|quad|dual)[-\s]*mic\b.*\benc\b|\benc\b/i.test(text)) {
    upsert('Noise Cancellation', 'Multi-Mic AI ENC', true);
  }

  // Driver Size / Architecture
  const driverMatch = text.match(
    /(\d+(?:\.\d+)?)\s*mm\s*(?:bio[-\s]?diaphragm|titanium|dynamic|wool|wool[-\s]?paper|dual|mems)?\s*(?:driver|speaker)?/i
  );
  if (driverMatch) {
    const extra = /mems|dual[-\s]?driver/i.test(text)
      ? 'Dual-Driver (MEMS + Dynamic)'
      : `${driverMatch[1]}mm Dynamic Driver`;
    upsert('Driver', extra, true);
  } else if (/\bmems\b/i.test(text)) {
    upsert('Driver', 'Dual-Driver (MEMS + Dynamic)', true);
  }

  // Bluetooth Version
  const btMatch = text.match(/\b(?:bluetooth|bt)\s*(6\.0|5\.[0-4])\b/i);
  if (btMatch) {
    upsert('Connectivity', `Bluetooth ${btMatch[1]}`, true);
  }

  // Total Playtime
  const playtimeMatch = text.match(
    /(\d{2,3})\s*(?:h|hrs?|hours?)\s*(?:total\s*)?(?:playtime|playback|battery\s*life|listening)?/i
  );
  if (playtimeMatch) {
    const hrs = Number(playtimeMatch[1]);
    if (hrs >= 12 && hrs <= 120) {
      upsert('Total Playtime', `${hrs}H Total Playtime`, true);
    }
  }

  // IP Rating / Water Resistance
  const ipMatch = text.match(/\b(IPX[4-8]|IP[56][4-8])\b/i);
  if (ipMatch) {
    upsert('Water Resistance', ipMatch[1].toUpperCase(), false);
  }

  // Audio Codec / LDAC / Hi-Res
  const codecs: string[] = [];
  if (/\bldac\b/i.test(text)) codecs.push('LDAC');
  if (/\bhi[-\s]?res\b/i.test(text)) codecs.push('Hi-Res Audio');
  if (/\baptx\b/i.test(text)) codecs.push('aptX');
  if (/\baac\b/i.test(text)) codecs.push('AAC');
  if (/\bsbc\b/i.test(text)) codecs.push('SBC');
  if (codecs.length > 0) {
    upsert('Audio Codec', codecs.join(' / '), true);
  }

  // Earbud Form Factor
  if (
    collectionSlug === 'open-ear-earbuds' ||
    /\b(crossky|open[-\s]?ear|clip[-\s]?on|ows)\b/i.test(text)
  ) {
    upsert('Style', 'Open-Ear Wireless (OWS)', false);
  } else {
    upsert('Style', 'True Wireless In-Ear (TWS)', false);
  }

  return Array.from(map.values());
}

function mergeSpecsWithBlueprint(
  extracted: ProductSpecItem[],
  blueprintSpecs?: ProductSpecItem[]
): ProductSpecItem[] {
  if (!blueprintSpecs || blueprintSpecs.length === 0) return extracted;
  const merged = new Map<string, ProductSpecItem>();
  // Extracted live specs first
  extracted.forEach((sp) => {
    merged.set(sp.key.toLowerCase(), sp);
  });
  // Fill any missing keys from the verified flagship blueprint
  blueprintSpecs.forEach((sp) => {
    const key = sp.key.toLowerCase();
    if (!merged.has(key)) {
      merged.set(key, sp);
    }
  });
  return Array.from(merged.values());
}

const COLOR_HEX_HINTS: Record<string, string> = {
  black: '#141419',
  midnight: '#141419',
  obsidian: '#111114',
  white: '#F4F4F5',
  arctic: '#F4F4F5',
  pearl: '#F4F4F5',
  cream: '#F5EFE6',
  beige: '#E5D9C5',
  silver: '#CBD5E1',
  grey: '#64748B',
  gray: '#64748B',
  titanium: '#94A3B8',
  gold: '#D4AF37',
  blue: '#2563EB',
  navy: '#1E3A8A',
  green: '#16A34A',
  pink: '#EC4899',
  purple: '#7C3AED',
  violet: '#7C3AED',
  red: '#DC2626',
  orange: '#EA580C',
};

function inferColorHex(name: string): string {
  const lower = name.toLowerCase();
  for (const [token, hex] of Object.entries(COLOR_HEX_HINTS)) {
    if (lower.includes(token)) return hex;
  }
  return '#18181B';
}

function normalizeQcyTitle(rawTitle: string): string {
  const trimmed = rawTitle.replace(/\s+/g, ' ').trim();
  if (/^qcy\b/i.test(trimmed)) return trimmed;
  return `QCY ${trimmed}`;
}

function matchPriorityBlueprint(
  handle: string,
  title: string
): PriorityQcyBlueprint | undefined {
  const hLower = handle.toLowerCase();
  return PRIORITY_QCY_BLUEPRINTS.find(
    (bp) => bp.matchHandles.includes(hLower) || bp.matchTitleRe.test(title)
  );
}

function createDraftFromPriorityBlueprint(
  bp: PriorityQcyBlueprint,
  existingProducts: Product[],
  existingDrafts: QcyImportDraft[],
  pricingConfig: QcyPricingConfig
): QcyImportDraft {
  const sourceKey = `qcy:${bp.canonicalHandle}`;
  const sourceUrl = `https://www.qcy.com/products/${bp.canonicalHandle}`;
  const usdPrices = bp.fallbackVariants.map((v) => v.priceUsd);
  const pricing = calculateQcyUsdToBdtPricing(usdPrices, pricingConfig);
  const comparePricing = calculateQcyUsdToBdtPricing(
    [bp.defaultCompareUsd],
    pricingConfig
  );
  const originalPrice =
    comparePricing.maxPrice > pricing.maxPrice
      ? comparePricing.maxPrice
      : undefined;

  const sku = bp.defaultSku;
  const variants: ProductVariant[] = bp.fallbackVariants.map((fv, idx) => {
    const vp = calculateQcyUsdToBdtPricing([fv.priceUsd], pricingConfig);
    return {
      variantId: `qcy_pri_${bp.priorityId}_v${idx + 1}`,
      name: fv.name,
      variantType: 'Color',
      colorHex: fv.colorHex,
      price: vp.maxPrice || pricing.maxPrice,
      stockQuantity: 12,
      sku: generateVariantSku(sku, fv.skuSuffix, idx),
      imageUrl: fv.imageUrl,
    };
  });

  const specMap: Record<string, string> = {};
  bp.completeSpecs.forEach((s) => {
    specMap[s.key] = s.value;
  });

  const searchKeywords = buildSearchKeywords({
    title: bp.canonicalTitle,
    titleBn: bp.canonicalTitleBn,
    brand: 'QCY',
    categoryId: 'audio',
    categoryName: 'Wireless Earbuds',
    sku,
    variants: variants.map((v) => ({
      name: v.name,
      variantType: v.variantType,
      sku: v.sku,
    })),
    specifications: specMap,
  });

  let duplicate: DuplicateMatchResult = findDuplicateProduct(
    {
      title: bp.canonicalTitle,
      sku,
      sourceKey,
      categoryId: 'audio',
    },
    existingProducts
  );

  if (!duplicate.isDuplicate) {
    const batchDup = existingDrafts.find(
      (prev) =>
        prev.sourceKey === sourceKey ||
        normalizeDuplicateTitle(prev.title) ===
          normalizeDuplicateTitle(bp.canonicalTitle)
    );
    if (batchDup) {
      duplicate = {
        isDuplicate: true,
        matchReason: 'batch',
        matchedTitle: batchDup.title,
      };
    }
  }

  return {
    draftId: `qcy_${bp.canonicalHandle}_${existingDrafts.length}`,
    sourceUrl,
    sourceKey,
    collectionSlug: 'true-wireless-earbuds',
    priorityId: bp.priorityId,
    isPriorityModel: true,
    priorityBadge: bp.badge,
    sourceOrigin: 'priority-fallback',
    title: bp.canonicalTitle,
    titleBn: bp.canonicalTitleBn,
    brand: 'QCY',
    sku,
    categoryId: 'audio',
    categoryName: 'Wireless Earbuds',
    minUsd: pricing.minUsd,
    maxUsd: pricing.maxUsd,
    minPrice: pricing.minPrice,
    mainPrice: pricing.mainPrice,
    maxPrice: pricing.maxPrice,
    originalPrice,
    profitAmount: pricing.profitAmount,
    profitPercent: pricing.profitPercent,
    imageUrl: bp.fallbackImageUrl,
    galleryUrls: bp.fallbackGalleryUrls,
    description: bp.fallbackDescription,
    warranty: '6 Months Official Warranty',
    estimatedDeliveryDays: '2-3 Days',
    specs: bp.completeSpecs,
    variants,
    searchKeywords,
    duplicate,
    action: duplicate.isDuplicate ? 'skip' : 'import',
  };
}

/**
 * Transforms official QCY Shopify JSON products into editable `QcyImportDraft` items
 * strictly in `Wireless Earbuds`, guarantees our 4 Flagship Priority models
 * (`HT08`, `HT05`, `HT15`, `T13 ANC`) are always present in the preview (merging live QCY
 * feed data when present and supplying verified fallback data if missed/offline), and
 * runs strict anti-duplicate protection against live Firestore products.
 */
export function parseQcyProductsToDrafts(
  rawProducts: ShopifyQcyProduct[],
  existingProducts: Product[],
  pricingConfig: QcyPricingConfig = DEFAULT_QCY_PRICING_CONFIG
): QcyImportDraft[] {
  const drafts: QcyImportDraft[] = [];
  const seenPriorityIds = new Set<PriorityQcyModelId>();

  for (const raw of rawProducts) {
    if (!raw || !raw.title || !isOfficialQcyEarbud(raw)) continue;

    const handle = String(raw.handle || raw.id)
      .trim()
      .toLowerCase();
    const normalizedTitle = normalizeQcyTitle(raw.title);
    const priorityBp = matchPriorityBlueprint(handle, normalizedTitle);

    // Avoid adding two live items that map to the same priority flagship model
    if (priorityBp) {
      if (seenPriorityIds.has(priorityBp.priorityId)) continue;
      seenPriorityIds.add(priorityBp.priorityId);
    }

    const title = priorityBp ? priorityBp.canonicalTitle : normalizedTitle;
    const titleBn = priorityBp ? priorityBp.canonicalTitleBn : '';
    const canonicalHandle = priorityBp ? priorityBp.canonicalHandle : handle;
    const sourceKey = `qcy:${canonicalHandle}`;
    const sourceUrl = `https://www.qcy.com/products/${canonicalHandle}`;
    const cleanBody = stripHtmlToCleanText(raw.body_html);
    const tagsText = Array.isArray(raw.tags)
      ? raw.tags.join(', ')
      : String(raw.tags ?? '');
    const combinedText = `${title}\n${tagsText}\n${cleanBody}`;

    const shopifyVariants = Array.isArray(raw.variants) ? raw.variants : [];
    const variantUsdPrices = shopifyVariants
      .map((v) => Number(v.price))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (variantUsdPrices.length === 0 && priorityBp) {
      variantUsdPrices.push(priorityBp.defaultUsd);
    }

    const compareUsdPrices = shopifyVariants
      .map((v) => Number(v.compare_at_price))
      .filter((n) => Number.isFinite(n) && n > 0);

    const pricing = calculateQcyUsdToBdtPricing(variantUsdPrices, pricingConfig);

    // Optional strikethrough MSRP if Shopify has a higher compare_at_price
    let originalPrice: number | undefined;
    if (compareUsdPrices.length > 0 && pricing.maxPrice > 0) {
      const comparePricing = calculateQcyUsdToBdtPricing(
        compareUsdPrices,
        pricingConfig
      );
      if (comparePricing.maxPrice > pricing.maxPrice) {
        originalPrice = comparePricing.maxPrice;
      }
    }

    const rawImages = (raw.images ?? [])
      .map((img) => (typeof img?.src === 'string' ? img.src.trim() : ''))
      .filter((u) => /^https?:\/\//i.test(u));
    const uniqueImages = Array.from(new Set(rawImages));
    const imageUrl = uniqueImages[0] ?? priorityBp?.fallbackImageUrl ?? '';
    const galleryUrls =
      uniqueImages.length > 1
        ? uniqueImages.slice(1, 8)
        : priorityBp?.fallbackGalleryUrls ?? [];

    const firstSku = shopifyVariants.find((v) => v.sku?.trim())?.sku?.trim();
    const sku =
      firstSku?.toUpperCase() ||
      priorityBp?.defaultSku ||
      generateProductSku('QCY', 'audio', title);

    const extractedSpecs = extractQcyEarbudSpecs(combinedText, raw._qcyCollection);
    const specs = mergeSpecsWithBlueprint(
      extractedSpecs,
      priorityBp?.completeSpecs
    );

    // Build color variants from official Shopify variants (filtering out unavailable colors when available ones exist)
    const availableShopifyVariants = shopifyVariants.filter(
      (v) => v.available !== false
    );
    const activeShopifyVariants =
      availableShopifyVariants.length > 0
        ? availableShopifyVariants
        : shopifyVariants;

    const seenQcyVariantNames = new Set<string>();
    const rawQcyVariants: ProductVariant[] =
      activeShopifyVariants.length > 0
        ? activeShopifyVariants
            .map((v, idx) => {
              const rawName = (v.option1 || v.title || '').trim();
              const variantName =
                !rawName || /^default\s*title$/i.test(rawName)
                  ? 'Black'
                  : rawName;
              const vUsd = Number(v.price);
              const vPricing =
                Number.isFinite(vUsd) && vUsd > 0
                  ? calculateQcyUsdToBdtPricing([vUsd], pricingConfig)
                  : pricing;
              return {
                variantId: `qcy_v_${idx + 1}_${String(v.id ?? idx)}`,
                name: variantName,
                variantType: 'Color' as const,
                colorHex: inferColorHex(variantName),
                price: vPricing.maxPrice || pricing.maxPrice,
                stockQuantity: v.available === false ? 0 : 12,
                sku:
                  v.sku?.trim().toUpperCase() ||
                  generateVariantSku(sku, variantName, idx),
                imageUrl:
                  v.featured_image?.src?.trim() ||
                  lookupVerifiedColorImageUrl(title, variantName) ||
                  undefined,
              };
            })
            .filter((v) => {
              const key = v.name.toLowerCase();
              if (seenQcyVariantNames.has(key)) return false;
              seenQcyVariantNames.add(key);
              return true;
            })
        : priorityBp
          ? priorityBp.fallbackVariants.map((fv, idx) => ({
              variantId: `qcy_pri_${priorityBp.priorityId}_v${idx + 1}`,
              name: fv.name,
              variantType: 'Color',
              colorHex: fv.colorHex,
              price: pricing.maxPrice,
              stockQuantity: 12,
              sku: generateVariantSku(sku, fv.skuSuffix, idx),
              imageUrl: fv.imageUrl,
            }))
          : [
              {
                variantId: 'qcy_v_1',
                name: 'Obsidian Black',
                variantType: 'Color',
                colorHex: '#141419',
                price: pricing.maxPrice,
                stockQuantity: 12,
                sku: generateVariantSku(sku, 'Obsidian Black', 0),
              },
            ];

    const variants = sanitizeProductVariants(
      title,
      rawQcyVariants,
      imageUrl,
      galleryUrls
    );

    const specMap: Record<string, string> = {};
    specs.forEach((s) => {
      specMap[s.key] = s.value;
    });

    const searchKeywords = buildSearchKeywords({
      title,
      titleBn: titleBn || undefined,
      brand: 'QCY',
      categoryId: 'audio',
      categoryName: 'Wireless Earbuds',
      sku,
      variants: variants.map((v) => ({
        name: v.name,
        variantType: v.variantType,
        sku: v.sku,
      })),
      specifications: specMap,
    });

    let duplicate: DuplicateMatchResult = findDuplicateProduct(
      {
        title,
        sku,
        sourceKey,
        categoryId: 'audio',
      },
      existingProducts
    );

    if (!duplicate.isDuplicate) {
      const batchDup = drafts.find(
        (prev) =>
          prev.sourceKey === sourceKey ||
          normalizeDuplicateTitle(prev.title) === normalizeDuplicateTitle(title)
      );
      if (batchDup) {
        duplicate = {
          isDuplicate: true,
          matchReason: 'batch',
          matchedTitle: batchDup.title,
        };
      }
    }

    const descriptionSummary =
      cleanBody.slice(0, 420).trim() ||
      priorityBp?.fallbackDescription ||
      `${title} — ${specs
        .slice(0, 4)
        .map((s) => `${s.key}: ${s.value}`)
        .join(' • ')}.`;

    drafts.push({
      draftId: `qcy_${canonicalHandle}_${drafts.length}`,
      sourceUrl,
      sourceKey,
      collectionSlug: raw._qcyCollection || 'true-wireless-earbuds',
      priorityId: priorityBp?.priorityId,
      isPriorityModel: Boolean(priorityBp),
      priorityBadge: priorityBp?.badge,
      sourceOrigin: priorityBp ? 'live-enriched' : 'live-qcy',
      title,
      titleBn,
      brand: 'QCY',
      sku,
      categoryId: 'audio',
      categoryName: 'Wireless Earbuds',
      minUsd: pricing.minUsd,
      maxUsd: pricing.maxUsd,
      minPrice: pricing.minPrice,
      mainPrice: pricing.mainPrice,
      maxPrice: pricing.maxPrice,
      originalPrice,
      profitAmount: pricing.profitAmount,
      profitPercent: pricing.profitPercent,
      imageUrl,
      galleryUrls,
      description: descriptionSummary,
      warranty: '6 Months Official Warranty',
      estimatedDeliveryDays: '2-3 Days',
      specs,
      variants,
      searchKeywords,
      duplicate,
      action: duplicate.isDuplicate ? 'skip' : 'import',
    });
  }

  // Guarantee all 4 Priority Flagship models are present without creating duplicates
  for (const bp of PRIORITY_QCY_BLUEPRINTS) {
    if (!seenPriorityIds.has(bp.priorityId)) {
      seenPriorityIds.add(bp.priorityId);
      drafts.push(
        createDraftFromPriorityBlueprint(
          bp,
          existingProducts,
          drafts,
          pricingConfig
        )
      );
    }
  }

  // Sort Priority models first (HT08 -> HT05 -> HT15 -> T13 ANC), then remaining live models
  const priorityOrderMap = new Map<PriorityQcyModelId, number>(
    PRIORITY_QCY_BLUEPRINTS.map((bp) => [bp.priorityId, bp.order])
  );

  drafts.sort((a, b) => {
    const aOrd = a.priorityId != null ? (priorityOrderMap.get(a.priorityId) ?? 99) : 99;
    const bOrd = b.priorityId != null ? (priorityOrderMap.get(b.priorityId) ?? 99) : 99;
    if (aOrd !== bOrd) return aOrd - bOrd;
    return 0;
  });

  return drafts;
}

/**
 * Fetches official QCY earbuds catalog through our zero-cost `/api/fetch-qcy-earbuds`
 * serverless/dev endpoint with clean client-side & curated fallback support so all
 * flagship priority models are always ready in preview even if live QCY endpoints hit limits.
 */
export async function fetchQcyOfficialCatalog(): Promise<QcyFetchResponse> {
  // 1. Primary: CORS-safe Vercel serverless / Vite dev proxy
  try {
    const response = await fetch('/api/fetch-qcy-earbuds', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const data = (await response.json()) as QcyFetchResponse;
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        return data;
      }
    }
  } catch {
    // Fall through cleanly to direct CORS fallback & priority fallback catalog
  }

  // 2. Secondary: Direct client fetch in case environment serves static files without /api
  const endpoints = [
    {
      slug: 'true-wireless-earbuds',
      url: 'https://www.qcy.com/collections/true-wireless-earbuds/products.json?limit=250',
    },
    {
      slug: 'open-ear-earbuds',
      url: 'https://www.qcy.com/collections/open-ear-earbuds/products.json?limit=250',
    },
  ];

  const collected = new Map<string, ShopifyQcyProduct>();
  const warnings: string[] = [];

  await Promise.all(
    endpoints.map(async (ep) => {
      try {
        const res = await fetch(ep.url, { method: 'GET' });
        if (!res.ok) {
          warnings.push(`${ep.slug}: HTTP ${res.status}`);
          return;
        }
        const json = (await res.json()) as { products?: ShopifyQcyProduct[] };
        for (const item of json.products ?? []) {
          const k = String(item?.handle || item?.id || '').toLowerCase();
          if (k && !collected.has(k)) {
            collected.set(k, { ...item, _qcyCollection: ep.slug });
          }
        }
      } catch {
        warnings.push(`${ep.slug}: Blocked by network or CORS`);
      }
    })
  );

  if (collected.size > 0) {
    return {
      ok: true,
      fetchedAt: new Date().toISOString(),
      totalRaw: collected.size,
      products: Array.from(collected.values()),
      warnings,
    };
  }

  // 3. Guaranteed Priority Fallback: returns empty live list + `usedFallbackCatalog: true`
  // so parseQcyProductsToDrafts hydrates all 4 flagship priority models seamlessly.
  return {
    ok: true,
    fetchedAt: new Date().toISOString(),
    totalRaw: 0,
    products: [],
    warnings,
    usedFallbackCatalog: true,
  };
}
