import type { Product, ProductSpecItem } from '../types/models';

export interface SpecRowDraft {
  id: string;
  key: string;
  value: string;
  valueBn: string;
  isHighlight: boolean;
  customMode?: boolean;
}

export interface SpecPresetTemplate {
  key: string;
  defaultValue?: string;
  placeholder: string;
  isHighlight?: boolean;
}

export interface CategorySpecPack {
  categoryIds: string[];
  label: string;
  badge: string;
  specs: SpecPresetTemplate[];
}

export const UNIVERSAL_QUICK_ADD_SPECS: SpecPresetTemplate[] = [
  { key: 'Battery', placeholder: 'e.g. 38H Total Playback / 20,000mAh', isHighlight: true },
  { key: 'Connectivity', defaultValue: 'Bluetooth 5.4', placeholder: 'e.g. Bluetooth 5.4', isHighlight: true },
  { key: 'Noise Cancellation', defaultValue: '45dB Hybrid ANC', placeholder: 'e.g. 45dB Hybrid ANC', isHighlight: true },
  { key: 'Driver', placeholder: 'e.g. 12.4mm Titanium Dynamic', isHighlight: true },
  { key: 'Display', defaultValue: 'AMOLED Always-On Display', placeholder: 'e.g. 1.43" AMOLED AOD', isHighlight: true },
  { key: 'Battery Capacity', defaultValue: '20,000mAh', placeholder: 'e.g. 20,000mAh', isHighlight: true },
  { key: 'Output Power', defaultValue: '65W PD / GaN', placeholder: 'e.g. 65W PD / GaN', isHighlight: true },
  { key: 'Lens Type', defaultValue: 'Polarized UV400', placeholder: 'e.g. Polarized UV400', isHighlight: true },
  { key: 'Water Resistance', defaultValue: 'IPX5 (Sweat & Rain Proof)', placeholder: 'e.g. IPX5 / IP68 (5ATM)' },
  { key: 'Charging Port', defaultValue: 'USB Type-C', placeholder: 'e.g. USB Type-C' },
  { key: 'Build Material', placeholder: 'e.g. TR90 / Aluminum / Titanium' },
  { key: 'Chipset', placeholder: 'e.g. BES2700 / JL7012 / GaN III' },
  { key: 'In the Box', placeholder: 'e.g. Device, USB-C Cable, Manual' },
  { key: 'Warranty', defaultValue: '6 Months Official Warranty', placeholder: 'e.g. 6 Months Official Warranty' },
];

/**
 * Strict 4-Category Gadget Spec Packs matching Miles TECH Web & Android (`com.milestech.app`):
 * 1) Wireless Earbuds (`audio`)
 * 2) Smart Glasses (`smartglasses`)
 * 3) Smartwatches (`wearables`)
 * 4) Power Banks (`powerbanks` / legacy `accessories`)
 */
export const CATEGORY_SPEC_PACKS: CategorySpecPack[] = [
  {
    categoryIds: ['audio', 'earbuds', 'tws'],
    label: 'Wireless Earbuds',
    badge: 'Earbuds Pack',
    specs: [
      { key: 'Noise Cancellation', defaultValue: '45dB Hybrid ANC', placeholder: 'e.g. 45dB Hybrid ANC', isHighlight: true },
      { key: 'Driver', defaultValue: '12mm Dynamic', placeholder: 'e.g. 12mm Titanium Dynamic', isHighlight: true },
      { key: 'Total Playback', defaultValue: '36H with Case', placeholder: 'e.g. 38H Total Playback', isHighlight: true },
      { key: 'Connectivity', defaultValue: 'Bluetooth 5.4', placeholder: 'e.g. Bluetooth 5.4', isHighlight: true },
      { key: 'Low Latency', defaultValue: '45ms Gaming Mode', placeholder: 'e.g. 45ms Gaming Mode' },
      { key: 'Water Resistance', defaultValue: 'IPX5 (Sweat & Rain Proof)', placeholder: 'e.g. IPX5' },
      { key: 'Charging Port', defaultValue: 'USB Type-C', placeholder: 'e.g. USB Type-C' },
      { key: 'Build Material', defaultValue: 'Matte ABS / Polycarbonate', placeholder: 'e.g. Matte Polycarbonate' },
      { key: 'Chipset', placeholder: 'e.g. BES2700 / Qualcomm QCC' },
      { key: 'In the Box', defaultValue: 'Earbuds, Charging Case, USB-C Cable, Ear Tips, Manual', placeholder: 'e.g. Earbuds, Case, Cable' },
      { key: 'Warranty', defaultValue: '6 Months Official Warranty', placeholder: 'e.g. 6 Months Official Warranty' },
    ],
  },
  {
    categoryIds: ['smartglasses', 'glasses', 'eyewear'],
    label: 'Smart Glasses',
    badge: 'Glasses Pack',
    specs: [
      { key: 'Audio System', defaultValue: 'Open-Ear Directional Audio', placeholder: 'e.g. Open-Ear Directional Speakers', isHighlight: true },
      { key: 'Lens Type', defaultValue: 'Polarized UV400', placeholder: 'e.g. Polarized UV400 / Blue-Light Filter', isHighlight: true },
      { key: 'Battery Backup', defaultValue: '6H Music / 160H Standby', placeholder: 'e.g. 6H Playback / 160H Standby', isHighlight: true },
      { key: 'Frame Material', defaultValue: 'TR90 Ultralight', placeholder: 'e.g. TR90 / Acetate / Titanium', isHighlight: true },
      { key: 'Connectivity', defaultValue: 'Bluetooth 5.3', placeholder: 'e.g. Bluetooth 5.3' },
      { key: 'Mic & Assistant', defaultValue: 'Dual-Mic ENC + Voice Assistant', placeholder: 'e.g. Dual-Mic + Siri / Google Assistant' },
      { key: 'Water Resistance', defaultValue: 'IPX4 (Splash Resistant)', placeholder: 'e.g. IPX4 / IPX5' },
      { key: 'Charging Port', defaultValue: 'Magnetic Pin', placeholder: 'e.g. Magnetic Charging Cable' },
      { key: 'Weight', placeholder: 'e.g. 34g' },
      { key: 'In the Box', defaultValue: 'Smart Glasses, Carrying Case, Magnetic Cable, Cleaning Cloth', placeholder: 'e.g. Glasses, Case, Cable, Cloth' },
      { key: 'Warranty', defaultValue: '6 Months Official Warranty', placeholder: 'e.g. 6 Months Official Warranty' },
    ],
  },
  {
    categoryIds: ['wearables', 'smartwatch', 'smartwatches', 'watch'],
    label: 'Smartwatches',
    badge: 'Watch Pack',
    specs: [
      { key: 'Display', defaultValue: 'AMOLED Always-On Display', placeholder: 'e.g. 1.43" AMOLED Always-On Display', isHighlight: true },
      { key: 'Battery Life', defaultValue: 'Up to 14 Days Typical', placeholder: 'e.g. 7 Days / 14 Days+', isHighlight: true },
      { key: 'Water Resistance', defaultValue: 'IP68 (5ATM)', placeholder: 'e.g. IP68 / 5ATM', isHighlight: true },
      { key: 'Bluetooth Calling', defaultValue: 'Yes (HD Mic & Speaker)', placeholder: 'e.g. Yes (BT Calling)', isHighlight: true },
      { key: 'Built-in GPS', defaultValue: 'Dual-Band GPS + GLONASS', placeholder: 'e.g. Built-in GPS / Connected GPS' },
      { key: 'Connectivity', defaultValue: 'Bluetooth 5.3', placeholder: 'e.g. Bluetooth 5.3' },
      { key: 'Strap & Case Material', defaultValue: 'Aluminum Alloy + Fluoroelastomer', placeholder: 'e.g. Titanium / Silicone Strap' },
      { key: 'Health Sensors', defaultValue: 'Heart Rate, SpO2, Sleep, Stress', placeholder: 'e.g. HR, SpO2, Sleep' },
      { key: 'Charging Port', defaultValue: 'Magnetic Pin', placeholder: 'e.g. Magnetic Pin / Wireless Qi' },
      { key: 'In the Box', defaultValue: 'Smartwatch, Strap, Magnetic Charger, Manual', placeholder: 'e.g. Watch, Charger, Manual' },
      { key: 'Warranty', defaultValue: '6 Months Official Warranty', placeholder: 'e.g. 6 Months Official Warranty' },
    ],
  },
  {
    categoryIds: ['powerbanks', 'powerbank', 'accessories', 'power', 'chargers', 'cables'],
    label: 'Power Banks',
    badge: 'Power Pack',
    specs: [
      { key: 'Battery Capacity', defaultValue: '20,000mAh', placeholder: 'e.g. 10,000mAh / 20,000mAh', isHighlight: true },
      { key: 'Output Power', defaultValue: '65W PD / GaN', placeholder: 'e.g. 20W / 22.5W / 30W / 65W PD', isHighlight: true },
      { key: 'Output Ports', defaultValue: '2x USB-C + 1x USB-A', placeholder: 'e.g. Dual USB-C + USB-A + Built-in Cable', isHighlight: true },
      { key: 'Wireless Charging', defaultValue: '15W MagSafe Wireless', placeholder: 'e.g. 15W MagSafe / None', isHighlight: true },
      { key: 'Fast Charge Protocol', defaultValue: 'PD 3.0, PPS, QC 4.0+, SCP', placeholder: 'e.g. PD 3.0, PPS, QC 3.0' },
      { key: 'Display / Indicator', defaultValue: 'Digital LED Percentage Display', placeholder: 'e.g. Smart LED Display' },
      { key: 'Casing Material', defaultValue: 'Fireproof PC + Aluminum Shell', placeholder: 'e.g. Aluminum / Fireproof ABS' },
      { key: 'Safety Protection', defaultValue: 'Multi-Protect Thermal & Surge Guard', placeholder: 'e.g. Over-voltage & Thermal Guard' },
      { key: 'Weight', placeholder: 'e.g. 340g' },
      { key: 'In the Box', defaultValue: 'Power Bank, 60W USB-C Cable, Pouch, Manual', placeholder: 'e.g. Power Bank, Cable, Manual' },
      { key: 'Warranty', defaultValue: '1 Year Brand Warranty', placeholder: 'e.g. 1 Year Brand Warranty' },
    ],
  },
];

export const SMART_SPEC_VALUE_PRESETS: Record<string, string[]> = {
  connectivity: [
    'Bluetooth 5.4',
    'Bluetooth 5.3',
    'Bluetooth 5.2',
    'Dual Mode (2.4GHz + BT)',
    'Wired USB Type-C',
    '3.5mm Aux',
  ],
  warranty: [
    'No Warranty',
    '7 Days Replacement Warranty',
    '3 Months Service Warranty',
    '6 Months Official Warranty',
    '1 Year Brand Warranty',
  ],
  'water resistance': [
    'None',
    'IPX4 (Splash Resistant)',
    'IPX5 (Sweat & Rain Proof)',
    'IPX7',
    'IP67',
    'IP68 (5ATM)',
  ],
  'charging port': ['USB Type-C', 'Magnetic Pin', 'Wireless Qi', 'Built-in USB-C Cable', 'Lightning'],
  'noise cancellation': [
    '45dB+ Hybrid ANC',
    '42dB Hybrid ANC',
    '35dB ANC',
    'Active Noise Cancellation (ANC)',
    'Quad-Mic ENC',
    'Dual-Mic ENC',
  ],
  anc: [
    '45dB+ Hybrid ANC',
    '42dB Hybrid ANC',
    '35dB ANC',
    'Active Noise Cancellation (ANC)',
    'Quad-Mic ENC',
    'Dual-Mic ENC',
  ],
  driver: ['10mm Dynamic', '12mm Dynamic', '12.4mm Titanium', '13mm+ Composite Dynamic'],
  'total playback': ['24H with Case', '36H with Case', '40H+ with Case', '50H+ with Case'],
  'low latency': ['45ms Gaming Mode', '50ms Low Latency', '60ms Gaming Mode', 'Standard'],
  display: ['AMOLED Always-On Display', 'AMOLED HD Display', 'IPS HD Display', 'TFT LCD'],
  'battery life': ['Up to 7 Days Typical', 'Up to 10 Days Typical', '14 Days+ Ultra Battery', '21 Days Standby'],
  'bluetooth calling': ['Yes (HD Mic & Speaker)', 'Yes (Single-Chip BT Calling)', 'No'],
  'built-in gps': ['Dual-Band GPS + GLONASS', 'Built-in GPS', 'Connected Phone GPS', 'No'],
  'battery capacity': ['5,000mAh', '10,000mAh', '20,000mAh', '27,000mAh+ (Airline Safe)'],
  'output power': ['20W PD Fast Charge', '22.5W Super Fast Charge', '30W PD / PPS', '65W PD / GaN', '100W+ Laptop PD'],
  'wireless charging': ['15W MagSafe Wireless', '10W Wireless Qi', 'None'],
  'output ports': ['1x USB-C + 1x USB-A', '2x USB-C + 1x USB-A', 'USB-C + Built-in Cable', 'Dual USB-C + Dual USB-A'],
  'lens type': ['Polarized UV400', 'UV400 Sun Lens', 'Blue-Light Filter', 'Photochromic (Auto-Tint)'],
  'frame material': ['TR90 Ultralight', 'Premium Acetate', 'Titanium Alloy', 'Polycarbonate'],
  'audio system': ['Open-Ear Directional Audio', 'Dual Acoustic Chamber Open-Ear', 'Bone Conduction'],
  'casing material': ['Aluminum Alloy Shell', 'Fireproof PC + ABS', 'Matte Polycarbonate + LED'],
  'strap & case material': [
    'Titanium Case + Fluoroelastomer',
    'Aluminum Alloy + Fluoroelastomer',
    'Zinc Alloy + Silicone Strap',
    'Stainless Steel + Leather Strap',
  ],
};

export const SUGGESTED_SPEC_KEYS: string[] = [
  'Noise Cancellation',
  'Driver',
  'Total Playback',
  'Connectivity',
  'Low Latency',
  'Water Resistance',
  'Display',
  'Bluetooth Calling',
  'Built-in GPS',
  'Battery Life',
  'Strap & Case Material',
  'Battery Capacity',
  'Output Power',
  'Wireless Charging',
  'Output Ports',
  'Casing Material',
  'Audio System',
  'Lens Type',
  'Mic & Assistant',
  'Battery Backup',
  'Frame Material',
  'Charging Port',
  'Build Material',
  'Chipset',
  'Fast Charge Protocol',
  'Health Sensors',
  'Weight',
  'In the Box',
  'Warranty',
];

export function normalizeSpecKey(key: string): string {
  return key.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Returns smart dropdown value presets when a row's key matches known gadget spec keys (case-insensitive).
 */
export function getPresetValuesForKey(key: string): string[] | null {
  const norm = normalizeSpecKey(key);
  if (!norm) return null;
  if (SMART_SPEC_VALUE_PRESETS[norm]) {
    return SMART_SPEC_VALUE_PRESETS[norm];
  }
  if (norm === 'anc / enc' || norm === 'noise cancelling') {
    return SMART_SPEC_VALUE_PRESETS['noise cancellation'];
  }
  if (norm === 'ip rating' || norm === 'waterproof') {
    return SMART_SPEC_VALUE_PRESETS['water resistance'];
  }
  if (norm === 'screen' || norm === 'display type') {
    return SMART_SPEC_VALUE_PRESETS.display;
  }
  if (norm === 'capacity' || norm === 'mah') {
    return SMART_SPEC_VALUE_PRESETS['battery capacity'];
  }
  if (norm === 'wattage' || norm === 'fast charging output') {
    return SMART_SPEC_VALUE_PRESETS['output power'];
  }
  if (norm === 'driver size') {
    return SMART_SPEC_VALUE_PRESETS.driver;
  }
  if (norm === 'magsafe' || norm === 'magsafe / wireless charging') {
    return SMART_SPEC_VALUE_PRESETS['wireless charging'];
  }
  return null;
}

export function getCategorySpecPack(categoryId: string): CategorySpecPack {
  const norm = categoryId.trim().toLowerCase();
  const match = CATEGORY_SPEC_PACKS.find((pack) =>
    pack.categoryIds.includes(norm)
  );
  return match ?? CATEGORY_SPEC_PACKS[0];
}

/**
 * Appends preset specs into existing rows without duplicating any existing key (case-insensitive).
 */
export function mergePresetSpecsWithoutDuplicates(
  existingRows: SpecRowDraft[],
  presets: SpecPresetTemplate[]
): SpecRowDraft[] {
  const existingKeys = new Set(
    existingRows.map((r) => normalizeSpecKey(r.key)).filter(Boolean)
  );
  const additions: SpecRowDraft[] = [];
  const stamp = Date.now();

  presets.forEach((preset, idx) => {
    const norm = normalizeSpecKey(preset.key);
    if (!norm || existingKeys.has(norm)) return;
    existingKeys.add(norm);
    additions.push({
      id: `spec_${stamp}_${idx}_${norm.replace(/[^a-z0-9]/g, '')}`,
      key: preset.key,
      value: preset.defaultValue ?? '',
      valueBn: '',
      isHighlight: Boolean(preset.isHighlight),
      customMode: false,
    });
  });

  if (additions.length === 0) return existingRows;
  const cleanedExisting = existingRows.filter(
    (r) => r.key.trim() || r.value.trim() || r.valueBn.trim()
  );
  return [...cleanedExisting, ...additions];
}

export function findDuplicateSpecKeys(rows: SpecRowDraft[]): Set<string> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const norm = normalizeSpecKey(row.key);
    if (!norm) continue;
    counts.set(norm, (counts.get(norm) ?? 0) + 1);
  }
  const duplicates = new Set<string>();
  counts.forEach((count, normKey) => {
    if (count > 1) duplicates.add(normKey);
  });
  return duplicates;
}

export function reorderSpecRows(
  rows: SpecRowDraft[],
  fromIndex: number,
  toIndex: number
): SpecRowDraft[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= rows.length ||
    toIndex >= rows.length ||
    fromIndex === toIndex
  ) {
    return rows;
  }
  const next = [...rows];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Serializes editor rows into both:
 * 1) `specifications` (`Record<string, string>` — exact Android `ProductRepositoryImpl.kt` schema)
 * 2) `specs` (`ProductSpecItem[]` — ordered rows with optional `valueBn` and `isHighlight`)
 */
export function serializeSpecRows(rows: SpecRowDraft[]): {
  specifications: Record<string, string>;
  specs: ProductSpecItem[];
  skippedEmptyCount: number;
} {
  const orderedMap = new Map<string, ProductSpecItem>();
  let skippedEmptyCount = 0;

  for (const row of rows) {
    const key = row.key.trim();
    const value = row.value.trim();
    const valueBn = row.valueBn.trim();
    if (!key || !value) {
      skippedEmptyCount += 1;
      continue;
    }

    const norm = normalizeSpecKey(key);
    const item: ProductSpecItem = {
      key,
      value,
      ...(valueBn ? { valueBn } : {}),
      ...(row.isHighlight ? { isHighlight: true } : {}),
    };

    if (orderedMap.has(norm)) {
      orderedMap.delete(norm);
    }
    orderedMap.set(norm, item);
  }

  const specs = Array.from(orderedMap.values());
  const specifications: Record<string, string> = {};
  for (const item of specs) {
    specifications[item.key] = item.value;
  }

  return { specifications, specs, skippedEmptyCount };
}

/**
 * Hydrates editor rows from an existing Firestore Product.
 */
export function hydrateSpecRows(product: Product): SpecRowDraft[] {
  const result: SpecRowDraft[] = [];
  const seen = new Set<string>();

  if (Array.isArray(product.specs) && product.specs.length > 0) {
    product.specs.forEach((item, idx) => {
      const key = item.key.trim();
      const value = item.value.trim();
      if (!key || !value) return;
      const norm = normalizeSpecKey(key);
      if (seen.has(norm)) return;
      seen.add(norm);
      const presets = getPresetValuesForKey(key);
      result.push({
        id: `spec_h_${idx}`,
        key,
        value,
        valueBn: item.valueBn?.trim() ?? '',
        isHighlight: Boolean(item.isHighlight),
        customMode: Boolean(presets && !presets.includes(value)),
      });
    });
  }

  if (product.specifications) {
    Object.entries(product.specifications).forEach(([rawKey, rawVal], idx) => {
      const key = rawKey.trim();
      const value = String(rawVal ?? '').trim();
      if (!key || !value) return;
      const norm = normalizeSpecKey(key);
      if (seen.has(norm)) return;
      seen.add(norm);
      const presets = getPresetValuesForKey(key);
      result.push({
        id: `spec_m_${idx}`,
        key,
        value,
        valueBn: '',
        isHighlight: false,
        customMode: Boolean(presets && !presets.includes(value)),
      });
    });
  }

  if (result.length === 0) {
    result.push({
      id: 'spec_default_warranty',
      key: 'Warranty',
      value: product.warranty || '6 Months Official Warranty',
      valueBn: '',
      isHighlight: false,
      customMode: false,
    });
  }

  return result;
}

/**
 * Categorized Technical Specification Accordion grouping for ProductDetailsPage & Android parity.
 * Groups any Firestore `specs` / `specifications` cleanly into structured technical sections
 * without ever dropping a single existing Firestore field.
 */
export interface CategorizedSpecSection {
  id: string;
  titleEn: string;
  titleBn: string;
  items: ProductSpecItem[];
}

export function getNormalizedProductSpecs(product: Product): ProductSpecItem[] {
  const result: ProductSpecItem[] = [];
  const seen = new Set<string>();

  if (product.specs && product.specs.length > 0) {
    product.specs.forEach((item) => {
      const key = item.key.trim();
      const value = item.value.trim();
      if (!key || !value) return;
      const norm = normalizeSpecKey(key);
      if (seen.has(norm)) return;
      seen.add(norm);
      result.push({ ...item, key, value });
    });
  }

  if (product.specifications) {
    Object.entries(product.specifications).forEach(([rawKey, rawVal]) => {
      const key = rawKey.trim();
      const value = String(rawVal ?? '').trim();
      if (!key || !value) return;
      const norm = normalizeSpecKey(key);
      if (seen.has(norm)) return;
      seen.add(norm);
      result.push({ key, value });
    });
  }

  return result;
}

export function extractKeyHighlightSpecs(
  product: Product,
  maxItems = 4
): ProductSpecItem[] {
  const all = getNormalizedProductSpecs(product);
  const starred = all.filter((s) => s.isHighlight);
  const combined: ProductSpecItem[] = [...starred];
  const seen = new Set(starred.map((s) => normalizeSpecKey(s.key)));

  for (const sp of all) {
    if (combined.length >= maxItems) break;
    const norm = normalizeSpecKey(sp.key);
    if (norm === 'warranty' || norm === 'in the box' || seen.has(norm)) continue;
    seen.add(norm);
    combined.push(sp);
  }

  return combined.slice(0, maxItems);
}

export function groupProductSpecsBySection(
  product: Product,
  selectedSku?: string
): CategorizedSpecSection[] {
  const allSpecs = getNormalizedProductSpecs(product);
  const catNorm = product.categoryId.trim().toLowerCase();

  const primaryGroupMeta =
    catNorm === 'powerbanks' || catNorm === 'accessories'
      ? { id: 'core', titleEn: 'Power & Output', titleBn: 'পাওয়ার ও আউটপুট' }
      : catNorm === 'smartglasses'
        ? { id: 'core', titleEn: 'Optics & Audio', titleBn: 'লেন্স ও অডিও' }
        : catNorm === 'wearables'
          ? { id: 'core', titleEn: 'Display & Smart Features', titleBn: 'ডিসপ্লে ও স্মার্ট ফিচার' }
          : { id: 'core', titleEn: 'Audio & Connectivity', titleBn: 'অডিও ও কানেক্টিভিটি' };

  const buckets: Record<
    'core' | 'battery' | 'build' | 'box' | 'general',
    ProductSpecItem[]
  > = {
    core: [],
    battery: [],
    build: [],
    box: [],
    general: [],
  };

  if (selectedSku || product.sku) {
    buckets.general.push({
      key: 'SKU',
      value: selectedSku || product.sku || '',
    });
  }

  for (const item of allSpecs) {
    const k = normalizeSpecKey(item.key);
    if (
      k.includes('in the box') ||
      k.includes('box content') ||
      k.includes('package')
    ) {
      buckets.box.push(item);
    } else if (
      k.includes('battery') ||
      k.includes('playback') ||
      k.includes('charg') ||
      k.includes('magsafe') ||
      k.includes('capacity') ||
      k.includes('backup') ||
      k.includes('fast charge') ||
      k.includes('protocol')
    ) {
      buckets.battery.push(item);
    } else if (
      k.includes('material') ||
      k.includes('water') ||
      k.includes('ip ') ||
      k.includes('ipx') ||
      k.includes('weight') ||
      k.includes('frame') ||
      k.includes('strap') ||
      k.includes('casing') ||
      k.includes('build') ||
      k.includes('dimension') ||
      k.includes('safety') ||
      k.includes('protection')
    ) {
      buckets.build.push(item);
    } else if (
      k.includes('anc') ||
      k.includes('noise') ||
      k.includes('driver') ||
      k.includes('bluetooth') ||
      k.includes('connect') ||
      k.includes('latency') ||
      k.includes('codec') ||
      k.includes('audio') ||
      k.includes('mic') ||
      k.includes('lens') ||
      k.includes('display') ||
      k.includes('screen') ||
      k.includes('gps') ||
      k.includes('sensor') ||
      k.includes('output') ||
      k.includes('port') ||
      k.includes('watt') ||
      k.includes('chipset')
    ) {
      buckets.core.push(item);
    } else if (k !== 'warranty') {
      buckets.general.push(item);
    }
  }

  const sections: CategorizedSpecSection[] = [];
  if (buckets.core.length > 0) {
    sections.push({
      ...primaryGroupMeta,
      items: buckets.core,
    });
  }
  if (buckets.battery.length > 0) {
    sections.push({
      id: 'battery',
      titleEn: 'Battery & Charging',
      titleBn: 'ব্যাটারি ও চার্জিং',
      items: buckets.battery,
    });
  }
  if (buckets.build.length > 0) {
    sections.push({
      id: 'build',
      titleEn: 'Build, Durability & Materials',
      titleBn: 'বিল্ড ও ম্যাটেরিয়াল',
      items: buckets.build,
    });
  }
  if (buckets.box.length > 0) {
    sections.push({
      id: 'box',
      titleEn: 'In the Box',
      titleBn: 'বক্সে যা থাকছে',
      items: buckets.box,
    });
  }
  if (buckets.general.length > 0) {
    sections.push({
      id: 'general',
      titleEn: 'General & Identifiers',
      titleBn: 'সাধারণ তথ্য',
      items: buckets.general,
    });
  }

  return sections;
}
