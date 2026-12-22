import type { Product, ProductSpecItem, ProductVariant } from '../types/models';
import {
  buildSearchKeywords,
  generateVariantSku,
} from './productEditorUtils';
import {
  calculateQcyUsdToBdtPricing,
  DEFAULT_QCY_PRICING_CONFIG,
  PRIORITY_QCY_BLUEPRINTS,
  type QcyImportDraft,
  type QcyPricingConfig,
} from './qcySyncUtils';
import {
  ALLOWED_ACCESSORY_CATEGORIES,
  findDuplicateProduct,
  normalizeDuplicateTitle,
  type AllowedAccessoryCategoryId,
  type DuplicateMatchResult,
} from './taobaoImporterUtils';
import { sanitizeProductVariants } from './variantUtils';

export type MultiBrandPresetType =
  | 'earbuds_16plus'
  | 'smartglasses'
  | 'wearables'
  | 'powerbanks';

interface CuratedMultiBrandItem {
  handle: string;
  sourceKey?: string;
  sourceUrl: string;
  categoryId: AllowedAccessoryCategoryId;
  brand: string;
  title: string;
  titleBn: string;
  sku: string;
  isPriorityModel: boolean;
  priorityBadge?: string;
  sourceUsd: number;
  compareUsd?: number;
  imageUrl: string;
  galleryUrls?: string[];
  description: string;
  warranty: string;
  variants: {
    name: string;
    colorHex: string;
    skuSuffix: string;
    priceUsd?: number;
    imageUrl?: string;
  }[];
  specs: ProductSpecItem[];
}

// 4 Guaranteed QCY Flagship models mapped identically to qcySyncUtils sourceKeys (zero duplicates!)
const QCY_CORE_MODELS: CuratedMultiBrandItem[] = PRIORITY_QCY_BLUEPRINTS.map(
  (bp) => ({
    handle: bp.canonicalHandle,
    sourceKey: `qcy:${bp.canonicalHandle}`,
    sourceUrl: `https://www.qcy.com/products/${bp.canonicalHandle}`,
    categoryId: 'audio',
    brand: 'QCY',
    title: bp.canonicalTitle,
    titleBn: bp.canonicalTitleBn,
    sku: bp.defaultSku,
    isPriorityModel: true,
    priorityBadge: bp.badge,
    sourceUsd: bp.defaultUsd,
    compareUsd: bp.defaultCompareUsd,
    imageUrl: bp.fallbackImageUrl,
    galleryUrls: bp.fallbackGalleryUrls,
    description: bp.fallbackDescription,
    warranty: '6 Months Official Warranty',
    variants: bp.fallbackVariants,
    specs: bp.completeSpecs,
  })
);

// 13 High-Review Multi-Brand Wireless Earbuds (17 Earbuds Total with 4 QCY Flagships)
const OTHER_BRAND_EARBUDS: CuratedMultiBrandItem[] = [
  // ================= SOUNDPEATS (3) =================
  {
    handle: 'soundpeats-t3-pro-anc',
    sourceUrl: 'https://www.soundpeats.com',
    categoryId: 'audio',
    brand: 'SoundPEATS',
    title: 'SoundPEATS T3 Pro ANC',
    titleBn: 'সাউন্ডপিটস T3 প্রো ANC',
    sku: 'SP-T3PRO-BLK',
    isPriorityModel: false,
    priorityBadge: 'Value ANC',
    sourceUsd: 11.5,
    compareUsd: 16.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-01-500x500.webp',
    description:
      'SoundPEATS T3 Pro ANC true wireless earbuds with 35dB Active Noise Cancellation, 12mm dynamic drivers, Bluetooth 5.4 multipoint pairing, 4-mic AI ENC, 80ms game mode, and 28H total battery.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-01-500x500.webp',
      },
      {
        name: 'Arctic White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-white-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '35dB Active ANC + Transparency', isHighlight: true },
      { key: 'Driver', value: '12mm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Multipoint)', isHighlight: true },
      { key: 'Total Playtime', value: '28H Total Playtime', isHighlight: true },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Low Latency', value: '80ms Game Mode', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'soundpeats-capsule3-pro-plus',
    sourceUrl: 'https://www.soundpeats.com',
    categoryId: 'audio',
    brand: 'SoundPEATS',
    title: 'SoundPEATS Capsule3 Pro+ (LDAC + xMEMS)',
    titleBn: 'সাউন্ডপিটস ক্যাপসুল৩ প্রো+ (LDAC + xMEMS)',
    sku: 'SP-CAP3PP-BLK',
    isPriorityModel: true,
    priorityBadge: 'Audiophile • xMEMS',
    sourceUsd: 46.5,
    compareUsd: 59.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/capsule3-pro-plus/capsule3-pro-plus-01-500x500.webp',
    description:
      'Flagship SoundPEATS Capsule3 Pro+ pairing xMEMS solid-state tweeter + 12mm dynamic driver, Hi-Res LDAC, 45dB AI Adaptive Hybrid ANC, 6-mic ENC, Bluetooth 5.3, and 43H playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Matte Black / Gold', colorHex: '#141419', skuSuffix: 'BLKG' },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '45dB AI Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: 'xMEMS Solid-State + 12mm Dynamic', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC / SBC', isHighlight: true },
      { key: 'Total Playtime', value: '43H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Microphones', value: '6-Mic AI Call ENC', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'soundpeats-air4-pro',
    sourceUrl: 'https://www.soundpeats.com',
    categoryId: 'audio',
    brand: 'SoundPEATS',
    title: 'SoundPEATS Air4 Pro Adaptive ANC',
    titleBn: 'সাউন্ডপিটস এয়ার৪ প্রো অ্যাডাপ্টিভ ANC',
    sku: 'SP-AIR4PRO-BLK',
    isPriorityModel: false,
    priorityBadge: 'Snapdragon Sound',
    sourceUsd: 33.5,
    compareUsd: 44.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-black-500x500.webp',
    description:
      'Qualcomm Snapdragon Sound earbuds featuring aptX Lossless audio, 13mm dynamic drivers, 45dB Adaptive Hybrid ANC, 6-mic aptX Voice clear calls, in-ear detection, and 26H total playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-black-500x500.webp',
      },
      {
        name: 'Pearl White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-white-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '45dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Audio Codec', value: 'aptX Lossless / aptX Adaptive / AAC', isHighlight: true },
      { key: 'Driver', value: '13mm Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '26H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Low Latency', value: '88ms Gaming Mode', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },

  // ================= ANKER SOUNDCORE (3) =================
  {
    handle: 'soundcore-r50i-nc',
    sourceUrl: 'https://www.soundcore.com',
    categoryId: 'audio',
    brand: 'Soundcore',
    title: 'Soundcore R50i NC',
    titleBn: 'সাউন্ডকোর R50i NC',
    sku: 'ANK-R50INC-BLK',
    isPriorityModel: true,
    priorityBadge: 'BD Bestseller',
    sourceUsd: 17.5,
    compareUsd: 24.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-black-01-500x500.webp',
    description:
      'Anker Soundcore R50i NC with up to 42dB Adaptive ANC, punchy 10mm BassUp drivers, 2-in-1 charging case with built-in phone stand, 45H playtime, 4-mic AI calls, and IP54 durability.',
    warranty: '18 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-black-01-500x500.webp',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-white-01-500x500.webp',
      },
      {
        name: 'Navy Blue',
        colorHex: '#1E3A8A',
        skuSuffix: 'BLU',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-blue-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '42dB Adaptive ANC', isHighlight: true },
      { key: 'Driver', value: '10mm BassUp Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '45H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Multipoint)', isHighlight: true },
      { key: 'Water Resistance', value: 'IP54', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Extra Feature', value: '2-in-1 Case Phone Stand', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'soundcore-liberty-4-nc',
    sourceUrl: 'https://www.soundcore.com',
    categoryId: 'audio',
    brand: 'Soundcore',
    title: 'Soundcore Liberty 4 NC',
    titleBn: 'সাউন্ডকোর লিবার্টি ৪ NC',
    sku: 'ANK-L4NC-NVY',
    isPriorityModel: true,
    priorityBadge: 'High Margin • Top Rated',
    sourceUsd: 52.0,
    compareUsd: 79.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-navy-blue-500x500.webp',
    description:
      'Anker Soundcore Liberty 4 NC featuring Adaptive ANC 2.0 (98.5% noise reduction), 11mm custom-tuned Hi-Res LDAC drivers, 50H battery with wireless charging, 6-mic AI calls, and Bluetooth 5.3.',
    warranty: '18 Months Official Warranty',
    variants: [
      {
        name: 'Navy Blue',
        colorHex: '#1E3A8A',
        skuSuffix: 'NVY',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-navy-blue-500x500.webp',
      },
      {
        name: 'Velvet Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-black-500x500.webp',
      },
      {
        name: 'Clear White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-white-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '98.5% Adaptive ANC 2.0 (50dB)', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC / SBC', isHighlight: true },
      { key: 'Driver', value: '11mm Custom Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '50H Total Playtime (Wireless Qi)', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Microphones', value: '6-Mic AI Clear Calls', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'soundcore-p40i',
    sourceUrl: 'https://www.soundcore.com',
    categoryId: 'audio',
    brand: 'Soundcore',
    title: 'Soundcore P40i Adaptive ANC',
    titleBn: 'সাউন্ডকোর P40i অ্যাডাপ্টিভ ANC',
    sku: 'ANK-P40I-BLK',
    isPriorityModel: false,
    priorityBadge: '60H Battery',
    sourceUsd: 39.0,
    compareUsd: 54.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-black-500x500.webp',
    description:
      'Anker Soundcore P40i delivering up to 60H massive playtime, Smart Adaptive ANC, 11mm BassUp drivers, 6-mic AI calls, wireless charging case with built-in phone stand, and IPX5.',
    warranty: '18 Months Official Warranty',
    variants: [
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-black-500x500.webp',
      },
      {
        name: 'Oat White',
        colorHex: '#F5EFE6',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '45dB Smart Adaptive ANC', isHighlight: true },
      { key: 'Total Playtime', value: '60H Total Playtime (Wireless Qi)', isHighlight: true },
      { key: 'Driver', value: '11mm BassUp Composite Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },

  // ================= BASEUS (2) =================
  {
    handle: 'baseus-bowie-ma10-pro',
    sourceUrl: 'https://www.baseus.com',
    categoryId: 'audio',
    brand: 'Baseus',
    title: 'Baseus Bowie MA10 Pro',
    titleBn: 'বেসিউস বাউই MA10 প্রো',
    sku: 'BAS-MA10PRO-BLK',
    isPriorityModel: false,
    priorityBadge: '140H Endurance',
    sourceUsd: 29.5,
    compareUsd: 39.99,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_Bowie_MA10_TWS_Wireless_Earbuds_1.jpg?v=1682647706',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_Bowie_MA10_TWS_Wireless_Earbuds_2.jpg?v=1682647705',
    ],
    description:
      'Rugged Baseus Bowie MA10 Pro workout earbuds featuring -48dB Hybrid ANC, ultra-long 140H battery case with wireless charging, IPX6 waterproof armor, 38ms low-latency mode, and Bluetooth 5.3.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Cosmic Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_Bowie_MA10_TWS_Wireless_Earbuds_1.jpg?v=1682647706',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '48dB Hybrid ANC', isHighlight: true },
      { key: 'Total Playtime', value: '140H Ultra-Endurance Case', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX6 Waterproof', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: true },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Low Latency', value: '38ms Low Latency', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'baseus-bowie-ez10-mini',
    sourceUrl: 'https://www.baseus.com',
    categoryId: 'audio',
    brand: 'Baseus',
    title: 'Baseus Bowie EZ10 Mini',
    titleBn: 'বেসিউস বাউই EZ10 মিনি',
    sku: 'BAS-EZ10-BLK',
    isPriorityModel: false,
    priorityBadge: 'Ultra Budget',
    sourceUsd: 13.5,
    compareUsd: 19.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/baseus/bowie-ez10/bowie-ez10-500x500.webp',
    description:
      'Compact lidless magnetic Baseus Bowie EZ10 Mini TWS earbuds with 10mm PU+PET dynamic drivers, Bluetooth 5.3, 25H playtime, 60ms low-latency gaming mode, and Baseus Flash Charge.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Cluster Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/baseus/bowie-ez10/bowie-ez10-500x500.webp',
      },
    ],
    specs: [
      { key: 'Driver', value: '10mm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Total Playtime', value: '25H Total Playtime', isHighlight: true },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Low Latency', value: '60ms Gaming Mode', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Style', value: 'True Wireless Mini TWS', isHighlight: false },
    ],
  },

  // ================= CMF / NOTHING (1) =================
  {
    handle: 'cmf-buds-pro-2',
    sourceUrl: 'https://cmf.tech',
    categoryId: 'audio',
    brand: 'CMF',
    title: 'CMF Buds Pro 2 (Smart Dial + LDAC)',
    titleBn: 'CMF বাডস প্রো ২ (স্মার্ট ডায়াল + LDAC)',
    sku: 'CMF-BUDSPRO2-ORN',
    isPriorityModel: true,
    priorityBadge: 'High Demand • Smart Dial',
    sourceUsd: 38.0,
    compareUsd: 54.0,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-02-500x500.webp',
    description:
      'CMF by Nothing Buds Pro 2 with customizable rotary Smart Dial charging case, Dual Drivers (11mm bass + 6mm micro-planar tweeter), LDAC Hi-Res Audio, 50dB Hybrid ANC, 43H battery, and IP55 rating.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Orange',
        colorHex: '#EA580C',
        skuSuffix: 'ORN',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-02-500x500.webp',
      },
      {
        name: 'Dark Grey',
        colorHex: '#334155',
        skuSuffix: 'GRY',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-01-500x500.webp',
      },
      {
        name: 'Blue',
        colorHex: '#1E3A8A',
        skuSuffix: 'BLU',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-03-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '50dB Smart Adaptive ANC', isHighlight: true },
      { key: 'Driver', value: '11mm Bass + 6mm Micro-Planar Dual', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC / SBC', isHighlight: true },
      { key: 'Total Playtime', value: '43H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Dual Connection)', isHighlight: false },
      { key: 'Water Resistance', value: 'IP55 Dust & Splash Proof', isHighlight: false },
      { key: 'Control', value: 'Customizable Case Smart Dial', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },

  // ================= EDIFIER (2) =================
  {
    handle: 'edifier-x5-pro-anc',
    sourceUrl: 'https://www.edifier.com',
    categoryId: 'audio',
    brand: 'Edifier',
    title: 'Edifier X5 Pro ANC',
    titleBn: 'এডিফায়ার X5 প্রো ANC',
    sku: 'EDI-X5PRO-BLK',
    isPriorityModel: false,
    priorityBadge: 'Studio Tuning',
    sourceUsd: 26.0,
    compareUsd: 35.0,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/x5-pro/x5-pro-black-02-500x500.webp',
    description:
      'Edifier X5 Pro Hybrid ANC wireless earbuds built with 10mm titanium-coated diaphragm drivers, Bluetooth 5.3, AI call noise cancellation, 31H total playback, and IP55 weather protection.',
    warranty: '1 Year Brand Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/x5-pro/x5-pro-black-02-500x500.webp',
      },
      {
        name: 'Ivory White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/x5-pro/x5-pro-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '40dB Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: '10mm Titanium-Coated Dynamic', isHighlight: true },
      { key: 'Total Playtime', value: '31H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Water Resistance', value: 'IP55', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'edifier-neobuds-pro-2',
    sourceUrl: 'https://www.edifier.com',
    categoryId: 'audio',
    brand: 'Edifier',
    title: 'Edifier NeoBuds Pro 2',
    titleBn: 'এডিফায়ার নিওবাডস প্রো ২',
    sku: 'EDI-NBP2-BLK',
    isPriorityModel: true,
    priorityBadge: 'Flagship Hi-Res',
    sourceUsd: 98.0,
    compareUsd: 129.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/neobuds-pro-2/neobuds-pro-2-01-500x500.webp',
    description:
      'Audiophile flagship Edifier NeoBuds Pro 2 combining Knowles Balanced Armature + 10mm Dynamic drivers, -50dB Wide-Band Multi-Channel ANC, LDAC / LHDC 5.0 Hi-Res Wireless, spatial audio head-tracking, and IP54 build.',
    warranty: '1 Year Brand Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/neobuds-pro-2/neobuds-pro-2-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '50dB Wide-Band Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: 'Knowles BA + 10mm Dynamic Hybrid', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / LHDC 5.0 / Hi-Res Audio', isHighlight: true },
      { key: 'Total Playtime', value: '22H Total Playtime (Fast Charge)', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: false },
      { key: 'Water Resistance', value: 'IP54', isHighlight: false },
      { key: 'Microphones', value: '4+4 Mic AI Clear Calls', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },

  // ================= MOONDROP / HAYLOU (2) =================
  {
    handle: 'moondrop-space-travel-anc',
    sourceUrl: 'https://shenzhenaudio.com',
    categoryId: 'audio',
    brand: 'Moondrop',
    title: 'Moondrop Space Travel ANC',
    titleBn: 'মুনড্রপ স্পেস ট্র্যাভেল ANC',
    sku: 'MND-STANC-BLK',
    isPriorityModel: false,
    priorityBadge: 'Audiophile Tuning',
    sourceUsd: 21.5,
    compareUsd: 29.99,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/1_ca4e1832-fd30-4d5c-9fd2-4db562996c08.png?v=1751448278',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/x2_cd813e55-517a-4ce9-8550-388b831d417f.png?v=1752032131',
    ],
    description:
      'Moondrop Space Travel ANC audiophile VDSF-tuned TWS featuring 13mm titanium-plated dome dynamic drivers, 35dB feedforward ANC + vocal transparency mode, 55ms low-latency mode, and Bluetooth 5.3.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Space White-Orange',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/1_ca4e1832-fd30-4d5c-9fd2-4db562996c08.png?v=1751448278',
      },
      {
        name: 'Stealth Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/x2_cd813e55-517a-4ce9-8550-388b831d417f.png?v=1752032131',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '35dB Feedforward ANC', isHighlight: true },
      { key: 'Driver', value: '13mm Titanium-Plated Dynamic', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Audio Codec', value: 'AAC / SBC (VDSF Reference Tuning)', isHighlight: true },
      { key: 'Total Playtime', value: '16H Total Playtime', isHighlight: false },
      { key: 'Low Latency', value: '55ms Gaming Mode', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
  {
    handle: 'haylou-mori-pro-anc',
    sourceUrl: 'https://haylou.com',
    categoryId: 'audio',
    brand: 'Haylou',
    title: 'Haylou Mori Pro ANC',
    titleBn: 'হাইলু মরি প্রো ANC',
    sku: 'HYL-MORIPRO-BLK',
    isPriorityModel: false,
    priorityBadge: '43dB Hybrid ANC',
    sourceUsd: 21.0,
    compareUsd: 29.0,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_d51faad5-b5aa-443c-bce4-9409047567d8.jpg?v=1774337121',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_3b57e61c-abf3-4f33-a1e9-0db4e520b5fd.jpg?v=1774337121',
    ],
    description:
      'Haylou Mori Pro true wireless earbuds delivering -43dB Hybrid ANC, 6-Mic AI call noise cancellation, Bluetooth 5.4 dual-device connectivity, 35H playtime, and 60ms gaming low latency.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Midnight Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_d51faad5-b5aa-443c-bce4-9409047567d8.jpg?v=1774337121',
      },
      {
        name: 'Snow White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_3b57e61c-abf3-4f33-a1e9-0db4e520b5fd.jpg?v=1774337121',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '43dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Dual-Device)', isHighlight: true },
      { key: 'Total Playtime', value: '35H Total Playtime', isHighlight: true },
      { key: 'Driver', value: '10mm Dynamic Driver', isHighlight: false },
      { key: 'Audio Codec', value: 'AAC / SBC', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      { key: 'Microphones', value: '6-Mic AI Call ENC', isHighlight: false },
      { key: 'Style', value: 'True Wireless In-Ear (TWS)', isHighlight: false },
    ],
  },
];

// ================= EXTRA COMPACT ACCESSORY LOADERS (Smart Glasses, Smartwatches, Power Banks) =================

const SMART_GLASSES_MODELS: CuratedMultiBrandItem[] = [
  {
    handle: 'rayneo-air-4-pro-ar-glasses',
    sourceUrl: 'https://www.rayneo.com/products/rayneo-air-4-pro-ar-glasses',
    categoryId: 'smartglasses',
    brand: 'RayNeo',
    title: 'RayNeo Air 4 Pro Micro-OLED Smart Glasses',
    titleBn: 'রে-নিও এয়ার ৪ প্রো স্মার্ট AR গ্লাস',
    sku: 'RYN-AIR4PRO-BLK',
    isPriorityModel: true,
    priorityBadge: 'Flagship • Micro-OLED',
    sourceUsd: 245.0,
    compareUsd: 299.0,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0688/8642/9983/files/air_4_pro.png?v=1792571647',
    description:
      'Ultra-light 76g RayNeo Air 4 Pro Smart AR Glasses projecting a 201-inch 120Hz Sony Micro-OLED cinema screen with open-ear spatial acoustic chambers and USB-C DisplayPort plug-and-play.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Obsidian Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Optics / Lens', value: '120Hz Sony Micro-OLED (201" Virtual)', isHighlight: true },
      { key: 'Audio System', value: 'Open-Ear Whisper Spatial Audio', isHighlight: true },
      { key: 'Connectivity', value: 'USB Type-C DisplayPort', isHighlight: true },
      { key: 'Frame Material', value: 'TR90 Aerospace Magnesium', isHighlight: false },
      { key: 'Weight', value: '76g Ultralight', isHighlight: false },
    ],
  },
  {
    handle: 'xo-e13-ai-smart-glasses',
    sourceUrl: 'https://www.startech.com.bd',
    categoryId: 'smartglasses',
    brand: 'XO',
    title: 'XO E13 AI Translation & Open-Ear Smart Glasses',
    titleBn: 'XO E13 এআই স্মার্ট অডিও গ্লাস',
    sku: 'XO-E13-BLK',
    isPriorityModel: false,
    priorityBadge: 'Polarized + Audio',
    sourceUsd: 28.0,
    compareUsd: 38.0,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/daily-lifestyle/xo-01/e13/e13-01-500x500.webp',
    description:
      'Everyday polarized UV400 smart audio sunglasses with Bluetooth 5.3 open-ear directional speakers, AI voice assistant & translation support, touch temple controls, and 6H continuous playback.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Matte Black (Polarized)', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Optics / Lens', value: 'Polarized UV400 Anti-Glare', isHighlight: true },
      { key: 'Audio System', value: 'Open-Ear Directional Audio', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Battery Backup', value: '6H Music / 160H Standby', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX4 Splash Resistant', isHighlight: false },
      { key: 'Frame Material', value: 'TR90 Ultralight Frame', isHighlight: false },
    ],
  },
  {
    handle: 'xo-e9-audio-smart-glasses',
    sourceUrl: 'https://www.startech.com.bd',
    categoryId: 'smartglasses',
    brand: 'XO',
    title: 'XO E9 Open-Ear Polarized Smart Glasses',
    titleBn: 'XO E9 পোলারাইজড স্মার্ট গ্লাস',
    sku: 'XO-E9-BLK',
    isPriorityModel: false,
    priorityBadge: 'Value Smart Eyewear',
    sourceUsd: 21.0,
    compareUsd: 29.0,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/daily-lifestyle/xo-01/xo-e9/e9-01-500x500.webp',
    description:
      'Lightweight Bluetooth audio eyewear with UV400 polarized lenses, dual-speaker open-ear sound, built-in HD microphone for hands-free driving/commute calls, and magnetic fast charging.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Classic Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Optics / Lens', value: 'Polarized UV400 Lens', isHighlight: true },
      { key: 'Audio System', value: 'Open-Ear Dual Acoustic Speakers', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Battery Backup', value: '5H Music / Magnetic Charge', isHighlight: false },
      { key: 'Frame Material', value: 'TR90 Composite', isHighlight: false },
    ],
  },
];

const SMARTWATCHES_MODELS: CuratedMultiBrandItem[] = [
  {
    handle: 'amazfit-active-3-premium',
    sourceUrl: 'https://us.amazfit.com/products/active-3-premium',
    categoryId: 'wearables',
    brand: 'Amazfit',
    title: 'Amazfit Active 3 Premium AMOLED Smartwatch',
    titleBn: 'অ্যামাজফিট অ্যাক্টিভ ৩ প্রিমিয়াম অ্যামোলেড স্মার্টওয়াচ',
    sku: 'AMZ-ACT3P-BLK',
    isPriorityModel: true,
    priorityBadge: 'Flagship • AMOLED + GPS',
    sourceUsd: 138.0,
    compareUsd: 169.99,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0406/4500/1379/files/PP-Black.png?v=1786433395',
    description:
      'Amazfit Active 3 Premium with ultra-bright AMOLED Always-On Display, sapphire crystal lens, offline maps + dual-band GPS, Bluetooth calling, BioTracker health suite, 5ATM waterproofing, and 14-day battery.',
    warranty: '1 Year Brand Warranty',
    variants: [
      { name: 'Obsidian Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Display', value: 'AMOLED Always-On Display', isHighlight: true },
      { key: 'Battery Life', value: '14 Days Battery', isHighlight: true },
      { key: 'Calling & GPS', value: 'Bluetooth Calling + Dual-Band GPS', isHighlight: true },
      { key: 'Water Resistance', value: 'IP68 (5ATM)', isHighlight: true },
      { key: 'Materials', value: 'Stainless Steel + Sapphire Glass', isHighlight: false },
    ],
  },
  {
    handle: 'amazfit-bip-max-amoled',
    sourceUrl: 'https://us.amazfit.com/products/bip-max',
    categoryId: 'wearables',
    brand: 'Amazfit',
    title: 'Amazfit Bip Max AMOLED Smartwatch',
    titleBn: 'অ্যামাজফিট বিপ ম্যাক্স অ্যামোলেড স্মার্টওয়াচ',
    sku: 'AMZ-BIPMAX-BLK',
    isPriorityModel: false,
    priorityBadge: 'Best Value AMOLED',
    sourceUsd: 82.0,
    compareUsd: 99.99,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0406/4500/1379/files/b9123944a91f0151652d36cc4e13d9ae.png?v=1786434323',
    description:
      'Large 2.0-inch AMOLED Always-On Smartwatch featuring Bluetooth phone calling, built-in multi-satellite GPS, 120+ sports modes, 24H SpO2/heart-rate tracking, and 14-day battery backup.',
    warranty: '1 Year Brand Warranty',
    variants: [
      {
        name: 'Midnight Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0406/4500/1379/files/b9123944a91f0151652d36cc4e13d9ae.png?v=1786434323',
      },
      {
        name: 'Silver',
        colorHex: '#CBD5E1',
        skuSuffix: 'SLV',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0406/4500/1379/files/c04ee96481311d515427274983b0f3e7.png?v=1786434323',
      },
    ],
    specs: [
      { key: 'Display', value: '2.0" AMOLED Always-On Display', isHighlight: true },
      { key: 'Battery Life', value: '14 Days Battery', isHighlight: true },
      { key: 'Calling & GPS', value: 'Bluetooth Calling + Built-in GPS', isHighlight: true },
      { key: 'Water Resistance', value: 'IP68 (5ATM)', isHighlight: false },
      { key: 'Materials', value: 'Aluminum Frame + Silicone Strap', isHighlight: false },
    ],
  },
  {
    handle: 'amazfit-bip-5-unity',
    sourceUrl: 'https://us.amazfit.com',
    categoryId: 'wearables',
    brand: 'Amazfit',
    title: 'Amazfit Bip 5 Unity Smartwatch',
    titleBn: 'অ্যামাজফিট বিপ ৫ ইউনিটি স্মার্টওয়াচ',
    sku: 'AMZ-BIP5U-GRY',
    isPriorityModel: false,
    priorityBadge: 'Popular Budget',
    sourceUsd: 44.0,
    compareUsd: 59.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/smartwatch/amazfit/bip-5-unity/bip-5-unity-04-500x500.webp',
    description:
      'Sleek stainless-steel frame smartwatch with 1.91" HD display, clear Bluetooth voice calling, Zepp OS 3.0 mini-apps, 120+ workout modes, IP68 protection, and 11-day endurance.',
    warranty: '1 Year Brand Warranty',
    variants: [
      {
        name: 'Charcoal Grey',
        colorHex: '#334155',
        skuSuffix: 'GRY',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smartwatch/amazfit/bip-5-unity/bip-5-unity-04-500x500.webp',
      },
      {
        name: 'Pink',
        colorHex: '#EC4899',
        skuSuffix: 'PNK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smartwatch/amazfit/bip-5-unity/bip-5-unity-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Display', value: '1.91" IPS HD Display', isHighlight: true },
      { key: 'Battery Life', value: '11 Days Battery', isHighlight: true },
      { key: 'Calling', value: 'Bluetooth Calling Built-In', isHighlight: true },
      { key: 'Water Resistance', value: 'IP68', isHighlight: false },
      { key: 'Materials', value: 'Stainless Steel Bezel', isHighlight: false },
    ],
  },
];

const POWER_BANKS_MODELS: CuratedMultiBrandItem[] = [
  {
    handle: 'ugreen-pb312-20000mah-22-5w',
    sourceUrl: 'https://www.ugreen.com',
    categoryId: 'powerbanks',
    brand: 'UGREEN',
    title: 'UGREEN PB312 20000mAh 22.5W Fast Power Bank',
    titleBn: 'ইউজিরিন PB312 ২০,০০০mAh ফাস্ট পাওয়ার ব্যাংক',
    sku: 'UGR-PB312-20K',
    isPriorityModel: true,
    priorityBadge: 'High Demand • 20,000mAh',
    sourceUsd: 21.0,
    compareUsd: 29.99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/power-bank/ugreen/pb312-20000mah/pb312-20000mah-01-500x500.webp',
    description:
      'Airline-safe 20,000mAh UGREEN PB312 Power Bank with 22.5W SCP/PD fast output, LED percentage display, triple-port simultaneous charging (USB-C + 2x USB-A), and multi-layer thermal protection.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Obsidian Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '20,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '22.5W / 20W PD Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: 'USB Type-C + Dual USB-A', isHighlight: true },
      { key: 'Display', value: 'Digital LED Battery Indicator', isHighlight: false },
      { key: 'Safety Materials', value: 'Fireproof PC + ABS', isHighlight: false },
    ],
  },
  {
    handle: 'ugreen-magflow-10000mah-25w-qi2',
    sourceUrl: 'https://www.ugreen.com/products/usa-65959',
    categoryId: 'powerbanks',
    brand: 'UGREEN',
    title: 'UGREEN MagFlow 10000mAh Qi2 25W Magnetic Power Bank',
    titleBn: 'ইউজিরিন ম্যাগফ্লো ১০,০০০mAh MagSafe পাওয়ার ব্যাংক',
    sku: 'UGR-MAGFLOW-10K',
    isPriorityModel: true,
    priorityBadge: 'Qi2 MagSafe',
    sourceUsd: 34.0,
    compareUsd: 49.99,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0785/4181/6027/files/abf5e711f901300838e0935f391a329d_884ced75-3baa-42b6-bfd4-306b11406a0e.webp?v=1793785492',
    description:
      'Qi2 certified MagSafe wireless magnetic power bank with 10,000mAh high-density cell, 25W/30W wired USB-C bidirectional fast charging, strong N52 magnets, and pocketable soft-touch chassis.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Titanium Grey', colorHex: '#64748B', skuSuffix: 'GRY' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '10,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '30W PD + 15W/25W Qi2 MagSafe', isHighlight: true },
      { key: 'Output Ports', value: 'MagSafe Wireless + USB Type-C', isHighlight: true },
      { key: 'Safety Materials', value: 'Soft-Touch Silicone + Fireproof PC', isHighlight: false },
    ],
  },
  {
    handle: 'ugreen-nexode-25000mah-200w-pb722',
    sourceUrl: 'https://www.ugreen.com/products/usa-35526',
    categoryId: 'powerbanks',
    brand: 'UGREEN',
    title: 'UGREEN Nexode 25000mAh 200W Laptop Power Bank',
    titleBn: 'ইউজিরিন নেক্সোড ২৫,০০০mAh ২০০W পাওয়ার ব্যাংক',
    sku: 'UGR-NEX200-25K',
    isPriorityModel: false,
    priorityBadge: 'High Margin • 200W PD',
    sourceUsd: 78.0,
    compareUsd: 109.99,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0785/4181/6027/files/28e08ff6fb69dff5b36b4aa6cbe893d9_be143473-c36e-4c9b-9aaa-64b7fccda150.webp?v=1793785484',
    description:
      'Heavy-duty 25,000mAh 200W total output GaN-grade power bank with TFT smart telemetry display, 140W PD 3.1 single-port laptop charging, and dual USB-C + USB-A ports.',
    warranty: '1 Year Brand Warranty',
    variants: [
      { name: 'Space Grey', colorHex: '#475569', skuSuffix: 'GRY' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '25,000mAh (90Wh Airline Safe)', isHighlight: true },
      { key: 'Fast Charging Output', value: '200W Max (140W PD 3.1 + GaN)', isHighlight: true },
      { key: 'Output Ports', value: 'Dual USB-C + USB-A', isHighlight: true },
      { key: 'Display', value: 'Smart TFT Wattage Display', isHighlight: false },
      { key: 'Safety Materials', value: 'Aluminum Alloy + Fireproof PC', isHighlight: false },
    ],
  },
  {
    handle: 'ugreen-pb532-10000mah-30w-cable',
    sourceUrl: 'https://www.ugreen.com',
    categoryId: 'powerbanks',
    brand: 'UGREEN',
    title: 'UGREEN PB532 10000mAh 30W Built-in Cable Power Bank',
    titleBn: 'ইউজিরিন PB532 ১০,০০০mAh বিল্ট-ইন ক্যাবল পাওয়ার ব্যাংক',
    sku: 'UGR-PB532-10K',
    isPriorityModel: false,
    priorityBadge: 'Built-in USB-C',
    sourceUsd: 22.0,
    compareUsd: 30.0,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/power-bank/Ugreen/pb532/pb532-01-500x500.webp',
    description:
      'Ultra-convenient UGREEN PB532 10,000mAh 30W fast-charging power bank with integrated braided USB-C lanyard cable, digital LED display, and PD/PPS support.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '10,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '30W PD / PPS Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: 'Built-in USB-C Cable + USB-C + USB-A', isHighlight: true },
      { key: 'Safety Materials', value: 'Fireproof PC + ABS', isHighlight: false },
    ],
  },
];

export const MULTI_BRAND_EARBUDS_CATALOG: CuratedMultiBrandItem[] = [
  ...QCY_CORE_MODELS,
  ...OTHER_BRAND_EARBUDS,
];

export const CATEGORY_PRESET_ITEMS: Record<
  MultiBrandPresetType,
  CuratedMultiBrandItem[]
> = {
  earbuds_16plus: MULTI_BRAND_EARBUDS_CATALOG,
  smartglasses: SMART_GLASSES_MODELS,
  wearables: SMARTWATCHES_MODELS,
  powerbanks: POWER_BANKS_MODELS,
};

/**
 * Generates editable `QcyImportDraft[]` items for our Multi-Brand Earbuds lineup (17 models)
 * or any of our compact hardware category presets (`Smart Glasses`, `Smartwatches`, `Power Banks`),
 * ONLY when explicitly requested inside `/admin` — preserving 100% Zero Demo Data on page load
 * and strict anti-duplicate protection against live Cloud Firestore (`miles-tech-123`).
 */
export function buildMultiBrandPresetDrafts(
  preset: MultiBrandPresetType,
  existingProducts: Product[],
  pricingConfig: QcyPricingConfig = DEFAULT_QCY_PRICING_CONFIG
): QcyImportDraft[] {
  const sourceList = CATEGORY_PRESET_ITEMS[preset] ?? [];
  const drafts: QcyImportDraft[] = [];

  for (const item of sourceList) {
    const catMeta = ALLOWED_ACCESSORY_CATEGORIES[item.categoryId];
    const sourceKey =
      item.sourceKey || `mb:${item.brand.toLowerCase()}:${item.handle}`;

    const variantUsdPrices = item.variants.map((v) => v.priceUsd ?? item.sourceUsd);
    const pricing = calculateQcyUsdToBdtPricing(variantUsdPrices, pricingConfig);

    let originalPrice: number | undefined;
    if (item.compareUsd && item.compareUsd > pricing.maxUsd) {
      const comparePricing = calculateQcyUsdToBdtPricing(
        [item.compareUsd],
        pricingConfig
      );
      if (comparePricing.maxPrice > pricing.maxPrice) {
        originalPrice = comparePricing.maxPrice;
      }
    }

    const rawVariants: ProductVariant[] = item.variants.map((v, idx) => {
      const vp = calculateQcyUsdToBdtPricing(
        [v.priceUsd ?? item.sourceUsd],
        pricingConfig
      );
      return {
        variantId: `mb_${item.handle}_v${idx + 1}`,
        name: v.name,
        variantType: 'Color',
        colorHex: v.colorHex,
        price: vp.maxPrice || pricing.maxPrice,
        stockQuantity: 12,
        sku: generateVariantSku(item.sku, v.skuSuffix, idx),
        imageUrl: v.imageUrl || (idx === 0 ? item.imageUrl : undefined),
      };
    });
    const variants = sanitizeProductVariants(
      item.title,
      rawVariants,
      item.imageUrl,
      item.galleryUrls
    );

    const specMap: Record<string, string> = {};
    item.specs.forEach((s) => {
      specMap[s.key] = s.value;
    });

    const searchKeywords = buildSearchKeywords({
      title: item.title,
      titleBn: item.titleBn,
      brand: item.brand,
      categoryId: item.categoryId,
      categoryName: catMeta.nameEn,
      sku: item.sku,
      variants: variants.map((v) => ({
        name: v.name,
        variantType: v.variantType,
        sku: v.sku,
      })),
      specifications: specMap,
    });

    let duplicate: DuplicateMatchResult = findDuplicateProduct(
      {
        title: item.title,
        sku: item.sku,
        sourceKey,
        categoryId: item.categoryId,
      },
      existingProducts
    );

    if (!duplicate.isDuplicate) {
      const batchDup = drafts.find(
        (prev) =>
          prev.sourceKey === sourceKey ||
          normalizeDuplicateTitle(prev.title) ===
            normalizeDuplicateTitle(item.title)
      );
      if (batchDup) {
        duplicate = {
          isDuplicate: true,
          matchReason: 'batch',
          matchedTitle: batchDup.title,
        };
      }
    }

    drafts.push({
      draftId: `mb_${item.handle}_${drafts.length}`,
      sourceUrl: item.sourceUrl,
      sourceKey,
      collectionSlug:
        item.categoryId === 'audio' ? 'multi-brand-earbuds' : item.categoryId,
      isPriorityModel: item.isPriorityModel,
      priorityBadge: item.priorityBadge,
      sourceOrigin: 'live-qcy',
      title: item.title,
      titleBn: item.titleBn,
      brand: item.brand,
      sku: item.sku,
      categoryId: item.categoryId,
      categoryName: catMeta.nameEn as QcyImportDraft['categoryName'],
      minUsd: pricing.minUsd,
      maxUsd: pricing.maxUsd,
      minPrice: pricing.minPrice,
      mainPrice: pricing.mainPrice,
      maxPrice: pricing.maxPrice,
      originalPrice,
      profitAmount: pricing.profitAmount,
      profitPercent: pricing.profitPercent,
      imageUrl: item.imageUrl,
      galleryUrls: Array.from(
        new Set([
          ...(item.galleryUrls ?? []),
          ...variants
            .map((v) => v.imageUrl?.trim())
            .filter((u): u is string => Boolean(u) && u !== item.imageUrl),
        ])
      ),
      description: item.description,
      warranty: item.warranty,
      estimatedDeliveryDays: '2-3 Days',
      specs: item.specs,
      variants,
      searchKeywords,
      duplicate,
      action: duplicate.isDuplicate ? 'skip' : 'import',
    });
  }

  return drafts;
}
