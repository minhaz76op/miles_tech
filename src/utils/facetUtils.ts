import type { AvailabilityFilterKey, Product } from '../types/models';
import { isCategoryEquivalent, isProductInStock } from './checkoutMath';

export interface FacetOption {
  value: string;
  label: string;
  labelBn?: string;
  count: number;
}

export interface SpecFacetGroup {
  id: string;
  label: string;
  labelBn: string;
  options: FacetOption[];
}

export interface LiveCatalogFacets {
  priceBounds: { min: number; max: number };
  availability: (FacetOption & { value: AvailabilityFilterKey })[];
  brands: FacetOption[];
  specGroups: SpecFacetGroup[];
}

interface PatternRule {
  value: string;
  label: string;
  labelBn?: string;
  regex: RegExp;
}

interface CuratedFacetDefinition {
  id: string;
  label: string;
  labelBn: string;
  /** Optional category scope; omitted means applicable across all 4 categories */
  categories?: string[];
  patterns: PatternRule[];
}

/**
 * Deep Category-Specific Technical Facets strictly tailored to Miles TECH's 4 compact gadget categories:
 * 1) Wireless Earbuds (`audio`)
 * 2) Smart Glasses (`smartglasses`)
 * 3) Smartwatches (`wearables`)
 * 4) Power Banks (`powerbanks` / legacy `accessories`)
 *
 * Options are ONLY surfaced when >= 1 live Cloud Firestore product matches them (ZERO fake counts).
 */
const CURATED_SPEC_FACETS: CuratedFacetDefinition[] = [
  // ---------- WIRELESS EARBUDS ----------
  {
    id: 'noise_cancellation',
    label: 'Noise Cancellation',
    labelBn: 'নয়েজ ক্যান্সেলেশন',
    categories: ['audio'],
    patterns: [
      {
        value: 'ANC 45dB+',
        label: 'ANC 45dB+',
        regex: /\b(4[5-9]|[5-9]\d)\s*db\s*(hybrid\s*)?(anc|active\s*noise)/i,
      },
      {
        value: 'ANC 35dB+',
        label: 'ANC 35dB – 44dB',
        regex: /\b(3[5-9]|4[0-4])\s*db\s*(hybrid\s*)?(anc|active\s*noise)/i,
      },
      {
        value: 'Hybrid ANC',
        label: 'Hybrid ANC',
        regex: /\bhybrid\s*anc\b|\b\d+\s*db\s*(hybrid\s*)?anc\b/i,
      },
      {
        value: 'Active Noise Cancellation (ANC)',
        label: 'Active Noise Cancellation (ANC)',
        regex: /\bactive\s*noise\s*cancel|\banc\b/i,
      },
      {
        value: 'Quad-Mic ENC',
        label: 'Quad-Mic ENC',
        regex: /\b(quad|4)[\s-]*mic\s*enc\b/i,
      },
      {
        value: 'ENC',
        label: 'ENC (Call Noise Reduction)',
        regex: /\benc\b|\benvironmental\s*noise/i,
      },
    ],
  },
  {
    id: 'driver_size',
    label: 'Driver Size',
    labelBn: 'ড্রাইভার সাইজ',
    categories: ['audio'],
    patterns: [
      { value: '13mm+', label: '13mm+ Dynamic', regex: /\b(1[3-9]|2\d)(\.\d+)?\s*mm\b/i },
      { value: '12mm', label: '12mm Dynamic', regex: /\b12(\.\d+)?\s*mm\b/i },
      { value: '10mm', label: '10mm – 11mm', regex: /\b1[01](\.\d+)?\s*mm\b/i },
    ],
  },
  {
    id: 'total_playback',
    label: 'Total Playback',
    labelBn: 'মোট প্লেব্যাক',
    categories: ['audio'],
    patterns: [
      { value: '40H+', label: '40H+ Playback', regex: /\b([4-9]\d|\d{3})\s*(h|hr|hrs|hours)\b/i },
      { value: '36H', label: '36H – 39H', regex: /\b3[6-9]\s*(h|hr|hrs|hours)\b/i },
      { value: '24H', label: '24H – 35H', regex: /\b(2[4-9]|3[0-5])\s*(h|hr|hrs|hours)\b/i },
    ],
  },
  {
    id: 'audio_codecs',
    label: 'Audio Codecs & Gaming',
    labelBn: 'অডিও কোডেক ও গেমিং',
    categories: ['audio'],
    patterns: [
      {
        value: 'Low Latency / Gaming Mode',
        label: 'Low Latency / Gaming Mode',
        labelBn: 'লো ল্যাটেন্সি / গেমিং মোড',
        regex: /\blow[\s-]*latency\b|\bgaming\s*mode\b|\b\d{2}\s*ms\b/i,
      },
      { value: 'LDAC', label: 'LDAC', regex: /\bldac\b/i },
      { value: 'aptX', label: 'aptX / aptX HD', regex: /\baptx\b/i },
      { value: 'AAC', label: 'AAC', regex: /\baac\b/i },
      { value: 'SBC', label: 'SBC', regex: /\bsbc\b/i },
      { value: 'Hi-Res Audio', label: 'Hi-Res Audio', regex: /\bhi[\s-]*res\b/i },
      {
        value: 'Spatial Audio',
        label: 'Spatial / 3D Audio',
        regex: /\bspatial\s*audio\b|\b360\s*audio\b/i,
      },
    ],
  },

  // ---------- SMART GLASSES ----------
  {
    id: 'glasses_optics',
    label: 'Lens Type',
    labelBn: 'লেন্সের ধরণ',
    categories: ['smartglasses'],
    patterns: [
      { value: 'Polarized', label: 'Polarized', labelBn: 'পোলারাইজড', regex: /\bpolarized\b/i },
      { value: 'UV400', label: 'UV400 Protection', labelBn: 'UV400 সুরক্ষা', regex: /\buv\s*400\b/i },
      {
        value: 'Blue-Light Filter',
        label: 'Blue-Light Filter',
        labelBn: 'ব্লু-লাইট ফিল্টার',
        regex: /\bblue[\s-]*light\b/i,
      },
      {
        value: 'Photochromic',
        label: 'Photochromic (Auto-Tint)',
        labelBn: 'ফটোক্রোমিক',
        regex: /\bphotochromic\b|\bauto[\s-]*tint\b/i,
      },
    ],
  },
  {
    id: 'glasses_audio',
    label: 'Smart Glasses Audio & Voice',
    labelBn: 'স্মার্ট গ্লাস অডিও ও ভয়েস',
    categories: ['smartglasses'],
    patterns: [
      {
        value: 'Open-Ear Directional Audio',
        label: 'Open-Ear Directional Audio',
        labelBn: 'ওপেন-ইয়ার ডিরেকশনাল অডিও',
        regex: /\bopen[\s-]*ear\b|\bdirectional\s*(audio|speaker)/i,
      },
      {
        value: 'Mic / Voice Assistant',
        label: 'Mic / Voice Assistant',
        labelBn: 'মাইক / ভয়েস অ্যাসিস্ট্যান্ট',
        regex: /\bvoice\s*assistant\b|\bsiri\b|\bgoogle\s*assistant\b|\bdual[\s-]*mic\b/i,
      },
    ],
  },
  {
    id: 'frame_material',
    label: 'Frame Material',
    labelBn: 'ফ্রেম ম্যাটেরিয়াল',
    categories: ['smartglasses'],
    patterns: [
      { value: 'TR90', label: 'TR90 Ultralight', regex: /\btr[\s-]*90\b/i },
      { value: 'Acetate', label: 'Acetate', regex: /\bacetate\b/i },
      { value: 'Titanium', label: 'Titanium', regex: /\btitanium\b/i },
    ],
  },

  // ---------- SMARTWATCHES ----------
  {
    id: 'display',
    label: 'Display Type',
    labelBn: 'ডিসপ্লে টাইপ',
    categories: ['wearables'],
    patterns: [
      { value: 'AMOLED', label: 'AMOLED', regex: /\bamoled\b/i },
      {
        value: 'Always-On Display',
        label: 'Always-On Display (AOD)',
        regex: /\balways[\s-]*on\b|\baod\b/i,
      },
      { value: 'IPS HD', label: 'IPS HD Display', regex: /\bips\b/i },
      { value: 'TFT LCD', label: 'TFT LCD', regex: /\btft\b/i },
    ],
  },
  {
    id: 'watch_features',
    label: 'Smartwatch Capabilities',
    labelBn: 'স্মার্টওয়াচ ফিচার',
    categories: ['wearables'],
    patterns: [
      {
        value: 'Bluetooth Calling',
        label: 'Bluetooth Calling',
        labelBn: 'ব্লুটুথ কলিং',
        regex: /\b(bt|bluetooth)\s*call/i,
      },
      {
        value: 'Built-in GPS',
        label: 'Built-in GPS',
        labelBn: 'বিল্ট-ইন জিপিএস',
        regex: /\b(built[\s-]*in|dual[\s-]*band)\s*gps\b|\bglonass\b/i,
      },
      {
        value: '14 Days+ Battery',
        label: '14 Days+ Battery',
        labelBn: '১৪+ দিন ব্যাটারি',
        regex: /\b(1[4-9]|[2-9]\d)\s*days?\b/i,
      },
      {
        value: '7 Days Battery',
        label: '7 – 13 Days Battery',
        labelBn: '৭–১৩ দিন ব্যাটারি',
        regex: /\b([7-9]|1[0-3])\s*days?\b/i,
      },
    ],
  },

  // ---------- POWER BANKS ----------
  {
    id: 'battery_capacity',
    label: 'Battery Capacity',
    labelBn: 'ব্যাটারি ক্যাপাসিটি',
    categories: ['powerbanks', 'accessories'],
    patterns: [
      {
        value: '27,000mAh+',
        label: '27,000mAh+',
        regex: /\b(2[7-9],?000|[3-9]\d,?000)\s*mah\b/i,
      },
      {
        value: '20,000mAh',
        label: '20,000mAh',
        regex: /\b20,?000\s*mah\b/i,
      },
      {
        value: '10,000mAh',
        label: '10,000mAh',
        regex: /\b10,?000\s*mah\b/i,
      },
      {
        value: '5,000mAh',
        label: '5,000mAh',
        regex: /\b5,?000\s*mah\b/i,
      },
    ],
  },
  {
    id: 'charging',
    label: 'Fast Charging & Power Output',
    labelBn: 'ফাস্ট চার্জিং ও পাওয়ার',
    patterns: [
      {
        value: '65W+ PD / GaN',
        label: '65W+ PD / GaN',
        regex: /\b(6[5-9]|[7-9]\d|1\d{2})\s*w\b/i,
      },
      {
        value: '30W PD',
        label: '30W – 45W PD',
        regex: /\b(3\d|4[0-5])\s*w\b/i,
      },
      {
        value: '22.5W Fast Charge',
        label: '22.5W Fast Charge',
        regex: /\b22\.5\s*w\b/i,
      },
      {
        value: '20W PD',
        label: '20W PD',
        regex: /\b20\s*w\b/i,
      },
      {
        value: 'MagSafe / Wireless Qi',
        label: 'MagSafe / Wireless Qi',
        labelBn: 'ম্যাগসেফ / ওয়্যারলেস',
        regex: /\bmagsafe\b|\bwireless\s*(qi|charg)/i,
      },
      { value: 'USB Type-C', label: 'USB Type-C', regex: /\btype[\s-]*c\b|\busb[\s-]*c\b/i },
      { value: 'GaN Fast Charge', label: 'GaN Fast Charge', regex: /\bgan\b/i },
      {
        value: 'PD Fast Charging',
        label: 'PD / Fast Charging',
        regex: /\bpd\s*\d|\bpower\s*delivery\b|\bfast\s*charg/i,
      },
    ],
  },
  {
    id: 'output_ports',
    label: 'Output Ports',
    labelBn: 'আউটপুট পোর্ট',
    categories: ['powerbanks', 'accessories'],
    patterns: [
      { value: 'USB-C', label: 'USB-C Port', regex: /\busb[\s-]*c\b|\btype[\s-]*c\b/i },
      { value: 'USB-A', label: 'USB-A Port', regex: /\busb[\s-]*a\b/i },
      {
        value: 'Built-in Cable',
        label: 'Built-in Cable',
        labelBn: 'বিল্ট-ইন ক্যাবল',
        regex: /\bbuilt[\s-]*in\s*(usb[\s-]*c\s*)?cable\b/i,
      },
    ],
  },

  // ---------- CROSS-CATEGORY CORE FACETS ----------
  {
    id: 'connectivity',
    label: 'Bluetooth & Connectivity',
    labelBn: 'ব্লুটুথ ও কানেক্টিভিটি',
    patterns: [
      { value: 'Bluetooth 5.4', label: 'Bluetooth 5.4', regex: /\b(bt|bluetooth)\s*5\.4\b/i },
      { value: 'Bluetooth 5.3', label: 'Bluetooth 5.3', regex: /\b(bt|bluetooth)\s*5\.3\b/i },
      { value: 'Bluetooth 5.2', label: 'Bluetooth 5.2', regex: /\b(bt|bluetooth)\s*5\.2\b/i },
      {
        value: 'Dual Mode (2.4GHz + BT)',
        label: 'Dual Mode (2.4GHz + BT)',
        regex: /\bdual\s*mode\b|\b2\.4\s*ghz\b/i,
      },
      {
        value: 'Wired USB Type-C',
        label: 'Wired USB Type-C',
        regex: /\bwired\s*usb[\s-]*c\b|\bwired\s*usb\s*type[\s-]*c\b/i,
      },
    ],
  },
  {
    id: 'water_resistance',
    label: 'Water Resistance',
    labelBn: 'পানি প্রতিরোধী রেটিং',
    patterns: [
      { value: 'IP68 / 5ATM', label: 'IP68 / 5ATM', regex: /\bip68\b|\b5\s*atm\b/i },
      { value: 'IP67', label: 'IP67', regex: /\bip67\b/i },
      { value: 'IPX7', label: 'IPX7', regex: /\bipx7\b/i },
      { value: 'IPX5', label: 'IPX5', regex: /\bipx5\b/i },
      { value: 'IPX4', label: 'IPX4', regex: /\bipx4\b/i },
    ],
  },
  {
    id: 'build_material',
    label: 'Build & Casing Material',
    labelBn: 'বিল্ড ও ম্যাটেরিয়াল',
    patterns: [
      { value: 'Titanium', label: 'Titanium', regex: /\btitanium\b/i },
      { value: 'Aluminum Alloy', label: 'Aluminum / Metal', regex: /\balumin(um|ium)\b|\bzinc\s*alloy\b|\bstainless\s*steel\b/i },
      { value: 'Silicone / Fluoroelastomer', label: 'Silicone / Fluoroelastomer', regex: /\bfluoroelastomer\b|\bsilicone\b/i },
      { value: 'Polycarbonate / ABS', label: 'Fireproof PC / ABS', regex: /\bpolycarbonate\b|\babs\b|\bfireproof\s*pc\b/i },
    ],
  },
];

const CURATED_SPEC_KEY_SKIP = new Set([
  'noise cancellation',
  'anc',
  'driver',
  'driver size',
  'total playback',
  'connectivity',
  'charging port',
  'charging',
  'output power',
  'output ports',
  'battery capacity',
  'water resistance',
  'display',
  'lens type',
  'frame material',
  'casing material',
  'build material',
  'warranty',
  'in the box',
]);

/**
 * Builds a searchable corpus for a single product from all its real Firestore fields.
 */
export function buildProductFacetCorpus(product: Product): string {
  const parts: string[] = [
    product.title,
    product.titleBn ?? '',
    product.description,
    product.warranty,
    ...(product.searchKeywords ?? []),
    ...Object.entries(product.specifications ?? {}).flatMap(([k, v]) => [k, v]),
    ...(product.specs ?? []).flatMap((s) => [s.key, s.value, s.valueBn ?? '']),
    ...(product.variants ?? []).map((v) => `${v.name} ${v.specs ?? ''}`),
  ];
  return parts.filter(Boolean).join(' • ');
}

function productMatchesCuratedCategoryScope(
  product: Product,
  def: CuratedFacetDefinition
): boolean {
  if (!def.categories || def.categories.length === 0) return true;
  return def.categories.some(
    (c) =>
      isCategoryEquivalent(product.categoryId, c) ||
      isCategoryEquivalent(product.categoryName, c)
  );
}

/**
 * Extracts normalized spec facet key -> values matched for a single live product.
 */
export function extractProductSpecTokens(
  product: Product
): Record<string, Set<string>> {
  const result: Record<string, Set<string>> = {};
  const corpus = buildProductFacetCorpus(product);

  for (const def of CURATED_SPEC_FACETS) {
    if (!productMatchesCuratedCategoryScope(product, def)) continue;
    for (const rule of def.patterns) {
      if (rule.regex.test(corpus)) {
        if (!result[def.id]) result[def.id] = new Set();
        result[def.id].add(rule.value);
      }
    }
  }

  // Real Warranty facet (supports both exact warranty string and normalized Official / Brand tiers)
  const cleanWarranty = product.warranty?.trim();
  if (cleanWarranty) {
    if (!result.warranty) result.warranty = new Set();
    result.warranty.add(cleanWarranty);
    if (/\bofficial\b/i.test(cleanWarranty)) {
      result.warranty.add('Official Warranty');
    }
    if (/\bbrand\b/i.test(cleanWarranty)) {
      result.warranty.add('Brand Warranty');
    }
  }

  // Dynamic structured specs not already covered by curated buckets
  const structuredEntries: [string, string][] = [];
  if (product.specs && product.specs.length > 0) {
    product.specs.forEach((sp) => {
      if (sp.key.trim() && sp.value.trim()) {
        structuredEntries.push([sp.key.trim(), sp.value.trim()]);
      }
    });
  } else if (product.specifications) {
    Object.entries(product.specifications).forEach(([k, v]) => {
      if (k.trim() && v.trim()) {
        structuredEntries.push([k.trim(), v.trim()]);
      }
    });
  }

  for (const [rawKey, rawVal] of structuredEntries) {
    const normKey = rawKey.toLowerCase().trim();
    if (CURATED_SPEC_KEY_SKIP.has(normKey)) continue;
    const facetId = `spec:${normKey}`;
    if (!result[facetId]) result[facetId] = new Set();
    result[facetId].add(rawVal);
  }

  return result;
}

/**
 * Checks if a live product matches all selected spec facet groups
 * (OR within the same facet group, AND across distinct facet groups).
 */
export function productMatchesSpecFacets(
  product: Product,
  specFacets?: Record<string, string[]>
): boolean {
  if (!specFacets) return true;
  const activeEntries = Object.entries(specFacets).filter(
    ([, values]) => values && values.length > 0
  );
  if (activeEntries.length === 0) return true;

  const productTokens = extractProductSpecTokens(product);
  return activeEntries.every(([groupId, selectedValues]) => {
    const prodSet = productTokens[groupId];
    if (!prodSet || prodSet.size === 0) return false;
    return selectedValues.some((val) => prodSet.has(val));
  });
}

/**
 * Filters live Firestore products down to the base scope (active + current query + selected category)
 * so sidebar facets reflect ONLY real available options in the current category/search view.
 */
export function getFacetScopeProducts(
  products: Product[],
  query: string,
  categoryId: string | null
): Product[] {
  const q = query.trim().toLowerCase();
  return products.filter((prod) => {
    if (!prod.isActive) return false;

    const catMatches =
      !categoryId ||
      prod.categoryId.toLowerCase() === categoryId.toLowerCase() ||
      isCategoryEquivalent(prod.categoryId, categoryId) ||
      isCategoryEquivalent(prod.categoryName, categoryId);

    const queryMatches =
      !q ||
      prod.title.toLowerCase().includes(q) ||
      (prod.titleBn?.toLowerCase().includes(q) ?? false) ||
      prod.brand.toLowerCase().includes(q) ||
      prod.categoryName.toLowerCase().includes(q) ||
      (prod.sku?.toLowerCase().includes(q) ?? false) ||
      (prod.searchKeywords?.some((kw) => kw.toLowerCase().includes(q)) ??
        false) ||
      isCategoryEquivalent(prod.categoryId, q);

    return catMatches && queryMatches;
  });
}

/**
 * Computes 100% live Firestore facets (zero fake numbers, zero hardcoded demo entries).
 */
export function computeLiveCatalogFacets(
  scopedProducts: Product[]
): LiveCatalogFacets {
  if (scopedProducts.length === 0) {
    return {
      priceBounds: { min: 0, max: 0 },
      availability: [],
      brands: [],
      specGroups: [],
    };
  }

  let minPrice = Infinity;
  let maxPrice = 0;
  for (const p of scopedProducts) {
    if (p.basePrice < minPrice) minPrice = p.basePrice;
    if (p.basePrice > maxPrice) maxPrice = p.basePrice;
  }
  const priceBounds = {
    min: Number.isFinite(minPrice) ? minPrice : 0,
    max: maxPrice,
  };

  let inStockCount = 0;
  let preOrderCount = 0;
  let flashSaleCount = 0;
  let bestSellerCount = 0;
  let newArrivalCount = 0;

  const brandMap = new Map<string, { label: string; count: number }>();
  const curatedCounts = new Map<string, Map<string, number>>();
  const dynamicSpecMeta = new Map<
    string,
    { label: string; values: Map<string, number> }
  >();
  const warrantyCounts = new Map<string, number>();

  for (const prod of scopedProducts) {
    if (isProductInStock(prod)) inStockCount += 1;
    if (prod.isPreOrder) preOrderCount += 1;
    if (prod.isFlashSale) flashSaleCount += 1;
    if (prod.isBestSeller) bestSellerCount += 1;
    if (prod.isNewArrival) newArrivalCount += 1;

    const cleanBrand = prod.brand?.trim();
    if (cleanBrand) {
      const bKey = cleanBrand.toLowerCase();
      const existing = brandMap.get(bKey);
      if (existing) {
        existing.count += 1;
      } else {
        brandMap.set(bKey, { label: cleanBrand, count: 1 });
      }
    }

    const tokens = extractProductSpecTokens(prod);
    for (const [groupId, valueSet] of Object.entries(tokens)) {
      if (groupId === 'warranty') {
        valueSet.forEach((val) => {
          warrantyCounts.set(val, (warrantyCounts.get(val) ?? 0) + 1);
        });
      } else if (groupId.startsWith('spec:')) {
        const normKey = groupId.slice(5);
        const prettyLabel =
          prod.specs
            ?.find((s) => s.key.trim().toLowerCase() === normKey)
            ?.key.trim() ||
          Object.keys(prod.specifications ?? {})
            .find((k) => k.trim().toLowerCase() === normKey)
            ?.trim() ||
          normKey.replace(/\b\w/g, (c) => c.toUpperCase());

        let meta = dynamicSpecMeta.get(groupId);
        if (!meta) {
          meta = { label: prettyLabel, values: new Map() };
          dynamicSpecMeta.set(groupId, meta);
        }
        valueSet.forEach((val) => {
          meta!.values.set(val, (meta!.values.get(val) ?? 0) + 1);
        });
      } else {
        let valMap = curatedCounts.get(groupId);
        if (!valMap) {
          valMap = new Map();
          curatedCounts.set(groupId, valMap);
        }
        valueSet.forEach((val) => {
          valMap!.set(val, (valMap!.get(val) ?? 0) + 1);
        });
      }
    }
  }

  const availability: (FacetOption & { value: AvailabilityFilterKey })[] = [
    {
      value: 'IN_STOCK',
      label: 'In Stock',
      labelBn: 'স্টকে আছে',
      count: inStockCount,
    },
  ];
  if (preOrderCount > 0) {
    availability.push({
      value: 'PRE_ORDER',
      label: 'Pre-Order',
      labelBn: 'প্রি-অর্ডার',
      count: preOrderCount,
    });
  }
  if (flashSaleCount > 0) {
    availability.push({
      value: 'FLASH_SALE',
      label: 'Flash Sale',
      labelBn: 'ফ্ল্যাশ সেল',
      count: flashSaleCount,
    });
  }
  if (bestSellerCount > 0) {
    availability.push({
      value: 'BEST_SELLER',
      label: 'Best Seller',
      labelBn: 'বেস্ট সেলার',
      count: bestSellerCount,
    });
  }
  if (newArrivalCount > 0) {
    availability.push({
      value: 'NEW_ARRIVAL',
      label: 'New Arrival',
      labelBn: 'নতুন সংযোজন',
      count: newArrivalCount,
    });
  }

  const brands: FacetOption[] = Array.from(brandMap.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((b) => ({ value: b.label, label: b.label, count: b.count }));

  const specGroups: SpecFacetGroup[] = [];

  for (const def of CURATED_SPEC_FACETS) {
    const valMap = curatedCounts.get(def.id);
    if (!valMap || valMap.size === 0) continue;
    const options: FacetOption[] = def.patterns
      .filter((p) => (valMap.get(p.value) ?? 0) > 0)
      .map((p) => ({
        value: p.value,
        label: p.label,
        labelBn: p.labelBn,
        count: valMap.get(p.value) ?? 0,
      }));
    if (options.length > 0) {
      specGroups.push({
        id: def.id,
        label: def.label,
        labelBn: def.labelBn,
        options,
      });
    }
  }

  const dynamicGroups = Array.from(dynamicSpecMeta.entries())
    .map(([id, meta]) => ({
      id,
      label: meta.label,
      labelBn: meta.label,
      options: Array.from(meta.values.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 8)
        .map(([val, count]) => ({ value: val, label: val, count })),
    }))
    .filter((g) => g.options.length > 0)
    .slice(0, 4);

  specGroups.push(...dynamicGroups);

  if (warrantyCounts.size > 0) {
    specGroups.push({
      id: 'warranty',
      label: 'Warranty',
      labelBn: 'ওয়ারেন্টি',
      options: Array.from(warrantyCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([val, count]) => ({ value: val, label: val, count })),
    });
  }

  return {
    priceBounds,
    availability,
    brands,
    specGroups,
  };
}
