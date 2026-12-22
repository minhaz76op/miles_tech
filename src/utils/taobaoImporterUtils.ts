import type {
  Product,
  ProductSpecItem,
  ProductVariant,
  VariantType,
} from '../types/models';
import {
  buildSearchKeywords,
  generateProductSku,
  generateVariantSku,
} from './productEditorUtils';
import { sanitizeProductVariants } from './variantUtils';

export type AllowedAccessoryCategoryId =
  | 'audio'
  | 'smartglasses'
  | 'wearables'
  | 'powerbanks';

export interface AllowedCategoryMeta {
  id: AllowedAccessoryCategoryId;
  nameEn: string;
  nameBn: string;
  defaultImageUrl: string;
}

export const ALLOWED_ACCESSORY_CATEGORIES: Record<
  AllowedAccessoryCategoryId,
  AllowedCategoryMeta
> = {
  audio: {
    id: 'audio',
    nameEn: 'Wireless Earbuds',
    nameBn: 'ওয়্যারলেস ইয়ারবাড',
    defaultImageUrl: '/assets/earbuds_category.png',
  },
  smartglasses: {
    id: 'smartglasses',
    nameEn: 'Smart Glasses',
    nameBn: 'স্মার্ট গ্লাস',
    defaultImageUrl: '/assets/smartglasses_category.png',
  },
  wearables: {
    id: 'wearables',
    nameEn: 'Smartwatches',
    nameBn: 'স্মার্টওয়াচ',
    defaultImageUrl: '/assets/smartwatch_category.png',
  },
  powerbanks: {
    id: 'powerbanks',
    nameEn: 'Power Banks',
    nameBn: 'পাওয়ার ব্যাংক',
    defaultImageUrl: '/assets/powerbank_category.png',
  },
};

export interface TaobaoPricingConfig {
  exchangeRate: number; // BDT per 1 CNY
  shippingBdt: number; // China-to-BD landed shipping per compact unit
  bufferBdt: number; // Packaging / customs / payment buffer
  targetMarginPercent: number; // Target markup % on landed cost
  roundToNearest: number; // e.g. 10 BDT for crisp pricing
}

export const DEFAULT_TAOBAO_PRICING_CONFIG: TaobaoPricingConfig = {
  exchangeRate: 17.5,
  shippingBdt: 180,
  bufferBdt: 70,
  targetMarginPercent: 45,
  roundToNearest: 10,
};

export interface AdminPricingSummary {
  minPrice?: number;
  mainPrice: number;
  maxPrice: number;
  profitAmount?: number;
  profitPercent?: number;
  hasCostData: boolean;
}

export interface DuplicateMatchResult {
  isDuplicate: boolean;
  matchReason?: 'sourceKey' | 'sku' | 'title' | 'batch';
  matchedProductId?: string;
  matchedTitle?: string;
}

export interface TaobaoImportDraft {
  draftId: string;
  rawSnippet: string;
  title: string;
  titleBn: string;
  brand: string;
  sku: string;
  sourceKey?: string;
  sourceUrl?: string;
  categoryId: AllowedAccessoryCategoryId | null;
  categoryName: string;
  blockedReason?: string;
  cnyMin?: number;
  cnyMax?: number;
  minPrice: number; // Base landed cost (৳)
  mainPrice: number; // Primary selling price (৳)
  maxPrice: number; // Highest selling price (৳)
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

// ============================================================================
// 1. CUSTOMER VS. ADMIN PRICING & PROFIT ENGINE
// ============================================================================

/**
 * Customer-facing display price rule:
 * Always display ONLY the highest / final selling price (`maxPrice` / selling price in ৳)
 * to normal customers—never expose base cost (`minPrice`) or profit margins.
 */
export function getCustomerDisplayPrice(
  product: Pick<Product, 'basePrice' | 'mainPrice' | 'maxPrice' | 'variants'>
): number {
  const variantMax =
    product.variants && product.variants.length > 0
      ? Math.max(...product.variants.map((v) => Math.max(0, Number(v.price) || 0)))
      : 0;
  const highest = Math.max(
    Math.max(0, Number(product.maxPrice) || 0),
    Math.max(0, Number(product.mainPrice) || 0),
    Math.max(0, Number(product.basePrice) || 0),
    variantMax
  );
  return Math.round(highest);
}

/**
 * Admin-only pricing & profit breakdown (`milestechofficial@gmail.com`).
 */
export function computeAdminPricingSummary(input: {
  basePrice: number;
  minPrice?: number;
  mainPrice?: number;
  maxPrice?: number;
  variants?: { price: number }[];
}): AdminPricingSummary {
  const safeBase = Math.max(0, Math.round(Number(input.basePrice) || 0));
  const mainPrice = Math.max(
    0,
    Math.round(Number(input.mainPrice) || safeBase)
  );
  const variantMax =
    input.variants && input.variants.length > 0
      ? Math.max(...input.variants.map((v) => Math.max(0, Math.round(Number(v.price) || 0))))
      : 0;
  const maxPrice = Math.max(
    mainPrice,
    safeBase,
    Math.round(Number(input.maxPrice) || 0),
    variantMax
  );
  const rawMin =
    typeof input.minPrice === 'number' &&
    Number.isFinite(input.minPrice) &&
    input.minPrice > 0
      ? Math.round(input.minPrice)
      : undefined;

  if (rawMin === undefined) {
    return {
      minPrice: undefined,
      mainPrice,
      maxPrice,
      profitAmount: undefined,
      profitPercent: undefined,
      hasCostData: false,
    };
  }

  const profitAmount = Math.round(mainPrice - rawMin);
  const profitPercent =
    rawMin > 0 ? Math.round((profitAmount / rawMin) * 100) : 0;

  return {
    minPrice: rawMin,
    mainPrice,
    maxPrice,
    profitAmount,
    profitPercent,
    hasCostData: true,
  };
}

export function roundBdtPrice(amount: number, step = 10): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (step <= 1) return Math.round(amount);
  return Math.ceil(amount / step) * step;
}

export function calculateTaobaoBdtPricing(
  cnyMin: number,
  cnyMax: number | undefined,
  config: TaobaoPricingConfig = DEFAULT_TAOBAO_PRICING_CONFIG
): {
  minPrice: number;
  mainPrice: number;
  maxPrice: number;
  profitAmount: number;
  profitPercent: number;
} {
  const safeMinCny = Math.max(1, Number(cnyMin) || 0);
  const safeMaxCny = Math.max(safeMinCny, Number(cnyMax) || safeMinCny);
  const rate = Math.max(1, Number(config.exchangeRate) || 17.5);
  const shipping = Math.max(0, Number(config.shippingBdt) || 0);
  const buffer = Math.max(0, Number(config.bufferBdt) || 0);
  const marginPct = Math.max(0, Number(config.targetMarginPercent) || 0);
  const step = Math.max(1, Number(config.roundToNearest) || 10);

  const minPrice = Math.ceil(safeMinCny * rate + shipping + buffer);
  const topCost = Math.ceil(safeMaxCny * rate + shipping + buffer);

  const rawMain = minPrice * (1 + marginPct / 100);
  const rawMax = topCost * (1 + marginPct / 100);

  const mainPrice = Math.max(minPrice, roundBdtPrice(rawMain, step));
  const maxPrice = Math.max(mainPrice, roundBdtPrice(rawMax, step));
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

// ============================================================================
// 2. STRICT 4-CATEGORY ACCESSORY CLASSIFIER (ZERO SMARTPHONES / HEAVY TECH)
// ============================================================================

const BLOCKED_HEAVY_ELECTRONICS_PATTERNS: { pattern: RegExp; label: string }[] = [
  {
    pattern:
      /\b(smartphone|mobile phone|cell\s?phone|iphone\s?\d+|samsung galaxy s\d+|redmi note|poco [a-z]\d+|oneplus \d+|pixel \d+|vivo [a-z]\d+|oppo reno)\b|智能手机|安卓手机|苹果手机/i,
    label: 'Smartphones / Mobile Phones',
  },
  {
    pattern:
      /\b(laptop|macbook|notebook pc|ultrabook|gaming laptop|chromebook)\b|笔记本电脑|游戏本/i,
    label: 'Laptops / Notebooks',
  },
  {
    pattern: /\b(tablet pc|ipad|galaxy tab|android tablet)\b|平板电脑/i,
    label: 'Tablets',
  },
  {
    pattern:
      /\b(television|smart tv|oled tv|qled tv|desktop pc|pc monitor|gaming monitor|refrigerator|washing machine|air conditioner|microwave)\b|电视机|台式电脑|显示器|冰箱|洗衣机|空调/i,
    label: 'Heavy Electronics / Appliances',
  },
  {
    pattern: /\b(dslr camera|mirrorless camera|quadcopter drone|fpv drone)\b|单反相机|微单相机|无人机/i,
    label: 'Cameras / Drones',
  },
];

const CATEGORY_SIGNALS: Record<AllowedAccessoryCategoryId, RegExp[]> = {
  smartglasses: [
    /\bsmart\s*glass(?:es)?\b/i,
    /\baudio\s*glass(?:es)?\b/i,
    /\bbluetooth\s*glass(?:es)?\b/i,
    /\bopen[\s-]?ear\s*(?:audio\s*)?glass(?:es)?\b/i,
    /\bsmart\s*sunglass(?:es)?\b/i,
    /\btr90\b.*\b(lens|uv400|polariz|frame)\b/i,
    /智能眼镜|蓝牙眼镜|音频眼镜|智能墨镜/i,
  ],
  powerbanks: [
    /\bpower\s*bank\b/i,
    /\bportable\s*charger\b/i,
    /\bbattery\s*pack\b/i,
    /\bmagsafe\s*(battery|power|pack|charger)\b/i,
    /\b(5,?000|10,?000|20,?000|25,?000|27,?000|30,?000)\s*(?:mah|毫安)/i,
    /充电宝|移动电源|磁吸充电宝/i,
  ],
  wearables: [
    /\bsmart\s*watch(?:es)?\b/i,
    /\bfitness\s*(watch|tracker|band)\b/i,
    /\bamoled\b.*\b(watch|strap|5atm|calling)\b/i,
    /\bwatch\s*(ultra|pro|gt|s\d+|se)\b/i,
    /智能手表|运动手表|蓝牙通话手表/i,
  ],
  audio: [
    /\b(wireless\s*)?earbuds?\b/i,
    /\btws\b/i,
    /\bearphones?\b/i,
    /\bin[\s-]?ear\b/i,
    /\bairpods?\b/i,
    /\bhybrid\s*anc\b/i,
    /\bneckband\b/i,
    /蓝牙耳机|无线耳机|降噪耳机|入耳式耳机/i,
  ],
};

/**
 * Strips compatibility phrases like "for iPhone 15 / Samsung / MacBook" so a
 * Power Bank or Earbuds listing mentioning phone compatibility is NOT falsely blocked.
 */
function stripCompatibilityPhrases(text: string): string {
  return text
    .replace(
      /\b(for|compatible with|fits|supports|works with)\s+[^,\n.;|]+/gi,
      ' '
    )
    .replace(/适用于[^，。\n|]+/g, ' ');
}

export function classifyAccessoryCategory(text: string): {
  categoryId: AllowedAccessoryCategoryId | null;
  blockedReason?: string;
} {
  const cleanedForBlock = stripCompatibilityPhrases(text);

  // Score each of the 4 allowed accessory categories first
  const scores: Record<AllowedAccessoryCategoryId, number> = {
    audio: 0,
    smartglasses: 0,
    wearables: 0,
    powerbanks: 0,
  };

  (Object.keys(CATEGORY_SIGNALS) as AllowedAccessoryCategoryId[]).forEach(
    (catId) => {
      for (const regex of CATEGORY_SIGNALS[catId]) {
        if (regex.test(text)) {
          scores[catId] += 1;
        }
      }
    }
  );

  // Determine strongest accessory match (smartglasses wins ties over audio when "glasses" present)
  const ordered: AllowedAccessoryCategoryId[] = [
    'smartglasses',
    'powerbanks',
    'wearables',
    'audio',
  ];
  let bestCat: AllowedAccessoryCategoryId | null = null;
  let bestScore = 0;
  for (const catId of ordered) {
    if (scores[catId] > bestScore) {
      bestScore = scores[catId];
      bestCat = catId;
    }
  }

  // Check blocked heavy electronics against non-compatibility text
  for (const rule of BLOCKED_HEAVY_ELECTRONICS_PATTERNS) {
    if (rule.pattern.test(cleanedForBlock)) {
      // Only allow if strong explicit accessory keywords clearly identify a compact accessory
      if (bestScore === 0) {
        return {
          categoryId: null,
          blockedReason: `Blocked: ${rule.label} are outside Miles TECH's 4 compact accessory categories.`,
        };
      }
      // If title/first line itself starts with a blocked smartphone/laptop term without accessory word
      const firstLine = cleanedForBlock.split(/\r?\n/)[0] ?? '';
      if (
        rule.pattern.test(firstLine) &&
        !CATEGORY_SIGNALS[bestCat!].some((rx) => rx.test(firstLine))
      ) {
        return {
          categoryId: null,
          blockedReason: `Blocked: ${rule.label} are not allowed (compact accessories only).`,
        };
      }
    }
  }

  if (!bestCat) {
    return {
      categoryId: null,
      blockedReason:
        'Unrecognized category: Only Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks can be imported.',
    };
  }

  return { categoryId: bestCat };
}

// ============================================================================
// 3. ANTI-DUPLICATE PROTECTION (NO DOUBLE PRODUCTS)
// ============================================================================

export function extractTaobaoSourceKey(text: string): {
  sourceKey?: string;
  sourceUrl?: string;
} {
  const urlMatch = text.match(
    /https?:\/\/[^\s"'<>]*(?:taobao\.com|tmall\.com|1688\.com|tb\.cn)[^\s"'<>]*/i
  );
  const sourceUrl = urlMatch?.[0];

  const taobaoId =
    text.match(/(?:[?&]id=|item\/|offer\/)(\d{8,16})/i)?.[1] ??
    text.match(/(?:taobao|tmall|1688)[:#\s-]+(\d{8,16})/i)?.[1];

  if (taobaoId) {
    const prefix = /1688\.com/i.test(sourceUrl ?? text) ? '1688' : 'taobao';
    return { sourceKey: `${prefix}:${taobaoId}`, sourceUrl };
  }

  // Real Taobao mobile app share short-links (e.g. https://m.tb.cn/h.gXYZ123?tk=...)
  const shortTbMatch = (sourceUrl ?? text).match(
    /tb\.cn\/([A-Za-z0-9._-]{4,24})/i
  );
  if (shortTbMatch?.[1]) {
    return {
      sourceKey: `taobao:tb:${shortTbMatch[1].toLowerCase()}`,
      sourceUrl,
    };
  }

  if (sourceUrl) {
    const cleanUrl = sourceUrl
      .replace(/^https?:\/\//i, '')
      .replace(/[?#].*$/, '')
      .toLowerCase();
    return { sourceKey: `url:${cleanUrl}`, sourceUrl };
  }
  return {};
}

export function normalizeDuplicateTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[\u2013\u2014\-_/|•·,.:;()[\]{}]+/g, ' ')
    .replace(/\b(new|original|official|genuine|2024|2025|2026|hot|sale)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractModelTokens(title: string): string[] {
  const matches = title.match(/\b[a-z]{1,4}\d{2,5}[a-z]?\b/gi) ?? [];
  return Array.from(
    new Set(
      matches
        .map((m) => m.toUpperCase())
        .filter((m) => !/^(5G|4G|3D|20W|30W|65W|100W|5ATM|IP68|IP67|IPX4|IPX5|IPX7|UV400|TR90|BT53|BT54)$/.test(m))
    )
  );
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.split(' ').filter((w) => w.length >= 2));
  const setB = new Set(b.split(' ').filter((w) => w.length >= 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  setA.forEach((token) => {
    if (setB.has(token)) intersection += 1;
  });
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function findDuplicateProduct(
  candidate: {
    title: string;
    sku?: string;
    sourceKey?: string;
    categoryId?: string | null;
    ignoreProductId?: string;
  },
  existingProducts: Product[]
): DuplicateMatchResult {
  const normSource = candidate.sourceKey?.trim().toLowerCase();
  const normSku = candidate.sku?.trim().toUpperCase();
  const normTitle = normalizeDuplicateTitle(candidate.title);
  const candidateModels = extractModelTokens(candidate.title);

  for (const existing of existingProducts) {
    if (candidate.ignoreProductId && existing.id === candidate.ignoreProductId) {
      continue;
    }

    // 1. Exact Source Key match (Taobao / 1688 ID)
    if (
      normSource &&
      existing.sourceKey &&
      existing.sourceKey.trim().toLowerCase() === normSource
    ) {
      return {
        isDuplicate: true,
        matchReason: 'sourceKey',
        matchedProductId: existing.id,
        matchedTitle: existing.title,
      };
    }

    // 2. Exact SKU match
    if (
      normSku &&
      normSku.length >= 5 &&
      existing.sku &&
      existing.sku.trim().toUpperCase() === normSku
    ) {
      return {
        isDuplicate: true,
        matchReason: 'sku',
        matchedProductId: existing.id,
        matchedTitle: existing.title,
      };
    }

    // 3. Normalized Title match or high token overlap in same category
    const existingNormTitle = normalizeDuplicateTitle(existing.title);
    if (normTitle && existingNormTitle) {
      if (normTitle === existingNormTitle) {
        return {
          isDuplicate: true,
          matchReason: 'title',
          matchedProductId: existing.id,
          matchedTitle: existing.title,
        };
      }

      const sameCategory =
        !candidate.categoryId ||
        existing.categoryId.toLowerCase() === candidate.categoryId.toLowerCase();
      if (sameCategory) {
        const sim = jaccardSimilarity(normTitle, existingNormTitle);
        if (sim >= 0.8) {
          return {
            isDuplicate: true,
            matchReason: 'title',
            matchedProductId: existing.id,
            matchedTitle: existing.title,
          };
        }

        // Model code overlap (e.g. "PB506" or "R50I" + same brand/category)
        if (candidateModels.length > 0) {
          const existingModels = extractModelTokens(existing.title);
          const sharedModel = candidateModels.find((m) =>
            existingModels.includes(m)
          );
          if (sharedModel && sim >= 0.45) {
            return {
              isDuplicate: true,
              matchReason: 'sku',
              matchedProductId: existing.id,
              matchedTitle: existing.title,
            };
          }
        }
      }
    }
  }

  return { isDuplicate: false };
}

// ============================================================================
// 4. ZERO-COST STRUCTURED SPEC, VARIANT & TAOBAO LISTING PARSER
// ============================================================================

const KNOWN_BRANDS = [
  'Miles TECH',
  'UGREEN',
  'Anker',
  'Baseus',
  'Soundcore',
  'SoundPEATS',
  'QCY',
  'Haylou',
  'Edifier',
  'Moondrop',
  'Xiaomi',
  'Redmi',
  'OnePlus',
  'Nothing',
  'CMF',
  'Amazfit',
  'Kieslect',
  'Mibro',
  'Colmi',
  'Oraimo',
  'Remax',
  'Joyroom',
  'Huawei',
  'RayNeo',
  'XREAL',
  'Bose',
  'JBL',
  'Sony',
  'Lenovo',
  'Cuktech',
  'Sharge',
  'Momax',
];

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#141419',
  obsidian: '#141419',
  midnight: '#18181F',
  white: '#F8FAFC',
  pearl: '#F1F5F9',
  silver: '#CBD5E1',
  titanium: '#71717A',
  gray: '#52525B',
  grey: '#52525B',
  red: '#DC2626',
  crimson: '#DC2626',
  blue: '#2563EB',
  navy: '#1E3A8A',
  green: '#15803D',
  olive: '#3F6212',
  gold: '#CA8A04',
  champagne: '#D4AF37',
  pink: '#EC4899',
  purple: '#7C3AED',
  orange: '#EA580C',
  黑: '#141419',
  白: '#F8FAFC',
  银: '#CBD5E1',
  灰: '#71717A',
  红: '#DC2626',
  蓝: '#2563EB',
  绿: '#15803D',
  金: '#CA8A04',
};

function inferColorHex(name: string, index: number): string {
  const lower = name.toLowerCase();
  for (const [token, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (lower.includes(token)) return hex;
  }
  return index === 0 ? '#141419' : '#DC2626';
}

export function extractStructuredSpecsFromText(
  text: string,
  categoryId: AllowedAccessoryCategoryId | null
): ProductSpecItem[] {
  const specs: ProductSpecItem[] = [];
  const seen = new Set<string>();

  const pushSpec = (key: string, value: string, isHighlight = false) => {
    const cleanVal = value.trim();
    if (!cleanVal) return;
    const norm = key.toLowerCase();
    if (seen.has(norm)) return;
    seen.add(norm);
    specs.push({ key, value: cleanVal, ...(isHighlight ? { isHighlight: true } : {}) });
  };

  // 1. Battery Capacity (mAh / Chinese 毫安)
  const mahMatch = text.match(/(\d{1,3}(?:,\d{3})+|\d{3,5})\s*(?:mAh|毫安时?)/i);
  if (mahMatch) {
    const formatted = Number(mahMatch[1].replace(/,/g, '')).toLocaleString('en-US');
    pushSpec(
      categoryId === 'powerbanks' ? 'Battery Capacity' : 'Battery',
      `${formatted}mAh`,
      categoryId === 'powerbanks'
    );
  }

  // 2. Fast Charging Output / Wattage (W / PD / GaN / Chinese 快充)
  const wattMatch = text.match(
    /(\d{2,3}(?:\.\d)?)\s*W(?:\s*(PD|GaN|QC|Super\s*Fast|Fast\s*Charging|快充|超级快充))?/i
  );
  if (wattMatch) {
    const hasPd = /\bPD\b/i.test(text);
    const hasGan = /\bGaN\b|氮化镓/i.test(text);
    const rawSuffix = wattMatch[2] ?? '';
    const suffix =
      rawSuffix && !/快充/.test(rawSuffix)
        ? ` ${rawSuffix.toUpperCase()}`
        : hasPd && hasGan
          ? ' PD / GaN'
          : hasPd
            ? ' PD Fast Charge'
            : hasGan
              ? ' GaN'
              : ' Fast Charging';
    pushSpec(
      'Fast Charging Output',
      `${wattMatch[1]}W${suffix}`,
      categoryId === 'powerbanks'
    );
  }

  // 3. Noise Cancellation (ANC dB / ENC)
  const ancDbMatch = text.match(/(\d{2})\s*dB(?:\s*(?:Hybrid\s*)?(ANC|Active Noise Cancellation))?/i);
  if (ancDbMatch) {
    const isHybrid = /hybrid/i.test(text) || /混合降噪/.test(text);
    pushSpec(
      'Noise Cancellation',
      `${ancDbMatch[1]}dB ${isHybrid ? 'Hybrid ' : ''}ANC`,
      categoryId === 'audio'
    );
  } else if (/\bhybrid\s*anc\b/i.test(text) || /混合降噪/.test(text)) {
    pushSpec('Noise Cancellation', 'Hybrid ANC', categoryId === 'audio');
  } else if (/\banc\b|active noise cancellation|主动降噪/i.test(text)) {
    pushSpec('Noise Cancellation', 'Active Noise Cancellation (ANC)', categoryId === 'audio');
  } else if (/\b(quad|4|6)[\s-]?mic\s*enc\b/i.test(text)) {
    pushSpec('Noise Cancellation', 'Quad-Mic ENC', categoryId === 'audio');
  } else if (/\benc\b|通话降噪/i.test(text)) {
    pushSpec('Noise Cancellation', 'Dual-Mic ENC', false);
  }

  // 4. Driver Size (mm)
  const driverMatch = text.match(/(\d{1,2}(?:\.\d)?)\s*mm\s*(?:dynamic|titanium|graphene|bio|speaker|driver|动圈)?/i);
  if (driverMatch && Number(driverMatch[1]) >= 6 && Number(driverMatch[1]) <= 50) {
    const extra = /titanium/i.test(text)
      ? ' Titanium Driver'
      : /graphene/i.test(text)
        ? ' Graphene Driver'
        : ' Dynamic Driver';
    pushSpec('Driver Size', `${driverMatch[1]}mm${extra}`, categoryId === 'audio');
  }

  // 5. Display (AMOLED / IPS / LED)
  const displaySizeMatch = text.match(/(\d\.\d{1,2})\s*(?:"|inch|英寸)\s*(AMOLED|OLED|IPS|TFT|HD)/i);
  if (displaySizeMatch) {
    const aod = /always[\s-]?on|\baod\b|息屏显示/i.test(text) ? ' AOD' : '';
    pushSpec(
      'Display',
      `${displaySizeMatch[1]}" ${displaySizeMatch[2].toUpperCase()}${aod}`,
      categoryId === 'wearables'
    );
  } else if (/\bamoled\b/i.test(text)) {
    const aod = /always[\s-]?on|\baod\b|息屏显示/i.test(text);
    pushSpec(
      'Display',
      aod ? 'AMOLED Always-On Display' : 'AMOLED HD Display',
      categoryId === 'wearables'
    );
  } else if (/\bips\b/i.test(text) && categoryId === 'wearables') {
    pushSpec('Display', 'IPS HD Display', true);
  } else if (/\b(led|digital)\s*display\b|数显/i.test(text) && categoryId === 'powerbanks') {
    pushSpec('Display', 'Digital LED Battery Display', false);
  }

  // 6. Water Resistance (IP / 5ATM)
  const ipMatch = text.match(/\b(IPX[4-8]|IP6[5-9]|5\s*ATM|3\s*ATM)\b/i);
  if (ipMatch) {
    const normalized = ipMatch[1].replace(/\s+/g, '').toUpperCase();
    const label =
      normalized === 'IP68' && /5\s*atm/i.test(text)
        ? 'IP68 (5ATM)'
        : normalized === 'IPX5'
          ? 'IPX5 (Sweat & Rain Proof)'
          : normalized === 'IPX4'
            ? 'IPX4 (Splash Resistant)'
            : normalized;
    pushSpec('Water Resistance', label, categoryId === 'wearables');
  }

  // 7. Connectivity (Bluetooth / USB-C)
  const btMatch = text.match(/(?:bluetooth|bt|蓝牙)\s*(5\.[0-4])/i);
  if (btMatch) {
    pushSpec(
      'Connectivity',
      `Bluetooth ${btMatch[1]}`,
      categoryId === 'audio' || categoryId === 'smartglasses'
    );
  }
  if (/\bdual\s*usb[\s-]?c\b|双\s*type[\s-]?c/i.test(text)) {
    pushSpec('Output Ports', 'Dual USB-C + USB-A', categoryId === 'powerbanks');
  } else if (/\bbuilt[\s-]?in\s*cable\b|自带线/i.test(text)) {
    pushSpec('Output Ports', 'Built-in USB-C Cable + USB-A', categoryId === 'powerbanks');
  } else if (/\busb[\s-]?c\b|\btype[\s-]?c\b/i.test(text)) {
    pushSpec('Charging Port', 'USB Type-C', false);
  }

  // 8. Playback / Battery Life
  const hoursMatch = text.match(/(\d{1,3})\s*(?:h|hr|hrs|hours|小时)\s*(?:playback|battery|total|with case|续航)?/i);
  if (hoursMatch && Number(hoursMatch[1]) >= 4 && Number(hoursMatch[1]) <= 120) {
    pushSpec(
      categoryId === 'audio' ? 'Total Playback' : 'Battery Backup',
      `${hoursMatch[1]} Hours`,
      categoryId === 'audio' || categoryId === 'smartglasses'
    );
  } else {
    const daysMatch = text.match(/(\d{1,2})\s*(?:days?|天)\s*(?:battery|standby|续航)?/i);
    if (daysMatch && Number(daysMatch[1]) >= 2 && Number(daysMatch[1]) <= 45) {
      pushSpec('Battery Life', `${daysMatch[1]} Days`, categoryId === 'wearables');
    }
  }

  // 9. Lens Type (Smart Glasses)
  if (categoryId === 'smartglasses') {
    const lensTokens: string[] = [];
    if (/polariz|偏光/i.test(text)) lensTokens.push('Polarized');
    if (/uv400|防紫外线/i.test(text)) lensTokens.push('UV400');
    if (/blue[\s-]?light|防蓝光/i.test(text)) lensTokens.push('Blue-Light Filter');
    if (/photochromic|变色/i.test(text)) lensTokens.push('Photochromic');
    if (lensTokens.length > 0) {
      pushSpec('Lens Type', lensTokens.join(' + '), true);
    }
    if (/open[\s-]?ear|directional audio|开放式音频/i.test(text)) {
      pushSpec('Audio Architecture', 'Open-Ear Directional Audio', true);
    }
  }

  // 10. Smartwatch Calling / GPS
  if (categoryId === 'wearables') {
    if (/bluetooth\s*call|bt\s*call|蓝牙通话/i.test(text)) {
      pushSpec('Bluetooth Calling', 'Supported (Built-in Mic & Speaker)', true);
    }
    if (/\bgps\b/i.test(text)) {
      pushSpec('GPS', 'Built-in Multi-Satellite GPS', false);
    }
  }

  // 11. MagSafe / Wireless Charging
  if (/magsafe|qi2|wireless\s*charg|磁吸无线/i.test(text)) {
    pushSpec(
      'Wireless Charging',
      /magsafe|磁吸/i.test(text) ? 'MagSafe 15W Magnetic Wireless' : 'Wireless Qi',
      false
    );
  }

  // 12. Low Latency / Gaming Mode
  const latencyMatch = text.match(/(\d{2,3})\s*ms/i);
  if (latencyMatch && Number(latencyMatch[1]) <= 120) {
    pushSpec('Low Latency', `${latencyMatch[1]}ms Gaming Mode`, false);
  } else if (/low[\s-]?latency|gaming\s*mode|低延迟/i.test(text)) {
    pushSpec('Low Latency', 'Low-Latency Gaming Mode', false);
  }

  // 13. Build / Frame Material
  const materialTokens: string[] = [];
  if (/\btr90\b/i.test(text)) materialTokens.push('TR90 Ultralight');
  if (/\btitanium\b|钛合金|钛金属/i.test(text)) materialTokens.push('Titanium Alloy');
  if (/\baluminum\b|\baluminium\b|铝合金/i.test(text)) materialTokens.push('Aluminum Alloy');
  if (/\bacetate\b|板材/i.test(text)) materialTokens.push('Acetate');
  if (/\bpolycarbonate\b|\bfireproof\s*pc\b|\babs\b/i.test(text)) materialTokens.push('Fireproof PC + ABS');
  if (/\bsilicone\b|硅胶/i.test(text)) materialTokens.push('Skin-Friendly Silicone');
  if (materialTokens.length > 0) {
    pushSpec(
      categoryId === 'smartglasses' ? 'Frame Material' : 'Build Material',
      materialTokens.slice(0, 2).join(' + '),
      categoryId === 'smartglasses'
    );
  }

  return specs;
}

export function extractVariantsFromText(
  text: string,
  productSku: string,
  mainPrice: number,
  maxPrice: number
): ProductVariant[] {
  const variantLine = text.match(
    /(?:colors?|colours?|variants?|editions?|options?|颜色|款式|版本)\s*[:：]\s*([^\r\n]+)/i
  )?.[1];

  const seenRawNames = new Set<string>();
  const rawNames = variantLine
    ? variantLine
        .split(/[,/|、，]+/)
        .map((s) => s.trim())
        .filter((s) => {
          if (s.length < 2 || s.length > 36) return false;
          if (/^(?:n\/a|na|none|null|undefined|unavailable|discontinued|sold\s*out)$/i.test(s)) {
            return false;
          }
          const norm = s.toLowerCase();
          if (seenRawNames.has(norm)) return false;
          seenRawNames.add(norm);
          return true;
        })
        .slice(0, 6)
    : [];

  const names = rawNames.length > 0 ? rawNames : ['Obsidian Black'];

  return names.map((name, idx) => {
    const isCapacity = /\b\d+(?:,\d+)?\s*(mah|gb|w)\b/i.test(name);
    const variantType: VariantType = isCapacity ? 'Edition' : 'Color';
    // If multiple variants exist and maxPrice > mainPrice, step prices smoothly up to maxPrice
    const ratio = names.length > 1 ? idx / (names.length - 1) : 1;
    const price =
      names.length > 1 && maxPrice > mainPrice
        ? roundBdtPrice(mainPrice + (maxPrice - mainPrice) * ratio, 10)
        : maxPrice;

    return {
      variantId: `v_${Date.now()}_${idx}`,
      name,
      variantType,
      colorHex: variantType === 'Color' ? inferColorHex(name, idx) : undefined,
      price,
      stockQuantity: 10,
      sku: generateVariantSku(productSku, name, idx),
    };
  });
}

function extractCnyPriceRange(text: string): { cnyMin?: number; cnyMax?: number } {
  // Match ranges like "¥89-128", "CNY 120 - 165", "RMB 79~99", "89-129元"
  const rangeMatch = text.match(
    /(?:[¥￥]|cny|rmb)\s*(\d+(?:\.\d{1,2})?)\s*[-~–—to]+\s*(?:[¥￥]|cny|rmb)?\s*(\d+(?:\.\d{1,2})?)/i
  ) ?? text.match(/(\d+(?:\.\d{1,2})?)\s*[-~–—]\s*(\d+(?:\.\d{1,2})?)\s*(?:元|rmb|cny)/i);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a > 0 && b > 0) {
      return { cnyMin: Math.min(a, b), cnyMax: Math.max(a, b) };
    }
  }

  // Single price like "¥129", "RMB 88", "CNY 150", "Price: 95 CNY", "129元"
  const singleMatch =
    text.match(/(?:[¥￥]|cny|rmb)\s*(\d+(?:\.\d{1,2})?)/i) ??
    text.match(/(\d+(?:\.\d{1,2})?)\s*(?:元|cny|rmb)/i);
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (val > 0) return { cnyMin: val, cnyMax: val };
  }

  return {};
}

function detectBrand(text: string): string {
  const explicit = text.match(/(?:brand|品牌)\s*[:：]\s*([A-Za-z0-9\s-]{2,24})/i)?.[1]?.trim();
  if (explicit) return explicit;
  for (const b of KNOWN_BRANDS) {
    if (new RegExp(`\\b${b.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) {
      return b;
    }
  }
  return 'Miles TECH';
}

function extractImageUrls(text: string): string[] {
  const matches =
    text.match(
      /https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|webp|avif)(?:\?[^\s"'<>]*)?/gi
    ) ?? [];
  return Array.from(new Set(matches));
}

function extractCleanTitle(block: string): string {
  const explicit = block.match(/(?:title|name|product|标题)\s*[:：]\s*([^\r\n]+)/i)?.[1]?.trim();
  if (explicit && explicit.length >= 3) return explicit.slice(0, 180);

  // Real Taobao mobile share text wraps the product title inside 「...」
  const taobaoBracketTitle = block.match(/「([^」]{3,180})」/)?.[1]?.trim();
  if (taobaoBracketTitle) {
    return taobaoBracketTitle
      .replace(/(?:[¥￥]|cny|rmb)\s*\d+(?:\.\d{1,2})?(?:\s*[-~–—]\s*\d+(?:\.\d{1,2})?)?/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
  }

  const lines = block
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/【(?:淘宝|天猫|1688|拼多多)】/g, '')
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/复制打开淘宝|打开手机淘宝|淘口令/g, '')
        .trim()
    )
    .filter(
      (l) =>
        l.length >= 3 &&
        !/^(?:price|cny|rmb|colors?|variants?|specs?|brand|sku)\s*[:：]/i.test(l)
    );

  const raw = lines[0] ?? 'Compact Smart Gadget';
  return raw
    .replace(/(?:[¥￥]|cny|rmb)\s*\d+(?:\.\d{1,2})?(?:\s*[-~–—]\s*\d+(?:\.\d{1,2})?)?/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

/**
 * Parses single or multi-item pasted Taobao / 1688 listing text (or JSON array)
 * into clean, editable `TaobaoImportDraft` rows with strict 4-category gating,
 * CNY->BDT pricing/profit math, structured specs, and anti-duplicate detection.
 */
export function parseTaobaoListingsToDrafts(
  rawInput: string,
  existingProducts: Product[],
  pricingConfig: TaobaoPricingConfig = DEFAULT_TAOBAO_PRICING_CONFIG
): TaobaoImportDraft[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  let blocks: string[] = [];

  // Support optional JSON array paste for power users
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      blocks = arr
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) =>
          Object.entries(item)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
            .join('\n')
        );
    } catch {
      blocks = [];
    }
  }

  if (blocks.length === 0) {
    // Split multi-item batches by "---" divider OR double blank lines when multiple blocks look like distinct items
    if (/^\s*---+\s*$/m.test(trimmed)) {
      blocks = trimmed
        .split(/^\s*---+\s*$/m)
        .map((b) => b.trim())
        .filter(Boolean);
    } else {
      const doubleNewlineChunks = trimmed
        .split(/\r?\n\s*\r?\n+/)
        .map((b) => b.trim())
        .filter(Boolean);
      // Treat chunks as separate products if >= 2 chunks contain a price or URL
      const chunksWithPriceOrUrl = doubleNewlineChunks.filter(
        (c) =>
          /(?:[¥￥]|cny|rmb|\d+\s*元|https?:\/\/)/i.test(c)
      );
      blocks =
        doubleNewlineChunks.length > 1 && chunksWithPriceOrUrl.length >= 2
          ? doubleNewlineChunks
          : [trimmed];
    }
  }

  const drafts: TaobaoImportDraft[] = [];

  blocks.forEach((block, idx) => {
    const title = extractCleanTitle(block);
    const brand = detectBrand(block);
    const { sourceKey, sourceUrl } = extractTaobaoSourceKey(block);
    const classification = classifyAccessoryCategory(block);
    const catMeta = classification.categoryId
      ? ALLOWED_ACCESSORY_CATEGORIES[classification.categoryId]
      : null;

    const { cnyMin, cnyMax } = extractCnyPriceRange(block);
    const effectiveCnyMin = cnyMin ?? 85;
    const effectiveCnyMax = cnyMax ?? effectiveCnyMin;
    const pricing = calculateTaobaoBdtPricing(
      effectiveCnyMin,
      effectiveCnyMax,
      pricingConfig
    );

    const sku = generateProductSku(
      brand,
      classification.categoryId ?? 'audio',
      title
    );

    const specs = extractStructuredSpecsFromText(block, classification.categoryId);
    const urls = extractImageUrls(block);
    const imageUrl = urls[0] ?? catMeta?.defaultImageUrl ?? '';
    const rawGalleryUrls = urls.slice(1);
    const rawVariants = extractVariantsFromText(
      block,
      sku,
      pricing.mainPrice,
      pricing.maxPrice
    );
    const variants = sanitizeProductVariants(
      title,
      rawVariants,
      urls[0],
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

    // Check against live Firestore products first
    let duplicate = findDuplicateProduct(
      {
        title,
        sku,
        sourceKey,
        categoryId: classification.categoryId,
      },
      existingProducts
    );

    // Also check against earlier drafts inside the SAME import batch!
    if (!duplicate.isDuplicate) {
      const batchDuplicate = drafts.find((prev) => {
        if (sourceKey && prev.sourceKey && prev.sourceKey === sourceKey) {
          return true;
        }
        return (
          normalizeDuplicateTitle(prev.title) === normalizeDuplicateTitle(title)
        );
      });
      if (batchDuplicate) {
        duplicate = {
          isDuplicate: true,
          matchReason: 'batch',
          matchedTitle: batchDuplicate.title,
        };
      }
    }

    const action: TaobaoImportDraft['action'] = classification.blockedReason
      ? 'skip'
      : duplicate.isDuplicate
        ? 'skip'
        : 'import';

    drafts.push({
      draftId: `tb_${Date.now()}_${idx}`,
      rawSnippet: block,
      title,
      titleBn: '',
      brand,
      sku,
      sourceKey,
      sourceUrl,
      categoryId: classification.categoryId,
      categoryName: catMeta?.nameEn ?? 'Blocked / Unsupported',
      blockedReason: classification.blockedReason,
      cnyMin: cnyMin,
      cnyMax: cnyMax,
      minPrice: pricing.minPrice,
      mainPrice: pricing.mainPrice,
      maxPrice: pricing.maxPrice,
      profitAmount: pricing.profitAmount,
      profitPercent: pricing.profitPercent,
      imageUrl,
      galleryUrls,
      description:
        specs.length > 0
          ? `${brand} ${title} — ${specs
              .slice(0, 4)
              .map((s) => `${s.key}: ${s.value}`)
              .join(' • ')}.`
          : `${brand} ${title}.`,
      warranty: '6 Months Official Warranty',
      estimatedDeliveryDays: '2-3 Days',
      specs,
      variants,
      searchKeywords,
      duplicate,
      action,
    });
  });

  return drafts;
}
