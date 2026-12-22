import type { Product } from '../types/models';
import { isProductInStock } from './checkoutMath';
import { formatNumberLocalized, formatPrice } from './priceFormatter';
import { getNormalizedProductSpecs, normalizeSpecKey } from './specPresets';
import { getCustomerDisplayPrice } from './taobaoImporterUtils';

export const MAX_COMPARE_ITEMS = 4;

export type ComponentGroupId =
  | 'pricing_value'
  | 'audio'
  | 'anc_calls'
  | 'display_optics'
  | 'battery_power'
  | 'connectivity_smart'
  | 'build_durability'
  | 'box_other';

export interface ComponentGroupMeta {
  id: ComponentGroupId;
  titleEn: string;
  titleBn: string;
  shortEn: string;
  shortBn: string;
}

export const COMPONENT_GROUP_ORDER: ComponentGroupMeta[] = [
  {
    id: 'pricing_value',
    titleEn: 'Pricing, Rating & Status',
    titleBn: 'মূল্য, রেটিং ও স্ট্যাটাস',
    shortEn: 'Pricing',
    shortBn: 'মূল্য',
  },
  {
    id: 'audio',
    titleEn: 'Audio & Acoustic Hardware',
    titleBn: 'অডিও ও সাউন্ড হার্ডওয়্যার',
    shortEn: 'Audio',
    shortBn: 'অডিও',
  },
  {
    id: 'anc_calls',
    titleEn: 'ANC, Microphones & Latency',
    titleBn: 'ANC, মাইক্রোফোন ও ল্যাটেন্সি',
    shortEn: 'ANC & Calls',
    shortBn: 'ANC ও কল',
  },
  {
    id: 'display_optics',
    titleEn: 'Display & Optical Lens',
    titleBn: 'ডিসপ্লে ও লেন্স',
    shortEn: 'Display / Lens',
    shortBn: 'ডিসপ্লে / লেন্স',
  },
  {
    id: 'battery_power',
    titleEn: 'Battery, Capacity & Fast Charging',
    titleBn: 'ব্যাটারি, ক্যাপাসিটি ও চার্জিং',
    shortEn: 'Battery & Power',
    shortBn: 'ব্যাটারি ও পাওয়ার',
  },
  {
    id: 'connectivity_smart',
    titleEn: 'Connectivity & Smart Sensors',
    titleBn: 'কানেক্টিভিটি ও স্মার্ট সেন্সর',
    shortEn: 'Connectivity',
    shortBn: 'কানেক্টিভিটি',
  },
  {
    id: 'build_durability',
    titleEn: 'Build, Materials & Durability',
    titleBn: 'বিল্ড, ম্যাটেরিয়াল ও টেকসইতা',
    shortEn: 'Build & IP',
    shortBn: 'বিল্ড ও IP',
  },
  {
    id: 'box_other',
    titleEn: 'Package & Additional Specs',
    titleBn: 'বক্স ও অন্যান্য স্পেক',
    shortEn: 'Box & More',
    shortBn: 'বক্স ও অন্যান্য',
  },
];

export interface CompareSwatchItem {
  name: string;
  colorHex?: string;
}

export interface CompareCell {
  rawValue: string;
  displayValue: string;
  numericValue: number | null;
  barPercent: number | null;
  deltaFromBaseline: string | null;
  deltaPositive: boolean | null;
  isWinner: boolean;
  isMissing: boolean;
  swatches?: CompareSwatchItem[];
}

export interface CompareComponentRow {
  id: string;
  groupId: ComponentGroupId;
  labelEn: string;
  labelBn: string;
  higherIsBetter: boolean | null;
  hasDifference: boolean;
  winnerIndices: number[];
  values: CompareCell[];
  isCoreMetric?: boolean;
}

export interface CompareComponentGroup {
  id: ComponentGroupId;
  titleEn: string;
  titleBn: string;
  shortEn: string;
  shortBn: string;
  rows: CompareComponentRow[];
  groupWinsByProduct: number[];
  groupLeaderIndices: number[];
}

export interface CompareMatrixResult {
  products: Product[];
  groups: CompareComponentGroup[];
  totalWinsByProduct: number[];
  overallLeaderIndex: number | null;
  bestValueIndex: number | null;
  bestRatedIndex: number | null;
  differenceRowCount: number;
  totalRowCount: number;
}

interface ParsedMetric {
  value: number;
  unit?: string;
  higherIsBetter: boolean;
  showBar?: boolean;
  showDelta?: boolean;
}

const SPEC_KEY_ALIASES: Record<string, { canonical: string; labelEn: string; labelBn: string }> = {
  'noise cancellation': { canonical: 'noise cancellation', labelEn: 'Noise Cancellation', labelBn: 'নয়েজ ক্যান্সেলেশন' },
  anc: { canonical: 'noise cancellation', labelEn: 'Noise Cancellation', labelBn: 'নয়েজ ক্যান্সেলেশন' },
  'anc / enc': { canonical: 'noise cancellation', labelEn: 'Noise Cancellation', labelBn: 'নয়েজ ক্যান্সেলেশন' },
  'noise cancelling': { canonical: 'noise cancellation', labelEn: 'Noise Cancellation', labelBn: 'নয়েজ ক্যান্সেলেশন' },
  driver: { canonical: 'driver', labelEn: 'Audio Driver', labelBn: 'অডিও ড্রাইভার' },
  'driver size': { canonical: 'driver', labelEn: 'Audio Driver', labelBn: 'অডিও ড্রাইভার' },
  'audio codec': { canonical: 'audio codec', labelEn: 'Audio Codecs', labelBn: 'অডিও কোডেক' },
  codec: { canonical: 'audio codec', labelEn: 'Audio Codecs', labelBn: 'অডিও কোডেক' },
  'audio system': { canonical: 'audio system', labelEn: 'Audio System', labelBn: 'অডিও সিস্টেম' },
  'total playtime': { canonical: 'total playback', labelEn: 'Total Playback', labelBn: 'মোট প্লেব্যাক' },
  'total playback': { canonical: 'total playback', labelEn: 'Total Playback', labelBn: 'মোট প্লেব্যাক' },
  'battery life': { canonical: 'battery life', labelEn: 'Battery Life', labelBn: 'ব্যাটারি লাইফ' },
  'battery backup': { canonical: 'battery backup', labelEn: 'Battery Backup', labelBn: 'ব্যাটারি ব্যাকআপ' },
  'battery capacity': { canonical: 'battery capacity', labelEn: 'Battery Capacity', labelBn: 'ব্যাটারি ক্যাপাসিটি' },
  capacity: { canonical: 'battery capacity', labelEn: 'Battery Capacity', labelBn: 'ব্যাটারি ক্যাপাসিটি' },
  'output power': { canonical: 'output power', labelEn: 'Fast Charging Output', labelBn: 'ফাস্ট চার্জিং আউটপুট' },
  'fast charging output': { canonical: 'output power', labelEn: 'Fast Charging Output', labelBn: 'ফাস্ট চার্জিং আউটপুট' },
  wattage: { canonical: 'output power', labelEn: 'Fast Charging Output', labelBn: 'ফাস্ট চার্জিং আউটপুট' },
  'output ports': { canonical: 'output ports', labelEn: 'Output Ports', labelBn: 'আউটপুট পোর্ট' },
  'wireless charging': { canonical: 'wireless charging', labelEn: 'Wireless Charging', labelBn: 'ওয়্যারলেস চার্জিং' },
  'charging port': { canonical: 'charging port', labelEn: 'Charging Port', labelBn: 'চার্জিং পোর্ট' },
  connectivity: { canonical: 'connectivity', labelEn: 'Connectivity', labelBn: 'কানেক্টিভিটি' },
  'low latency': { canonical: 'low latency', labelEn: 'Low Latency / Gaming', labelBn: 'লো ল্যাটেন্সি / গেমিং' },
  microphones: { canonical: 'microphones', labelEn: 'Microphones', labelBn: 'মাইক্রোফোন' },
  'mic & assistant': { canonical: 'microphones', labelEn: 'Microphones & Assistant', labelBn: 'মাইক্রোফোন ও অ্যাসিস্ট্যান্ট' },
  'water resistance': { canonical: 'water resistance', labelEn: 'Water Resistance', labelBn: 'পানি প্রতিরোধী' },
  'ip rating': { canonical: 'water resistance', labelEn: 'Water Resistance', labelBn: 'পানি প্রতিরোধী' },
  waterproof: { canonical: 'water resistance', labelEn: 'Water Resistance', labelBn: 'পানি প্রতিরোধী' },
  display: { canonical: 'display', labelEn: 'Display Panel', labelBn: 'ডিসপ্লে প্যানেল' },
  'optics / lens': { canonical: 'lens type', labelEn: 'Optics / Lens', labelBn: 'অপটিক্স / লেন্স' },
  'lens type': { canonical: 'lens type', labelEn: 'Optics / Lens', labelBn: 'অপটিক্স / লেন্স' },
  'frame material': { canonical: 'build material', labelEn: 'Build / Frame Material', labelBn: 'বিল্ড / ফ্রেম ম্যাটেরিয়াল' },
  'build material': { canonical: 'build material', labelEn: 'Build / Frame Material', labelBn: 'বিল্ড / ফ্রেম ম্যাটেরিয়াল' },
  materials: { canonical: 'build material', labelEn: 'Build / Frame Material', labelBn: 'বিল্ড / ফ্রেম ম্যাটেরিয়াল' },
  'casing material': { canonical: 'build material', labelEn: 'Build / Casing Material', labelBn: 'বিল্ড / কেসিং ম্যাটেরিয়াল' },
  'safety materials': { canonical: 'build material', labelEn: 'Build / Safety Material', labelBn: 'বিল্ড / সেফটি ম্যাটেরিয়াল' },
  'strap & case material': { canonical: 'build material', labelEn: 'Strap & Case Material', labelBn: 'স্ট্র্যাপ ও কেস ম্যাটেরিয়াল' },
  calling: { canonical: 'bluetooth calling', labelEn: 'Bluetooth Calling', labelBn: 'ব্লুটুথ কলিং' },
  'bluetooth calling': { canonical: 'bluetooth calling', labelEn: 'Bluetooth Calling', labelBn: 'ব্লুটুথ কলিং' },
  'calling & gps': { canonical: 'calling & gps', labelEn: 'Calling & GPS', labelBn: 'কলিং ও GPS' },
  'built-in gps': { canonical: 'built-in gps', labelEn: 'Built-in GPS', labelBn: 'বিল্ট-ইন GPS' },
  'gps & sensors': { canonical: 'built-in gps', labelEn: 'GPS & Sensors', labelBn: 'GPS ও সেন্সর' },
  'gps & calling': { canonical: 'calling & gps', labelEn: 'Calling & GPS', labelBn: 'কলিং ও GPS' },
  weight: { canonical: 'weight', labelEn: 'Weight', labelBn: 'ওজন' },
  'in the box': { canonical: 'in the box', labelEn: 'In the Box', labelBn: 'বক্সে যা থাকছে' },
  style: { canonical: 'style', labelEn: 'Form Factor / Style', labelBn: 'ডিজাইন / স্টাইল' },
  chipset: { canonical: 'chipset', labelEn: 'Chipset / Processor', labelBn: 'চিপসেট / প্রসেসর' },
  processor: { canonical: 'chipset', labelEn: 'Chipset / Processor', labelBn: 'চিপসেট / প্রসেসর' },
};

export function classifySpecComponentGroup(canonicalKey: string): ComponentGroupId {
  const k = normalizeSpecKey(canonicalKey);
  if (
    /\banc\b/.test(k) ||
    k.includes('noise') ||
    k.includes('latency') ||
    /\bmic/.test(k)
  ) {
    return 'anc_calls';
  }
  if (
    k.includes('driver') ||
    k.includes('codec') ||
    k.includes('audio') ||
    k.includes('speaker') ||
    k.includes('sound')
  ) {
    return 'audio';
  }
  if (
    k.includes('display') ||
    k.includes('screen') ||
    k.includes('lens') ||
    k.includes('optic')
  ) {
    return 'display_optics';
  }
  if (
    k.includes('battery') ||
    k.includes('playback') ||
    k.includes('playtime') ||
    k.includes('capacity') ||
    k.includes('backup') ||
    k.includes('output') ||
    k.includes('watt') ||
    k.includes('charg') ||
    k.includes('magsafe') ||
    k.includes('port') ||
    k.includes('protocol')
  ) {
    return 'battery_power';
  }
  if (
    k.includes('connect') ||
    k.includes('bluetooth') ||
    k.includes('calling') ||
    k.includes('gps') ||
    k.includes('chip') ||
    k.includes('processor') ||
    k.includes('sensor') ||
    k.includes('control')
  ) {
    return 'connectivity_smart';
  }
  if (
    k.includes('water') ||
    k.includes('ip ') ||
    k.includes('ipx') ||
    k.includes('material') ||
    k.includes('frame') ||
    k.includes('strap') ||
    k.includes('casing') ||
    k.includes('build') ||
    k.includes('durabil') ||
    k.includes('weight') ||
    k.includes('safety') ||
    k.includes('protection')
  ) {
    return 'build_durability';
  }
  return 'box_other';
}

export function parseSpecMetric(canonicalKey: string, rawValue: string): ParsedMetric | null {
  const val = rawValue.trim();
  if (!val || val === '—' || val === '-' || /^none$/i.test(val)) return null;
  const k = normalizeSpecKey(canonicalKey);

  // 1. Noise Cancellation (dB — higher is better)
  if (k.includes('noise') || /\banc\b/.test(k)) {
    const dbMatch = val.match(/(\d+(?:\.\d+)?)\s*db/i);
    if (dbMatch) {
      return {
        value: Number(dbMatch[1]),
        unit: 'dB',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    if (/hybrid\s*anc|adaptive\s*anc/i.test(val)) {
      return { value: 40, unit: 'dB', higherIsBetter: true, showBar: true, showDelta: false };
    }
    if (/\banc\b/i.test(val)) {
      return { value: 30, unit: 'dB', higherIsBetter: true, showBar: true, showDelta: false };
    }
    if (/\benc\b/i.test(val)) {
      return { value: 15, higherIsBetter: true, showBar: false, showDelta: false };
    }
    return null;
  }

  // 2. Audio Driver (mm — higher is better; hybrid/xMEMS gets architectural bonus)
  if (k.includes('driver')) {
    const mmMatches = Array.from(val.matchAll(/(\d+(?:\.\d+)?)\s*mm/gi)).map((m) =>
      Number(m[1])
    );
    if (mmMatches.length > 0) {
      const primaryMm = Math.max(...mmMatches);
      const isHybrid = /xmems|balanced\s*armature|\bba\b|dual|planar/i.test(val);
      return {
        value: isHybrid ? Number((primaryMm + 1.5).toFixed(1)) : primaryMm,
        unit: 'mm',
        higherIsBetter: true,
        showBar: true,
        showDelta: !isHybrid,
      };
    }
    return null;
  }

  // 3. Low Latency (ms — LOWER is better)
  if (k.includes('latency')) {
    const msMatch = val.match(/(\d+(?:\.\d+)?)\s*ms/i);
    if (msMatch) {
      return {
        value: Number(msMatch[1]),
        unit: 'ms',
        higherIsBetter: false,
        showBar: true,
        showDelta: true,
      };
    }
    return null;
  }

  // 4. Microphones (count — higher is better)
  if (/\bmic/.test(k)) {
    const plusMatch = val.match(/(\d+)\s*\+\s*(\d+)\s*mic/i);
    if (plusMatch) {
      return {
        value: Number(plusMatch[1]) + Number(plusMatch[2]),
        unit: 'mic',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    const numMatch = val.match(/(\d+)\s*[-\s]?mic/i);
    if (numMatch) {
      return {
        value: Number(numMatch[1]),
        unit: 'mic',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    if (/quad/i.test(val)) return { value: 4, unit: 'mic', higherIsBetter: true, showBar: true, showDelta: true };
    if (/dual/i.test(val)) return { value: 2, unit: 'mic', higherIsBetter: true, showBar: true, showDelta: true };
    return null;
  }

  // 5. Battery Capacity (mAh — higher is better)
  if (k.includes('capacity')) {
    const mahMatch = val.match(/(\d[\d,]*)\s*mah/i);
    if (mahMatch) {
      return {
        value: Number(mahMatch[1].replace(/,/g, '')),
        unit: 'mAh',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    return null;
  }

  // 6. Output Power / Fast Charging (W — higher is better)
  if (k.includes('output') || k.includes('watt') || k.includes('power')) {
    const wMatches = Array.from(val.matchAll(/(\d+(?:\.\d+)?)\s*w\b/gi)).map((m) =>
      Number(m[1])
    );
    if (wMatches.length > 0) {
      return {
        value: Math.max(...wMatches),
        unit: 'W',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    return null;
  }

  // 7. Battery Playtime / Days (higher is better)
  if (k.includes('playback') || k.includes('playtime') || k.includes('battery')) {
    const dayMatch = val.match(/(\d+(?:\.\d+)?)\s*(?:days?|d\b)/i);
    if (dayMatch) {
      return {
        value: Number(dayMatch[1]),
        unit: 'd',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    const hrMatch = val.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h\b)/i);
    if (hrMatch) {
      return {
        value: Number(hrMatch[1]),
        unit: 'H',
        higherIsBetter: true,
        showBar: true,
        showDelta: true,
      };
    }
    return null;
  }

  // 8. Connectivity / Bluetooth Version (higher is better)
  if (k.includes('connect') || k.includes('bluetooth')) {
    const btMatch = val.match(/(?:bluetooth|bt)\s*(\d+(?:\.\d+)?)/i);
    if (btMatch) {
      const base = Number(btMatch[1]);
      const hasMultipoint = /multipoint|dual[-\s]?device|dual\s*connection/i.test(val);
      return {
        value: hasMultipoint ? Number((base + 0.05).toFixed(2)) : base,
        unit: 'BT',
        higherIsBetter: true,
        showBar: false,
        showDelta: false,
      };
    }
    return null;
  }

  // 9. Audio Codec Tier (higher is better)
  if (k.includes('codec')) {
    if (/ldac|lhdc|aptx\s*lossless/i.test(val)) {
      return { value: 95, higherIsBetter: true, showBar: true, showDelta: false };
    }
    if (/aptx\s*adaptive|hi-?res/i.test(val)) {
      return { value: 85, higherIsBetter: true, showBar: true, showDelta: false };
    }
    if (/aptx/i.test(val)) {
      return { value: 75, higherIsBetter: true, showBar: true, showDelta: false };
    }
    if (/aac/i.test(val)) {
      return { value: 60, higherIsBetter: true, showBar: true, showDelta: false };
    }
    if (/sbc/i.test(val)) {
      return { value: 45, higherIsBetter: true, showBar: true, showDelta: false };
    }
    return null;
  }

  // 10. Water / Dust Resistance Tier (higher is better)
  if (k.includes('water') || /\bip\b/.test(k)) {
    if (/5\s*atm|ip68/i.test(val)) return { value: 80, higherIsBetter: true, showBar: true, showDelta: false };
    if (/3\s*atm/i.test(val)) return { value: 72, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ip67|ipx7/i.test(val)) return { value: 70, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ip66|ipx6/i.test(val)) return { value: 62, higherIsBetter: true, showBar: true, showDelta: false };
    if (/2\s*atm/i.test(val)) return { value: 58, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ip55/i.test(val)) return { value: 55, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ipx5/i.test(val)) return { value: 50, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ip54/i.test(val)) return { value: 45, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ipx4/i.test(val)) return { value: 40, higherIsBetter: true, showBar: true, showDelta: false };
    return null;
  }

  // 11. Display / Optics Tier (higher is better)
  if (k.includes('display') || k.includes('lens') || k.includes('optic')) {
    if (/micro-?oled/i.test(val)) return { value: 100, higherIsBetter: true, showBar: true, showDelta: false };
    if (/amoled/i.test(val)) return { value: 90, higherIsBetter: true, showBar: true, showDelta: false };
    if (/oled/i.test(val)) return { value: 84, higherIsBetter: true, showBar: true, showDelta: false };
    if (/polarized\s*uv400|polarized/i.test(val)) return { value: 85, higherIsBetter: true, showBar: true, showDelta: false };
    if (/ips/i.test(val)) return { value: 65, higherIsBetter: true, showBar: true, showDelta: false };
    if (/lcd|tft/i.test(val)) return { value: 55, higherIsBetter: true, showBar: true, showDelta: false };
    return null;
  }

  // 12. Weight (grams — LOWER is better for comfort/portability)
  if (k.includes('weight')) {
    const gMatch = val.match(/(\d+(?:\.\d+)?)\s*g\b/i);
    if (gMatch) {
      return {
        value: Number(gMatch[1]),
        unit: 'g',
        higherIsBetter: false,
        showBar: true,
        showDelta: true,
      };
    }
    return null;
  }

  return null;
}

export function parseWarrantyMonths(warranty?: string): number | null {
  const w = (warranty ?? '').trim();
  if (!w || /no\s*warranty/i.test(w)) return 0;
  const yr = w.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i);
  if (yr) return Number(yr[1]) * 12;
  const mo = w.match(/(\d+(?:\.\d+)?)\s*(?:months?|mos?)/i);
  if (mo) return Number(mo[1]);
  const day = w.match(/(\d+)\s*days?/i);
  if (day) return Number((Number(day[1]) / 30).toFixed(2));
  return null;
}

function formatDeltaLabel(
  diff: number,
  unit: string | undefined,
  isBangla: boolean
): string {
  const sign = diff > 0 ? '+' : '-';
  const absVal = Math.abs(diff);
  const rounded = Number.isInteger(absVal) ? absVal : Number(absVal.toFixed(1));
  if (unit === '৳') {
    return `${sign}${formatPrice(Math.round(absVal), isBangla)}`;
  }
  const numStr = formatNumberLocalized(
    rounded >= 1000 ? rounded.toLocaleString('en-US') : String(rounded),
    isBangla
  );
  return unit ? `${sign}${numStr}${unit === 'd' ? (isBangla ? ' দিন' : 'd') : unit}` : `${sign}${numStr}`;
}

function finalizeRow(
  id: string,
  groupId: ComponentGroupId,
  labelEn: string,
  labelBn: string,
  rawEntries: {
    rawValue: string;
    displayValue: string;
    metric: ParsedMetric | null;
    swatches?: CompareSwatchItem[];
  }[],
  baselineIndex: number,
  isBangla: boolean,
  isCoreMetric = false
): CompareComponentRow {
  const firstMetric = rawEntries.find((e) => e.metric !== null)?.metric ?? null;
  const higherIsBetter = firstMetric ? firstMetric.higherIsBetter : null;
  const showBar = Boolean(firstMetric?.showBar);
  const showDelta = Boolean(firstMetric?.showDelta);
  const unit = firstMetric?.unit;

  const numericValues = rawEntries.map((e) => e.metric?.value ?? null);
  const validNums = numericValues.filter((n): n is number => n !== null);
  const maxNum = validNums.length > 0 ? Math.max(...validNums) : null;
  const minNum = validNums.length > 0 ? Math.min(...validNums) : null;

  // Determine clear winner indices (only when >= 2 products have values and they are NOT all tied)
  const winnerIndices: number[] = [];
  if (
    higherIsBetter !== null &&
    validNums.length >= 2 &&
    maxNum !== null &&
    minNum !== null &&
    maxNum !== minNum
  ) {
    const target = higherIsBetter ? maxNum : minNum;
    numericValues.forEach((n, idx) => {
      if (n !== null && n === target) {
        winnerIndices.push(idx);
      }
    });
  }

  // Detect differences across displayed values (case-insensitive)
  const normalizedValues = rawEntries.map((e) => e.rawValue.trim().toLowerCase());
  const hasDifference =
    rawEntries.length >= 2 && new Set(normalizedValues).size > 1;

  const baselineNum =
    baselineIndex >= 0 && baselineIndex < numericValues.length
      ? numericValues[baselineIndex]
      : null;

  const values: CompareCell[] = rawEntries.map((entry, idx) => {
    const n = entry.metric?.value ?? null;
    const isMissing = !entry.rawValue.trim() || entry.rawValue.trim() === '—';

    let barPercent: number | null = null;
    if (showBar && n !== null && maxNum !== null && maxNum > 0) {
      if (higherIsBetter) {
        barPercent = Math.max(14, Math.min(100, Math.round((n / maxNum) * 100)));
      } else if (minNum !== null && minNum > 0) {
        // Lower-is-better: best (lowest) gets 100%, higher values scale down cleanly
        barPercent = Math.max(18, Math.min(100, Math.round((minNum / n) * 100)));
      }
    }

    let deltaFromBaseline: string | null = null;
    let deltaPositive: boolean | null = null;
    if (
      showDelta &&
      idx !== baselineIndex &&
      n !== null &&
      baselineNum !== null &&
      n !== baselineNum &&
      higherIsBetter !== null
    ) {
      const diff = n - baselineNum;
      deltaFromBaseline = formatDeltaLabel(diff, unit, isBangla);
      deltaPositive = higherIsBetter ? diff > 0 : diff < 0;
    }

    return {
      rawValue: entry.rawValue,
      displayValue: entry.displayValue,
      numericValue: n,
      barPercent,
      deltaFromBaseline,
      deltaPositive,
      isWinner: winnerIndices.includes(idx),
      isMissing,
      swatches: entry.swatches,
    };
  });

  return {
    id,
    groupId,
    labelEn,
    labelBn,
    higherIsBetter,
    hasDifference,
    winnerIndices,
    values,
    isCoreMetric,
  };
}

/**
 * Builds the complete component-by-component comparison matrix for 1 to 4 live Firestore
 * products, computing per-component winners, baseline deltas, visual metric bars,
 * category-aware component groups, and overall/value scorecards.
 *
 * Strictly preserves Miles TECH rules:
 * - Customer selling price (`getCustomerDisplayPrice`) ONLY (never admin cost/profit)
 * - NO `Delivery` row
 * - Zero Demo Data (100% derived from passed live Firestore products)
 */
export function buildComponentCompareMatrix(
  products: Product[],
  isBangla: boolean,
  baselineIndex = 0
): CompareMatrixResult {
  const safeProducts = products.slice(0, MAX_COMPARE_ITEMS);
  const safeBaseline =
    safeProducts.length > 0
      ? Math.max(0, Math.min(baselineIndex, safeProducts.length - 1))
      : 0;

  if (safeProducts.length === 0) {
    return {
      products: [],
      groups: [],
      totalWinsByProduct: [],
      overallLeaderIndex: null,
      bestValueIndex: null,
      bestRatedIndex: null,
      differenceRowCount: 0,
      totalRowCount: 0,
    };
  }

  const groupRowsMap = new Map<ComponentGroupId, CompareComponentRow[]>();
  const pushRow = (row: CompareComponentRow) => {
    const list = groupRowsMap.get(row.groupId) ?? [];
    list.push(row);
    groupRowsMap.set(row.groupId, list);
  };

  // --- 1. Pricing, Rating & Status Component Group (NO Delivery Row!) ---
  const prices = safeProducts.map((p) => getCustomerDisplayPrice(p));
  pushRow(
    finalizeRow(
      'core:price',
      'pricing_value',
      'Selling Price',
      'বিক্রয় মূল্য',
      safeProducts.map((_, i) => ({
        rawValue: String(prices[i]),
        displayValue: formatPrice(prices[i], isBangla),
        metric:
          prices[i] > 0
            ? {
                value: prices[i],
                unit: '৳',
                higherIsBetter: false,
                showBar: true,
                showDelta: true,
              }
            : null,
      })),
      safeBaseline,
      isBangla,
      true
    )
  );

  // Discount row (only if at least one compared product has a discount)
  if (safeProducts.some((p) => p.discountPercent > 0)) {
    pushRow(
      finalizeRow(
        'core:discount',
        'pricing_value',
        'Discount Savings',
        'ডিসকাউন্ট ছাড়',
        safeProducts.map((p) => ({
          rawValue: p.discountPercent > 0 ? `${p.discountPercent}%` : '—',
          displayValue:
            p.discountPercent > 0
              ? `${formatNumberLocalized(p.discountPercent, isBangla)}% OFF`
              : '—',
          metric:
            p.discountPercent > 0
              ? {
                  value: p.discountPercent,
                  unit: '%',
                  higherIsBetter: true,
                  showBar: true,
                  showDelta: true,
                }
              : null,
        })),
        safeBaseline,
        isBangla
      )
    );
  }

  // Availability row
  pushRow(
    finalizeRow(
      'core:availability',
      'pricing_value',
      'Availability',
      'প্রাপ্যতা',
      safeProducts.map((p) => {
        const ok = isProductInStock(p);
        const label = ok
          ? isBangla
            ? 'স্টকে আছে'
            : 'In Stock'
          : p.isPreOrder
            ? isBangla
              ? 'প্রি-অর্ডার'
              : 'Pre-Order'
            : isBangla
              ? 'স্টক শেষ'
              : 'Out of Stock';
        return {
          rawValue: ok ? 'In Stock' : p.isPreOrder ? 'Pre-Order' : 'Out of Stock',
          displayValue: label,
          metric: {
            value: ok ? 2 : p.isPreOrder ? 1 : 0,
            higherIsBetter: true,
            showBar: false,
            showDelta: false,
          },
        };
      }),
      safeBaseline,
      isBangla,
      true
    )
  );

  // Rating row
  pushRow(
    finalizeRow(
      'core:rating',
      'pricing_value',
      'Customer Rating',
      'কাস্টমার রেটিং',
      safeProducts.map((p) => ({
        rawValue: p.ratingAvg.toFixed(1),
        displayValue: `${formatNumberLocalized(p.ratingAvg.toFixed(1), isBangla)} ★`,
        metric: {
          value: Number(p.ratingAvg.toFixed(1)),
          unit: '★',
          higherIsBetter: true,
          showBar: true,
          showDelta: true,
        },
      })),
      safeBaseline,
      isBangla,
      true
    )
  );

  // Official Warranty row
  pushRow(
    finalizeRow(
      'core:warranty',
      'pricing_value',
      'Official Warranty',
      'অফিশিয়াল ওয়ারেন্টি',
      safeProducts.map((p) => {
        const months = parseWarrantyMonths(p.warranty);
        return {
          rawValue: p.warranty || '—',
          displayValue: p.warranty || '—',
          metric:
            months !== null
              ? {
                  value: months,
                  unit: 'mo',
                  higherIsBetter: true,
                  showBar: true,
                  showDelta: true,
                }
              : null,
        };
      }),
      safeBaseline,
      isBangla,
      true
    )
  );

  // Color Variants row
  if (safeProducts.some((p) => p.variants.length > 0)) {
    pushRow(
      finalizeRow(
        'core:colors',
        'pricing_value',
        'Available Colors',
        'উপলব্ধ রঙসমূহ',
        safeProducts.map((p) => {
          const count = p.variants.length;
          return {
            rawValue: p.variants.map((v) => v.name).join(', ') || '—',
            displayValue:
              count > 0
                ? isBangla
                  ? `${formatNumberLocalized(count, true)}টি রঙ`
                  : `${count} ${count === 1 ? 'Color' : 'Colors'}`
                : '—',
            metric:
              count > 0
                ? {
                    value: count,
                    higherIsBetter: true,
                    showBar: false,
                    showDelta: false,
                  }
                : null,
            swatches: p.variants.map((v) => ({
              name: v.name,
              colorHex: v.colorHex,
            })),
          };
        }),
        safeBaseline,
        isBangla
      )
    );
  }

  // --- 2. Dynamic Hardware Spec Components Grouped by Subsystem ---
  const specOrder: {
    canonical: string;
    labelEn: string;
    labelBn: string;
    groupId: ComponentGroupId;
  }[] = [];
  const seenCanonical = new Set<string>();

  const perProductSpecMap = safeProducts.map((prod) => {
    const map = new Map<string, { raw: string; display: string }>();
    getNormalizedProductSpecs(prod).forEach((sp) => {
      const norm = normalizeSpecKey(sp.key);
      // Exclude warranty (already in Pricing/Status) & any delivery row
      if (norm === 'warranty' || norm.includes('delivery')) return;

      const alias = SPEC_KEY_ALIASES[norm];
      const canonical = alias?.canonical ?? norm;
      const labelEn = alias?.labelEn ?? sp.key;
      const labelBn = alias?.labelBn ?? sp.key;

      if (!seenCanonical.has(canonical)) {
        seenCanonical.add(canonical);
        specOrder.push({
          canonical,
          labelEn,
          labelBn,
          groupId: classifySpecComponentGroup(canonical),
        });
      }

      if (!map.has(canonical)) {
        map.set(canonical, {
          raw: sp.value,
          display: isBangla && sp.valueBn ? sp.valueBn : sp.value,
        });
      }
    });
    return map;
  });

  for (const spec of specOrder) {
    pushRow(
      finalizeRow(
        `spec:${spec.canonical}`,
        spec.groupId,
        spec.labelEn,
        spec.labelBn,
        perProductSpecMap.map((m) => {
          const hit = m.get(spec.canonical);
          const raw = hit?.raw ?? '—';
          const display = hit?.display ?? '—';
          return {
            rawValue: raw,
            displayValue: display,
            metric: hit ? parseSpecMetric(spec.canonical, raw) : null,
          };
        }),
        safeBaseline,
        isBangla
      )
    );
  }

  // --- 3. Assemble Ordered Component Groups & Per-Component Win Tallies ---
  const totalWinsByProduct = safeProducts.map(() => 0);
  let totalRowCount = 0;
  let differenceRowCount = 0;

  const groups: CompareComponentGroup[] = [];

  for (const meta of COMPONENT_GROUP_ORDER) {
    const rows = groupRowsMap.get(meta.id);
    if (!rows || rows.length === 0) continue;

    const groupWinsByProduct = safeProducts.map(() => 0);
    for (const row of rows) {
      totalRowCount++;
      if (row.hasDifference) differenceRowCount++;
      for (const winnerIdx of row.winnerIndices) {
        groupWinsByProduct[winnerIdx] = (groupWinsByProduct[winnerIdx] ?? 0) + 1;
        totalWinsByProduct[winnerIdx] = (totalWinsByProduct[winnerIdx] ?? 0) + 1;
      }
    }

    const maxGroupWin = Math.max(...groupWinsByProduct);
    const groupLeaderIndices: number[] = [];
    if (safeProducts.length >= 2 && maxGroupWin > 0) {
      groupWinsByProduct.forEach((w, idx) => {
        if (w === maxGroupWin) groupLeaderIndices.push(idx);
      });
    }

    groups.push({
      ...meta,
      rows,
      groupWinsByProduct,
      groupLeaderIndices,
    });
  }

  // Overall scorecard badges
  let overallLeaderIndex: number | null = null;
  if (safeProducts.length >= 2) {
    const maxWins = Math.max(...totalWinsByProduct);
    if (maxWins > 0) {
      const leaders = totalWinsByProduct
        .map((w, i) => ({ w, i }))
        .filter((x) => x.w === maxWins);
      if (leaders.length === 1) {
        overallLeaderIndex = leaders[0].i;
      }
    }
  }

  let bestValueIndex: number | null = null;
  const validPrices = prices.filter((p) => p > 0);
  if (safeProducts.length >= 2 && validPrices.length >= 2) {
    const minP = Math.min(...validPrices);
    const maxP = Math.max(...validPrices);
    if (minP < maxP) {
      const idx = prices.indexOf(minP);
      if (idx >= 0) bestValueIndex = idx;
    }
  }

  let bestRatedIndex: number | null = null;
  if (safeProducts.length >= 2) {
    const ratings = safeProducts.map((p) => p.ratingAvg);
    const maxR = Math.max(...ratings);
    const minR = Math.min(...ratings);
    if (maxR > minR) {
      bestRatedIndex = ratings.indexOf(maxR);
    }
  }

  return {
    products: safeProducts,
    groups,
    totalWinsByProduct,
    overallLeaderIndex,
    bestValueIndex,
    bestRatedIndex,
    differenceRowCount,
    totalRowCount,
  };
}
