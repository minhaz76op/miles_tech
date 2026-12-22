import type { Product, ProductSpecItem, ProductVariant } from '../types/models';
import {
  buildSearchKeywords,
  generateProductSku,
} from './productEditorUtils';
import { sanitizeProductVariants } from './variantUtils';
import {
  ALLOWED_ACCESSORY_CATEGORIES,
  classifyAccessoryCategory,
  extractStructuredSpecsFromText,
  extractVariantsFromText,
  findDuplicateProduct,
  normalizeDuplicateTitle,
  roundBdtPrice,
  type AllowedAccessoryCategoryId,
  type DuplicateMatchResult,
} from './taobaoImporterUtils';

export interface BdPricingConfig {
  markupMode: 'percent' | 'fixed';
  markupPercent: number; // e.g., 18% markup over BD source cost
  fixedMarkupBdt: number; // e.g., +৳350 flat profit add-on
  packagingBufferBdt: number; // Optional packaging/handling buffer (৳)
  roundToNearest: number; // e.g., 10 BDT
}

export const DEFAULT_BD_PRICING_CONFIG: BdPricingConfig = {
  markupMode: 'percent',
  markupPercent: 18,
  fixedMarkupBdt: 350,
  packagingBufferBdt: 50,
  roundToNearest: 10,
};

export interface BdFetchedProductMetadata {
  ok: boolean;
  url?: string;
  title?: string;
  brand?: string;
  bdtPrice?: number;
  sku?: string;
  imageUrl?: string;
  galleryUrls?: string[];
  description?: string;
  rawSpecText?: string;
  blockedByBotProtection?: boolean;
  error?: string;
}

export interface BdImportDraft {
  draftId: string;
  sourceUrl?: string;
  sourceKey?: string;
  title: string;
  titleBn: string;
  brand: string;
  sku: string;
  categoryId: AllowedAccessoryCategoryId | null;
  categoryName: string;
  blockedReason?: string;
  minPrice: number; // BD Source Cost (৳)
  mainPrice: number; // Primary Selling Price (৳)
  maxPrice: number; // Highest / Customer Selling Price (৳)
  originalPrice?: number;
  profitAmount: number;
  profitPercent: number;
  imageUrl: string;
  galleryUrls: string[];
  description: string;
  warranty: string;
  estimatedDeliveryDays: string;
  specs: ProductSpecItem[];
  variants: ProductVariant[];
  searchKeywords: string[];
  duplicate: DuplicateMatchResult;
  action: 'import' | 'merge' | 'skip';
}

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BANGLA_DIGIT_MAP[ch] ?? ch);
}

/**
 * Direct BDT (৳) sourcing -> selling price & exact profit calculator.
 * Treats the imported BD store price as `minPrice` (sourcing cost in ৳),
 * computes `mainPrice` and `maxPrice` (highest customer selling price in ৳),
 * and returns exact `profitAmount` (৳) and `profitPercent` (%).
 */
export function calculateBdSourcePricing(
  sourceBdtPrice: number,
  config: BdPricingConfig = DEFAULT_BD_PRICING_CONFIG
): {
  minPrice: number;
  mainPrice: number;
  maxPrice: number;
  profitAmount: number;
  profitPercent: number;
} {
  const minPrice = Math.max(0, Math.round(Number(sourceBdtPrice) || 0));
  if (minPrice <= 0) {
    return {
      minPrice: 0,
      mainPrice: 0,
      maxPrice: 0,
      profitAmount: 0,
      profitPercent: 0,
    };
  }

  const buffer = Math.max(0, Number(config.packagingBufferBdt) || 0);
  const step = Math.max(1, Number(config.roundToNearest) || 10);

  const rawSelling =
    config.markupMode === 'fixed'
      ? minPrice + buffer + Math.max(0, Number(config.fixedMarkupBdt) || 0)
      : (minPrice + buffer) * (1 + Math.max(0, Number(config.markupPercent) || 0) / 100);

  const mainPrice = Math.max(minPrice, roundBdtPrice(rawSelling, step));
  const maxPrice = mainPrice;
  const profitAmount = Math.round(mainPrice - minPrice);
  const profitPercent =
    minPrice > 0 ? Math.round((profitAmount / minPrice) * 100) : 0;

  return {
    minPrice,
    mainPrice,
    maxPrice,
    profitAmount,
    profitPercent,
  };
}

/**
 * Extracts a deterministic anti-duplicate source key from any BD store product URL
 * (e.g. `https://www.startech.com.bd/oraimo-spacebuds` -> `bd:startech.com.bd/oraimo-spacebuds`).
 */
export function extractBdSourceKey(textOrUrl: string): {
  sourceKey?: string;
  sourceUrl?: string;
} {
  const urlMatch = textOrUrl.match(/https?:\/\/[^\s"'<>]+/i);
  if (!urlMatch?.[0]) return {};
  try {
    const parsed = new URL(urlMatch[0]);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return {
      sourceUrl: parsed.toString(),
      sourceKey: `bd:${host}${path}`,
    };
  } catch {
    return { sourceUrl: urlMatch[0] };
  }
}

/**
 * Extracts a direct BDT (৳) price from BD store text (English or Bangla digits).
 * Avoids confusing `20,000mAh`, `65W`, `45dB`, years, or BD phone numbers (`01...`) with prices.
 */
export function extractBdtPriceFromText(rawText: string): {
  bdtPrice: number;
  regularPrice?: number;
} {
  const text = toAsciiDigits(rawText);

  const parseToken = (raw: string): number => {
    const n = Number(raw.replace(/,/g, ''));
    return Number.isFinite(n) && n >= 100 && n <= 250_000 ? Math.round(n) : 0;
  };

  // Look for explicit Regular / MRP price vs Special / Offer / BDT price
  const regularMatch = text.match(
    /(?:regular\s*price|mrp|old\s*price|পূর্বের\s*দাম)\s*[:：]?\s*(?:৳|bdt|tk\.?)?\s*(\d{1,3}(?:,\d{3})+|\d{3,6})/i
  );
  const regularPrice = regularMatch?.[1] ? parseToken(regularMatch[1]) : undefined;

  const specialMatch = text.match(
    /(?:special\s*price|offer\s*price|sale\s*price|price|দাম|মূল্য)\s*[:：]\s*(?:৳|bdt|tk\.?)?\s*(\d{1,3}(?:,\d{3})+|\d{3,6})/i
  );
  if (specialMatch?.[1]) {
    const val = parseToken(specialMatch[1]);
    if (val > 0) return { bdtPrice: val, regularPrice };
  }

  // Match currency-tagged BDT amounts: ৳ 2,490 | BDT 2490 | Tk 2,490 | 2,490 টাকা
  const currencyMatches: number[] = [];
  const prefixRe = /(?:৳|bdt|tk\.?)\s*(\d{1,3}(?:,\d{3})+|\d{3,6})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = prefixRe.exec(text)) !== null) {
    const n = parseToken(m[1]);
    if (n > 0) currencyMatches.push(n);
  }
  const suffixRe = /\b(\d{1,3}(?:,\d{3})+|\d{3,6})\s*(?:৳|bdt|tk\.?|টাকা)/gi;
  while ((m = suffixRe.exec(text)) !== null) {
    const n = parseToken(m[1]);
    if (n > 0) currencyMatches.push(n);
  }

  if (currencyMatches.length > 0) {
    // When both sale & regular price appear on a BD page, lowest valid BDT is typically the active source price
    const uniqueSorted = Array.from(new Set(currencyMatches)).sort((a, b) => a - b);
    const active = uniqueSorted[0];
    const highest = uniqueSorted[uniqueSorted.length - 1];
    return {
      bdtPrice: active,
      regularPrice: regularPrice ?? (highest > active ? highest : undefined),
    };
  }

  return { bdtPrice: 0, regularPrice };
}

const KNOWN_BD_ACCESSORY_BRANDS = [
  'Miles TECH',
  'Oraimo',
  'Anker',
  'Soundcore',
  'Baseus',
  'UGREEN',
  'QCY',
  'Haylou',
  'SoundPEATS',
  'Edifier',
  'Xiaomi',
  'Redmi',
  'Amazfit',
  'Kieslect',
  'Mibro',
  'Colmi',
  'CMF',
  'Nothing',
  'OnePlus',
  'Realme',
  'Remax',
  'Joyroom',
  'Havit',
  'Awei',
  'XTRA',
  'Lenovo',
  'Huawei',
  'Samsung',
  'Apple',
  'JBL',
  'Sony',
  'RayNeo',
  'XREAL',
  'Cuktech',
];

function detectBdBrand(text: string, explicitBrand?: string): string {
  if (explicitBrand && explicitBrand.trim().length >= 2) {
    return explicitBrand.trim();
  }
  const labeled = text.match(/(?:brand|ব্র্যান্ড)\s*[:：]\s*([A-Za-z0-9\s-]{2,24})/i)?.[1]?.trim();
  if (labeled) return labeled;
  for (const b of KNOWN_BD_ACCESSORY_BRANDS) {
    if (new RegExp(`\\b${b.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) {
      return b;
    }
  }
  return 'Miles TECH';
}

function extractImageUrlsFromText(text: string): string[] {
  const matches =
    text.match(
      /https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|webp|avif)(?:\?[^\s"'<>]*)?/gi
    ) ?? [];
  return Array.from(new Set(matches));
}

function cleanBdTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\s*[|\-–—]\s*(Star\s*Tech|Gadget\s*&\s*Gear|Apple\s*Gadgets|Ryans|TechLand|Pickaboo|Daraz|Motion\s*View|Dazzle|Sumash\s*Tech|BD|Bangladesh).*$/i, '')
    .replace(/\s+Price\s+in\s+Bangladesh.*$/i, '')
    .replace(/(?:৳|BDT|Tk\.?)\s*\d[\d,]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

/**
 * Converts a fetched BD store URL metadata payload into an editable `BdImportDraft`.
 */
export function buildBdDraftFromMetadata(
  meta: BdFetchedProductMetadata,
  existingProducts: Product[],
  existingDrafts: BdImportDraft[] = [],
  pricingConfig: BdPricingConfig = DEFAULT_BD_PRICING_CONFIG
): BdImportDraft {
  const combinedText = [
    meta.title ?? '',
    meta.brand ?? '',
    meta.description ?? '',
    meta.rawSpecText ?? '',
  ]
    .filter(Boolean)
    .join('\n');

  const title = cleanBdTitle(meta.title || 'Compact Smart Gadget');
  const brand = detectBdBrand(combinedText, meta.brand);
  const { sourceKey, sourceUrl } = extractBdSourceKey(meta.url || '');
  const classification = classifyAccessoryCategory(combinedText);
  const catMeta = classification.categoryId
    ? ALLOWED_ACCESSORY_CATEGORIES[classification.categoryId]
    : null;

  const fallbackPrice = extractBdtPriceFromText(combinedText);
  const sourceBdtPrice =
    meta.bdtPrice && meta.bdtPrice > 0 ? meta.bdtPrice : fallbackPrice.bdtPrice;
  const pricing = calculateBdSourcePricing(sourceBdtPrice, pricingConfig);

  const sku =
    meta.sku?.trim().toUpperCase() ||
    generateProductSku(brand, classification.categoryId ?? 'audio', title);

  const specs = extractStructuredSpecsFromText(
    combinedText,
    classification.categoryId
  );
  const imageUrl = meta.imageUrl?.trim() || catMeta?.defaultImageUrl || '';
  const rawGalleryUrls = (meta.galleryUrls ?? []).filter((u) => u && u !== imageUrl);

  const rawVariants = extractVariantsFromText(
    combinedText,
    sku,
    pricing.mainPrice,
    pricing.maxPrice
  );
  const variants = sanitizeProductVariants(
    title,
    rawVariants,
    meta.imageUrl?.trim() || undefined,
    rawGalleryUrls
  );
  const galleryUrls = Array.from(
    new Set([
      ...rawGalleryUrls,
      ...variants
        .map((v) => v.imageUrl?.trim())
        .filter((u): u is string => Boolean(u) && u !== imageUrl),
    ])
  );

  const specMap: Record<string, string> = {};
  specs.forEach((s) => {
    specMap[s.key] = s.value;
  });

  const searchKeywords = buildSearchKeywords({
    title,
    brand,
    categoryId: classification.categoryId ?? 'audio',
    categoryName: catMeta?.nameEn ?? '',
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
      categoryId: classification.categoryId,
    },
    existingProducts
  );

  if (!duplicate.isDuplicate) {
    const batchDup = existingDrafts.find((prev) => {
      if (sourceKey && prev.sourceKey && prev.sourceKey === sourceKey) return true;
      return normalizeDuplicateTitle(prev.title) === normalizeDuplicateTitle(title);
    });
    if (batchDup) {
      duplicate = {
        isDuplicate: true,
        matchReason: 'batch',
        matchedTitle: batchDup.title,
      };
    }
  }

  const action: BdImportDraft['action'] = classification.blockedReason
    ? 'skip'
    : duplicate.isDuplicate
      ? 'skip'
      : 'import';

  return {
    draftId: `bd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sourceUrl,
    sourceKey,
    title,
    titleBn: '',
    brand,
    sku,
    categoryId: classification.categoryId,
    categoryName: catMeta?.nameEn ?? 'Blocked / Unsupported',
    blockedReason: classification.blockedReason,
    minPrice: pricing.minPrice,
    mainPrice: pricing.mainPrice,
    maxPrice: pricing.maxPrice,
    originalPrice:
      fallbackPrice.regularPrice && fallbackPrice.regularPrice > pricing.maxPrice
        ? fallbackPrice.regularPrice
        : undefined,
    profitAmount: pricing.profitAmount,
    profitPercent: pricing.profitPercent,
    imageUrl,
    galleryUrls,
    description:
      meta.description?.trim() ||
      (specs.length > 0
        ? `${brand} ${title} — ${specs
            .slice(0, 4)
            .map((s) => `${s.key}: ${s.value}`)
            .join(' • ')}.`
        : `${brand} ${title}.`),
    warranty: '6 Months Official Warranty',
    estimatedDeliveryDays: '2-3 Days',
    specs,
    variants,
    searchKeywords,
    duplicate,
    action,
  };
}

/**
 * Parses raw copied BD store text or a JSON array batch directly in BDT (৳)
 * into editable `BdImportDraft` items with strict 4-category gating & anti-duplicate protection.
 */
export function parseBdListingsToDrafts(
  rawInput: string,
  existingProducts: Product[],
  pricingConfig: BdPricingConfig = DEFAULT_BD_PRICING_CONFIG
): BdImportDraft[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  // 1. JSON array or object paste support
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const drafts: BdImportDraft[] = [];
      arr.forEach((raw) => {
        if (!raw || typeof raw !== 'object') return;
        const obj = raw as Record<string, unknown>;
        const rawSpecText = Object.entries(obj)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
          .join('\n');
        const bdtPrice =
          Number(obj.minPrice ?? obj.price ?? obj.bdtPrice ?? obj.cost ?? 0) ||
          extractBdtPriceFromText(rawSpecText).bdtPrice;
        const draft = buildBdDraftFromMetadata(
          {
            ok: true,
            url: typeof obj.url === 'string' ? obj.url : undefined,
            title: String(obj.title ?? obj.name ?? 'Compact Smart Gadget'),
            brand: typeof obj.brand === 'string' ? obj.brand : undefined,
            bdtPrice,
            sku: typeof obj.sku === 'string' ? obj.sku : undefined,
            imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl : undefined,
            galleryUrls: Array.isArray(obj.galleryUrls)
              ? obj.galleryUrls.filter((x): x is string => typeof x === 'string')
              : undefined,
            description:
              typeof obj.description === 'string' ? obj.description : undefined,
            rawSpecText,
          },
          existingProducts,
          drafts,
          pricingConfig
        );
        drafts.push(draft);
      });
      if (drafts.length > 0) return drafts;
    } catch {
      // Fall through to plain text parsing
    }
  }

  // 2. Plain text single or multi-item paste (split by "---" or double blank lines with prices/URLs)
  let blocks: string[];
  if (/^\s*---+\s*$/m.test(trimmed)) {
    blocks = trimmed
      .split(/^\s*---+\s*$/m)
      .map((b) => b.trim())
      .filter(Boolean);
  } else {
    const paragraphs = trimmed
      .split(/\r?\n\s*\r?\n+/)
      .map((b) => b.trim())
      .filter(Boolean);
    const pricedCount = paragraphs.filter(
      (p) => extractBdtPriceFromText(p).bdtPrice > 0 || /https?:\/\//i.test(p)
    ).length;
    blocks = paragraphs.length > 1 && pricedCount >= 2 ? paragraphs : [trimmed];
  }

  const drafts: BdImportDraft[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(
        (l) =>
          l.length >= 3 &&
          !/^https?:\/\//i.test(l) &&
          !/^(?:price|bdt|tk|colors?|variants?|specs?|brand|sku)\s*[:：]/i.test(l)
      );
    const explicitTitle = block
      .match(/(?:title|name|product)\s*[:：]\s*([^\r\n]+)/i)?.[1]
      ?.trim();
    const rawTitle = explicitTitle || lines[0] || 'Compact Smart Gadget';
    const { sourceUrl } = extractBdSourceKey(block);
    const { bdtPrice } = extractBdtPriceFromText(block);
    const images = extractImageUrlsFromText(block);

    const draft = buildBdDraftFromMetadata(
      {
        ok: true,
        url: sourceUrl,
        title: rawTitle,
        bdtPrice,
        imageUrl: images[0],
        galleryUrls: images.slice(1),
        rawSpecText: block,
      },
      existingProducts,
      drafts,
      pricingConfig
    );
    drafts.push(draft);
  }

  return drafts;
}

/**
 * Helper to fetch live BD store product metadata through our zero-cost endpoint.
 */
export async function fetchBdProductUrl(
  url: string
): Promise<BdFetchedProductMetadata> {
  try {
    const response = await fetch('/api/fetch-bd-product', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url.trim() }),
    });
    const data = (await response.json()) as BdFetchedProductMetadata;
    return data;
  } catch {
    return {
      ok: false,
      url,
      error:
        'Could not reach /api/fetch-bd-product. Copy the product text from the store page and use Quick Batch Paste.',
    };
  }
}
