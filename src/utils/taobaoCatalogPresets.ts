import type { Product, ProductSpecItem, ProductVariant } from '../types/models';
import {
  buildSearchKeywords,
  generateVariantSku,
} from './productEditorUtils';
import {
  ALLOWED_ACCESSORY_CATEGORIES,
  calculateTaobaoBdtPricing,
  DEFAULT_TAOBAO_PRICING_CONFIG,
  findDuplicateProduct,
  normalizeDuplicateTitle,
  type AllowedAccessoryCategoryId,
  type DuplicateMatchResult,
  type TaobaoImportDraft,
  type TaobaoPricingConfig,
} from './taobaoImporterUtils';
import { sanitizeProductVariants } from './variantUtils';

export type TaobaoCatalogPresetScope = 'all' | AllowedAccessoryCategoryId;

export interface TaobaoCatalogPresetItem {
  handle: string;
  sourceKey: string;
  sourceUrl: string;
  categoryId: AllowedAccessoryCategoryId;
  brand: string;
  title: string;
  titleBn: string;
  sku: string;
  sourceCnyMin: number;
  sourceCnyMax: number;
  compareBdt?: number;
  imageUrl: string;
  galleryUrls?: string[];
  description: string;
  warranty: string;
  variants: {
    name: string;
    colorHex: string;
    skuSuffix: string;
    cnyOffset?: number;
    imageUrl?: string;
  }[];
  specs: ProductSpecItem[];
}

export const TAOBAO_MULTI_BRAND_CATALOG: TaobaoCatalogPresetItem[] = [
  // =========================================================================
  // 1. WIRELESS EARBUDS (17 Models)
  // =========================================================================
  {
    handle: 'qcy-melobuds-pro-ht08',
    sourceKey: 'qcy:qcy-melobuds-pro',
    sourceUrl: 'https://www.qcy.com/products/qcy-melobuds-pro',
    categoryId: 'audio',
    brand: 'QCY',
    title: 'QCY MeloBuds Pro (HT08)',
    titleBn: 'কিউসিওয়াই মেলোবাডস প্রো (HT08)',
    sku: 'HT08-BLACK',
    sourceCnyMin: 168,
    sourceCnyMax: 185,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_aca60518-7636-48a3-adf8-a2df012c997b.png?v=1779672921',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_5100e3f6-1bb0-46d6-9f74-4b28d274fc1f.png?v=1779672930',
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_e67771a6-ff24-4132-94b9-0e574872825c.png?v=1779672941',
    ],
    description:
      'Hi-Res Wireless & LDAC certified TWS earbuds with 46dB Adaptive Hybrid ANC, 12mm dynamic drivers, 6-Mic AI call clarity, dual-device connection, and 34H battery life.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_aca60518-7636-48a3-adf8-a2df012c997b.png?v=1779672921',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_5100e3f6-1bb0-46d6-9f74-4b28d274fc1f.png?v=1779672930',
      },
      {
        name: 'Gold',
        colorHex: '#D4AF37',
        skuSuffix: 'GLD',
        cnyOffset: 17,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_e67771a6-ff24-4132-94b9-0e574872825c.png?v=1779672941',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '46dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC / SBC', isHighlight: true },
      { key: 'Driver', value: '12mm Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '34H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Dual-Device)', isHighlight: false },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
    ],
  },
  {
    handle: 'qcy-ht05-melobuds-anc',
    sourceKey: 'qcy:qcy-ht05',
    sourceUrl: 'https://www.qcy.com/products/qcy-ht05',
    categoryId: 'audio',
    brand: 'QCY',
    title: 'QCY HT05 MeloBuds ANC',
    titleBn: 'কিউসিওয়াই HT05 মেলোবাডস ANC',
    sku: 'HT05-BLACK',
    sourceCnyMin: 122,
    sourceCnyMax: 132,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_09f4dab1-7b63-4bd9-b59b-576a2c561cac.png?v=1782211835',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_1a23569e-6f57-4a3c-8370-81e8a23ed2c0.png?v=1782211852',
    ],
    description:
      'Bestselling QCY HT05 MeloBuds ANC with 40dB Hybrid ANC, 10mm LCP Bio-Diaphragm dynamic drivers, 6-Mic wind-noise-cancelling calls, Bluetooth 5.2, and 30H playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_09f4dab1-7b63-4bd9-b59b-576a2c561cac.png?v=1782211835',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_1a23569e-6f57-4a3c-8370-81e8a23ed2c0.png?v=1782211852',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '40dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: '10mm Bio-Diaphragm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.2', isHighlight: true },
      { key: 'Total Playtime', value: '30H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
    ],
  },
  {
    handle: 'qcy-ailybuds-pro-ht15',
    sourceKey: 'qcy:qcy-ailybuds-pro-ht15',
    sourceUrl: 'https://www.qcy.com',
    categoryId: 'audio',
    brand: 'QCY',
    title: 'QCY AilyBuds Pro (HT15)',
    titleBn: 'কিউসিওয়াই আইলিবাডস প্রো (HT15)',
    sku: 'HT15-BLACK',
    sourceCnyMin: 108,
    sourceCnyMax: 118,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-black-500x500.webp',
    galleryUrls: [
      'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-01-500x500.webp',
    ],
    description:
      'QCY AilyBuds Pro (HT15) offering 45dB Adaptive Hybrid ANC, Bluetooth 5.4 multipoint, 10mm wool-paper bio-diaphragm driver, 6-Mic AI call clarity, and 25H playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-black-500x500.webp',
      },
      {
        name: 'Arctic White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '45dB Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Dual-Device)', isHighlight: true },
      { key: 'Driver', value: '10mm Bio-Diaphragm Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '25H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
    ],
  },
  {
    handle: 'qcy-t13-anc',
    sourceKey: 'qcy:qcy-t13-anc',
    sourceUrl: 'https://www.qcy.com/products/qcy-t13-anc',
    categoryId: 'audio',
    brand: 'QCY',
    title: 'QCY T13 ANC',
    titleBn: 'কিউসিওয়াই T13 ANC',
    sku: 'HT06-BLACK',
    sourceCnyMin: 98,
    sourceCnyMax: 108,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_e1a505d9-3849-4a73-9b6f-8a3a1730d6f3.png?v=1782211889',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_0b87180c-ae67-4191-93e9-ab403599df1a.png?v=1782211898',
    ],
    description:
      'QCY T13 ANC wireless earbuds featuring 30dB ANC, 10mm bio-diaphragm driver, quad-mic wind-resistant call ENC, 68ms low-latency gaming mode, and 30H playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_e1a505d9-3849-4a73-9b6f-8a3a1730d6f3.png?v=1782211889',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_0b87180c-ae67-4191-93e9-ab403599df1a.png?v=1782211898',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '30dB Adaptive ANC', isHighlight: true },
      { key: 'Driver', value: '10mm Bio-Diaphragm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Total Playtime', value: '30H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
    ],
  },
  {
    handle: 'qcy-crossky-c30',
    sourceKey: 'qcy:qcy-crossky-c30',
    sourceUrl: 'https://www.qcy.com/products/qcy-crossky-c30',
    categoryId: 'audio',
    brand: 'QCY',
    title: 'QCY Crossky C30 Open-Ear',
    titleBn: 'কিউসিওয়াই ক্রসকি C30 ওপেন-ইয়ার',
    sku: 'QCY-C30-WHT',
    sourceCnyMin: 138,
    sourceCnyMax: 149,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/QT33_-1_ce02fcee-fba9-470f-8a58-c375228f3683.png?v=1779672781',
    description:
      'QCY Crossky C30 ergonomic C-shape open-ear wireless clip earbuds with 10.8mm dual-magnet bio-diaphragm driver, 4-mic AI call clarity, Bluetooth 5.4, IPX4, and 25H playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Cream White',
        colorHex: '#F5EFE6',
        skuSuffix: 'WHT',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/QT33_-1_ce02fcee-fba9-470f-8a58-c375228f3683.png?v=1779672781',
      },
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/QT33_-1_364fd31a-b70a-4ad5-9777-9d8a5dfdda62.png?v=1779672793',
      },
    ],
    specs: [
      { key: 'Style', value: 'Open-Ear Clip-On (OWS)', isHighlight: true },
      { key: 'Driver', value: '10.8mm Dual-Magnet Bio-Diaphragm', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4', isHighlight: true },
      { key: 'Total Playtime', value: '25H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
    ],
  },
  {
    handle: 'soundpeats-t3-pro-anc',
    sourceKey: 'mb:soundpeats:soundpeats-t3-pro-anc',
    sourceUrl: 'https://www.soundpeats.com',
    categoryId: 'audio',
    brand: 'SoundPEATS',
    title: 'SoundPEATS T3 Pro ANC',
    titleBn: 'সাউন্ডপিটস T3 প্রো ANC',
    sku: 'SP-T3PRO-BLK',
    sourceCnyMin: 68,
    sourceCnyMax: 78,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-01-500x500.webp',
    description:
      'SoundPEATS T3 Pro ANC TWS earbuds featuring 35dB Active Noise Cancellation, 12mm dynamic drivers, Bluetooth 5.4 multipoint pairing, 4-mic AI ENC, and 28H total battery.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-01-500x500.webp',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-white-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '35dB Active ANC', isHighlight: true },
      { key: 'Driver', value: '12mm Dynamic Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Multipoint)', isHighlight: true },
      { key: 'Total Playtime', value: '28H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
    ],
  },
  {
    handle: 'soundpeats-capsule3-pro-plus',
    sourceKey: 'mb:soundpeats:soundpeats-capsule3-pro-plus',
    sourceUrl: 'https://www.soundpeats.com',
    categoryId: 'audio',
    brand: 'SoundPEATS',
    title: 'SoundPEATS Capsule3 Pro+ (LDAC + xMEMS)',
    titleBn: 'সাউন্ডপিটস ক্যাপসুল৩ প্রো+ (LDAC + xMEMS)',
    sku: 'SP-CAP3PP-BLK',
    sourceCnyMin: 245,
    sourceCnyMax: 268,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/capsule3-pro-plus/capsule3-pro-plus-01-500x500.webp',
    description:
      'Audiophile SoundPEATS Capsule3 Pro+ with xMEMS solid-state microspeaker + 12mm biodynamic driver, Hi-Res LDAC, 45dB AI Adaptive ANC, 6-mic calls, and 43H battery.',
    warranty: '6 Months Official Warranty',
    variants: [{ name: 'Matte Black / Gold', colorHex: '#141419', skuSuffix: 'BLKG' }],
    specs: [
      { key: 'Noise Cancellation', value: '45dB AI Adaptive Hybrid ANC', isHighlight: true },
      { key: 'Driver', value: 'xMEMS Solid-State + 12mm Dynamic', isHighlight: true },
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC', isHighlight: true },
      { key: 'Total Playtime', value: '43H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: false },
    ],
  },
  {
    handle: 'soundpeats-air4-pro',
    sourceKey: 'mb:soundpeats:soundpeats-air4-pro',
    sourceUrl: 'https://www.soundpeats.com',
    categoryId: 'audio',
    brand: 'SoundPEATS',
    title: 'SoundPEATS Air4 Pro Adaptive ANC',
    titleBn: 'সাউন্ডপিটস এয়ার৪ প্রো অ্যাডাপ্টিভ ANC',
    sku: 'SP-AIR4PRO-BLK',
    sourceCnyMin: 185,
    sourceCnyMax: 199,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-black-500x500.webp',
    description:
      'Qualcomm Snapdragon Sound earbuds featuring aptX Lossless streaming, 13mm dynamic drivers, 45dB Adaptive Hybrid ANC, 6-mic aptX Voice clear calls, and 26H playtime.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-black-500x500.webp',
      },
      {
        name: 'White',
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
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: false },
    ],
  },
  {
    handle: 'soundcore-r50i-nc',
    sourceKey: 'mb:soundcore:soundcore-r50i-nc',
    sourceUrl: 'https://www.soundcore.com',
    categoryId: 'audio',
    brand: 'Soundcore',
    title: 'Soundcore R50i NC',
    titleBn: 'সাউন্ডকোর R50i NC',
    sku: 'ANK-R50INC-BLK',
    sourceCnyMin: 99,
    sourceCnyMax: 109,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-black-01-500x500.webp',
    description:
      'Anker Soundcore R50i NC with 42dB Adaptive ANC, 10mm BassUp drivers, 2-in-1 case phone stand, 45H playtime, 4-mic AI calls, and IP54 rating.',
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
        name: 'Navy Blue',
        colorHex: '#1E3A8A',
        skuSuffix: 'BLU',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-blue-500x500.webp',
      },
      {
        name: 'White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-white-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Noise Cancellation', value: '42dB Adaptive ANC', isHighlight: true },
      { key: 'Driver', value: '10mm BassUp Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '45H Total Playtime', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.4 (Multipoint)', isHighlight: true },
      { key: 'Water Resistance', value: 'IP54', isHighlight: false },
    ],
  },
  {
    handle: 'soundcore-liberty-4-nc',
    sourceKey: 'mb:soundcore:soundcore-liberty-4-nc',
    sourceUrl: 'https://www.soundcore.com',
    categoryId: 'audio',
    brand: 'Soundcore',
    title: 'Soundcore Liberty 4 NC',
    titleBn: 'সাউন্ডকোর লিবার্টি ৪ NC',
    sku: 'ANK-L4NC-NVY',
    sourceCnyMin: 295,
    sourceCnyMax: 325,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-navy-blue-500x500.webp',
    description:
      'Anker Soundcore Liberty 4 NC with Adaptive ANC 2.0 (98.5% noise reduction), 11mm Hi-Res LDAC drivers, 50H battery with wireless charging, and 6-mic AI calls.',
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
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC', isHighlight: true },
      { key: 'Driver', value: '11mm Custom Dynamic Driver', isHighlight: true },
      { key: 'Total Playtime', value: '50H Total Playtime (Wireless Qi)', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: false },
    ],
  },
  {
    handle: 'soundcore-p40i',
    sourceKey: 'mb:soundcore:soundcore-p40i',
    sourceUrl: 'https://www.soundcore.com',
    categoryId: 'audio',
    brand: 'Soundcore',
    title: 'Soundcore P40i Adaptive ANC',
    titleBn: 'সাউন্ডকোর P40i অ্যাডাপ্টিভ ANC',
    sku: 'ANK-P40I-BLK',
    sourceCnyMin: 215,
    sourceCnyMax: 235,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-black-500x500.webp',
    description:
      'Anker Soundcore P40i offering 60H massive battery life, Smart Adaptive ANC, 11mm BassUp drivers, 2-in-1 case phone stand with Qi wireless charging, and IPX5 protection.',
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
      { key: 'Driver', value: '11mm BassUp Driver', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
    ],
  },
  {
    handle: 'baseus-bowie-ma10-pro',
    sourceKey: 'mb:baseus:baseus-bowie-ma10-pro',
    sourceUrl: 'https://www.baseus.com',
    categoryId: 'audio',
    brand: 'Baseus',
    title: 'Baseus Bowie MA10 Pro',
    titleBn: 'বেসিউস বাউই MA10 প্রো',
    sku: 'BAS-MA10PRO-BLK',
    sourceCnyMin: 165,
    sourceCnyMax: 185,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_Bowie_MA10_TWS_Wireless_Earbuds_1.jpg?v=1682647706',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_Bowie_MA10_TWS_Wireless_Earbuds_2.jpg?v=1682647705',
    ],
    description:
      'Baseus Bowie MA10 Pro workout TWS with -48dB Hybrid ANC, ultra-long 140H battery case with wireless charging, IPX6 waterproof armor, and 38ms low-latency gaming mode.',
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
      { key: 'Total Playtime', value: '140H Endurance Case', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX6 Waterproof', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 (Multipoint)', isHighlight: true },
    ],
  },
  {
    handle: 'baseus-bowie-ez10-mini',
    sourceKey: 'mb:baseus:baseus-bowie-ez10-mini',
    sourceUrl: 'https://www.baseus.com',
    categoryId: 'audio',
    brand: 'Baseus',
    title: 'Baseus Bowie EZ10 Mini',
    titleBn: 'বেসিউস বাউই EZ10 মিনি',
    sku: 'BAS-EZ10-BLK',
    sourceCnyMin: 72,
    sourceCnyMax: 82,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/baseus/bowie-ez10/bowie-ez10-500x500.webp',
    description:
      'Compact lidless magnetic Baseus Bowie EZ10 Mini TWS earbuds with 10mm PU+PET dynamic drivers, Bluetooth 5.3, 25H playtime, and 60ms gaming low latency.',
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
    ],
  },
  {
    handle: 'cmf-buds-pro-2',
    sourceKey: 'mb:cmf:cmf-buds-pro-2',
    sourceUrl: 'https://cmf.tech',
    categoryId: 'audio',
    brand: 'CMF',
    title: 'CMF Buds Pro 2 (Smart Dial + LDAC)',
    titleBn: 'CMF বাডস প্রো ২ (স্মার্ট ডায়াল + LDAC)',
    sku: 'CMF-BUDSPRO2-ORN',
    sourceCnyMin: 215,
    sourceCnyMax: 235,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-02-500x500.webp',
    description:
      'CMF by Nothing Buds Pro 2 featuring rotary Smart Dial case, 11mm bass + 6mm micro-planar dual drivers, LDAC Hi-Res Audio, 50dB Hybrid ANC, 43H battery, and IP55 rating.',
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
      { key: 'Audio Codec', value: 'LDAC / Hi-Res Audio / AAC', isHighlight: true },
      { key: 'Total Playtime', value: '43H Total Playtime', isHighlight: true },
      { key: 'Water Resistance', value: 'IP55', isHighlight: false },
    ],
  },
  {
    handle: 'edifier-x5-pro-anc',
    sourceKey: 'mb:edifier:edifier-x5-pro-anc',
    sourceUrl: 'https://www.edifier.com',
    categoryId: 'audio',
    brand: 'Edifier',
    title: 'Edifier X5 Pro ANC',
    titleBn: 'এডিফায়ার X5 প্রো ANC',
    sku: 'EDI-X5PRO-BLK',
    sourceCnyMin: 145,
    sourceCnyMax: 160,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/x5-pro/x5-pro-black-02-500x500.webp',
    description:
      'Edifier X5 Pro Hybrid ANC wireless earbuds with 10mm titanium-coated diaphragm drivers, Bluetooth 5.3, AI call ENC, 31H total playback, and IP55 dust/splash resistance.',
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
    ],
  },
  {
    handle: 'moondrop-space-travel-anc',
    sourceKey: 'mb:moondrop:moondrop-space-travel-anc',
    sourceUrl: 'https://shenzhenaudio.com',
    categoryId: 'audio',
    brand: 'Moondrop',
    title: 'Moondrop Space Travel ANC',
    titleBn: 'মুনড্রপ স্পেস ট্র্যাভেল ANC',
    sku: 'MND-STANC-BLK',
    sourceCnyMin: 120,
    sourceCnyMax: 135,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/1_ca4e1832-fd30-4d5c-9fd2-4db562996c08.png?v=1751448278',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/x2_cd813e55-517a-4ce9-8550-388b831d417f.png?v=1752032131',
    ],
    description:
      'Moondrop Space Travel ANC audiophile VDSF-tuned TWS with 13mm titanium-plated dynamic drivers, 35dB feedforward ANC + transparency mode, 55ms game mode, and Bluetooth 5.3.',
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
      { key: 'Audio Codec', value: 'AAC / SBC (VDSF Tuning)', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Total Playtime', value: '16H Total Playtime', isHighlight: false },
    ],
  },
  {
    handle: 'haylou-mori-pro-anc',
    sourceKey: 'mb:haylou:haylou-mori-pro-anc',
    sourceUrl: 'https://haylou.com',
    categoryId: 'audio',
    brand: 'Haylou',
    title: 'Haylou Mori Pro ANC',
    titleBn: 'হাইলু মরি প্রো ANC',
    sku: 'HYL-MORIPRO-BLK',
    sourceCnyMin: 112,
    sourceCnyMax: 125,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_d51faad5-b5aa-443c-bce4-9409047567d8.jpg?v=1774337121',
    galleryUrls: [
      'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_3b57e61c-abf3-4f33-a1e9-0db4e520b5fd.jpg?v=1774337121',
    ],
    description:
      'Haylou Mori Pro wireless earbuds featuring -43dB Hybrid ANC, 6-Mic AI call noise cancellation, Bluetooth 5.4 dual-device pairing, 35H playtime, and 60ms low latency.',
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
      { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
    ],
  },

  // =========================================================================
  // 2. SMARTWATCHES (8 Models)
  // =========================================================================
  {
    handle: 'haylou-solar-pro-amoled-calling',
    sourceKey: 'tb:haylou:solar-pro',
    sourceUrl: 'https://haylou.com',
    categoryId: 'wearables',
    brand: 'Haylou',
    title: 'Haylou Solar Pro AMOLED Calling',
    titleBn: 'হাইলু সোলার প্রো AMOLED কলিং স্মার্টওয়াচ',
    sku: 'HYL-SOLARPRO-BLK',
    sourceCnyMin: 165,
    sourceCnyMax: 185,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/solar-pro/solar-pro-01-500x500.webp',
    description:
      'Haylou Solar Pro rugged-sport AMOLED smartwatch featuring 1.43" 60Hz 466x466 AMOLED display, rotating crown, crystal-clear Bluetooth voice calling, 105+ workout modes, and 2ATM resistance.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Obsidian Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/solar-pro/solar-pro-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Display', value: '1.43" AMOLED Always-On Display', isHighlight: true },
      { key: 'Calling', value: 'Bluetooth Calling Built-In', isHighlight: true },
      { key: 'Battery Life', value: '7 Days Typical / 20 Days Standby', isHighlight: true },
      { key: 'Water Resistance', value: '2ATM Waterproof', isHighlight: false },
      { key: 'Materials', value: 'Alloy Bezel + Rotating Crown', isHighlight: false },
    ],
  },
  {
    handle: 'haylou-watch-r8-rugged-amoled',
    sourceKey: 'tb:haylou:watch-r8',
    sourceUrl: 'https://haylou.com',
    categoryId: 'wearables',
    brand: 'Haylou',
    title: 'Haylou Watch R8 Rugged AMOLED',
    titleBn: 'হাইলু ওয়াচ R8 রাগেড AMOLED',
    sku: 'HYL-R8-BLK',
    sourceCnyMin: 175,
    sourceCnyMax: 195,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/smart-watch/haylou/watch-r8/r8-2-500x500.webp',
    description:
      'MIL-STD-810H military-grade Haylou Watch R8 with 1.43" 60Hz AMOLED display, Bluetooth phone calls, wireless charging, 100+ sports modes, and 3ATM water resistance.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Tactical Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/haylou/watch-r8/r8-2-500x500.webp',
      },
    ],
    specs: [
      { key: 'Display', value: '1.43" 60Hz AMOLED Display', isHighlight: true },
      { key: 'Build Durability', value: 'Military-Grade Rugged Chassis', isHighlight: true },
      { key: 'Calling', value: 'Bluetooth Calling + Voice Assistant', isHighlight: true },
      { key: 'Battery Life', value: '7 Days Battery (Wireless Charge)', isHighlight: true },
      { key: 'Water Resistance', value: '3ATM', isHighlight: false },
    ],
  },
  {
    handle: 'mibro-gs-pro-gps-amoled',
    sourceKey: 'tb:mibro:gs-pro',
    sourceUrl: 'https://www.mibrofit.com',
    categoryId: 'wearables',
    brand: 'Mibro',
    title: 'Mibro GS Pro 5-Satellite GPS AMOLED',
    titleBn: 'মিব্রো GS প্রো GPS AMOLED স্মার্টওয়াচ',
    sku: 'MBR-GSPRO-BLK',
    sourceCnyMin: 280,
    sourceCnyMax: 310,
    imageUrl:
      'https://www.mibrofit.com/cdn/shop/files/MibroWatchGSProF.png?v=1743064327',
    galleryUrls: [
      'https://assets.gadgetandgear.com/upload/product/20231028_1698474160_964146.jpeg',
    ],
    description:
      'Flagship Mibro GS Pro forged with 316L stainless steel bezel, 1.43" AMOLED Always-On screen, 5-satellite standalone GPS, barometric altimeter, Bluetooth calling, 5ATM waterproofing, and 20-day battery.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Stainless Black (2 Straps)', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Display', value: '1.43" AMOLED Always-On Display', isHighlight: true },
      { key: 'GPS & Sensors', value: '5-Satellite Built-in GPS + Altimeter', isHighlight: true },
      { key: 'Battery Life', value: '20 Days Daily Battery', isHighlight: true },
      { key: 'Water Resistance', value: 'IP68 (5ATM)', isHighlight: true },
      { key: 'Materials', value: '316L Stainless Steel Frame', isHighlight: false },
    ],
  },
  {
    handle: 'mibro-lite-3-pro-amoled',
    sourceKey: 'tb:mibro:lite-3-pro',
    sourceUrl: 'https://www.mibrofit.com',
    categoryId: 'wearables',
    brand: 'Mibro',
    title: 'Mibro Lite 3 Pro AMOLED',
    titleBn: 'মিব্রো লাইট ৩ প্রো AMOLED',
    sku: 'MBR-LITE3P-BLK',
    sourceCnyMin: 245,
    sourceCnyMax: 265,
    imageUrl:
      'https://www.mibrofit.com/cdn/shop/files/MibroWatchLite3Set.png?v=1743064342',
    description:
      'Mibro Lite 3 Pro sleek zinc-alloy AMOLED smartwatch with built-in multi-system GPS, 1.32" 1000-nit crisp AMOLED display, Bluetooth calling, leather + silicone straps, and 5ATM resistance.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Khaki Gold / Black', colorHex: '#D4AF37', skuSuffix: 'GLD' },
    ],
    specs: [
      { key: 'Display', value: '1.32" AMOLED Always-On Display', isHighlight: true },
      { key: 'GPS & Calling', value: 'Built-in GPS + Bluetooth Calling', isHighlight: true },
      { key: 'Battery Life', value: '15 Days Battery', isHighlight: true },
      { key: 'Water Resistance', value: '5ATM Waterproof', isHighlight: true },
      { key: 'Materials', value: 'Metal Alloy + Leather/Silicone Straps', isHighlight: false },
    ],
  },
  {
    handle: 'kieslect-kr2-dual-core-amoled',
    sourceKey: 'tb:kieslect:kr2',
    sourceUrl: 'https://www.kieslect.com',
    categoryId: 'wearables',
    brand: 'Kieslect',
    title: 'Kieslect Kr2 Dual-Core AMOLED Calling',
    titleBn: 'কিয়েসলেক্ট Kr2 ডুয়াল-কোর AMOLED কলিং ওয়াচ',
    sku: 'KSL-KR2-BLK',
    sourceCnyMin: 235,
    sourceCnyMax: 255,
    imageUrl:
      'https://www.kieslect.com/wp-content/uploads/2024/01/kr2_af11af01-f630-4c6e-9c97-02b7f0ab8956_610x_crop_center.webp',
    galleryUrls: [
      'https://assets.gadgetandgear.com/upload/product/20231028_1698471058_711280.jpeg',
    ],
    description:
      'Kieslect Kr2 powered by Dual-Core 2.5D GPU engine for silky-smooth 60fps UI, 1.43" FHD AMOLED Always-On display, single-chip Bluetooth 5.3 calling, biometric heart/SpO2 sensor, and 2 straps.',
    warranty: '1 Year Brand Warranty',
    variants: [
      { name: 'Space Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Display', value: '1.43" FHD 60fps AMOLED AOD', isHighlight: true },
      { key: 'Processor', value: 'Dual-Core CPU + 2.5D GPU', isHighlight: true },
      { key: 'Calling', value: 'One-Step Bluetooth 5.3 Calling', isHighlight: true },
      { key: 'Battery Life', value: '7 Days Active / 50 Days Saver', isHighlight: false },
      { key: 'Water Resistance', value: 'IP68 Waterproof', isHighlight: false },
    ],
  },
  {
    handle: 'amazfit-bip-5-unity',
    sourceKey: 'tb:amazfit:bip-5-unity',
    sourceUrl: 'https://us.amazfit.com',
    categoryId: 'wearables',
    brand: 'Amazfit',
    title: 'Amazfit Bip 5 Unity',
    titleBn: 'অ্যামাজফিট বিপ ৫ ইউনিটি',
    sku: 'AMZ-BIP5U-GRY',
    sourceCnyMin: 240,
    sourceCnyMax: 260,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/smartwatch/amazfit/bip-5-unity/bip-5-unity-04-500x500.webp',
    description:
      'Amazfit Bip 5 Unity featuring stainless steel middle frame, 1.91" HD screen, Zepp OS 3.0 ecosystem, Bluetooth voice calling, 120+ sports modes, IP68 rating, and 11-day endurance.',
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
  {
    handle: 'colmi-p71-bluetooth-calling',
    sourceKey: 'tb:colmi:p71',
    sourceUrl: 'https://www.colmi.com',
    categoryId: 'wearables',
    brand: 'Colmi',
    title: 'Colmi P71 Bluetooth Calling Watch',
    titleBn: 'কলমি P71 ব্লুটুথ কলিং স্মার্টওয়াচ',
    sku: 'CLM-P71-BLK',
    sourceCnyMin: 58,
    sourceCnyMax: 66,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/smart-watch/colmi/p71/p71-01-500x500.webp',
    description:
      'High-value Colmi P71 smartwatch with 1.9" IPS curved display, crisp Bluetooth calling, 100+ sports modes, 24H health monitoring, IP68 splash protection, and 7-day battery.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Matte Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/colmi/p71/p71-01-500x500.webp',
      },
      {
        name: 'Gold',
        colorHex: '#D4AF37',
        skuSuffix: 'GLD',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/colmi/p71/p71-02-500x500.webp',
      },
    ],
    specs: [
      { key: 'Display', value: '1.9" IPS HD Display', isHighlight: true },
      { key: 'Calling', value: 'Bluetooth Calling Built-In', isHighlight: true },
      { key: 'Battery Life', value: '7 Days Battery', isHighlight: true },
      { key: 'Water Resistance', value: 'IP68', isHighlight: false },
    ],
  },
  {
    handle: 'redmi-watch-5-active',
    sourceKey: 'tb:redmi:watch-5-active',
    sourceUrl: 'https://www.mi.com',
    categoryId: 'wearables',
    brand: 'Redmi',
    title: 'Redmi Watch 5 Active',
    titleBn: 'রেডমি ওয়াচ ৫ অ্যাক্টিভ',
    sku: 'RDM-W5ACT-BLK',
    sourceCnyMin: 155,
    sourceCnyMax: 170,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/redmi-watch-5-active/redmi-watch-5-active-midnight-black-01-500x500.webp',
    description:
      'Xiaomi Redmi Watch 5 Active equipped with a massive 2.0" high-brightness LCD display, dual-mic clear Bluetooth calling, HyperOS integration, 140+ workout modes, 5ATM waterproofing, and 18-day battery life.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Midnight Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/redmi-watch-5-active/redmi-watch-5-active-midnight-black-01-500x500.webp',
      },
      {
        name: 'Matte Silver',
        colorHex: '#CBD5E1',
        skuSuffix: 'SLV',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/redmi-watch-5-active/redmi-watch-5-active-matte-silver-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Display', value: '2.0" High-Brightness IPS LCD', isHighlight: true },
      { key: 'Calling', value: 'Dual-Mic Bluetooth Calling', isHighlight: true },
      { key: 'Battery Life', value: '18 Days Endurance', isHighlight: true },
      { key: 'Water Resistance', value: '5ATM (IP68)', isHighlight: true },
    ],
  },

  // =========================================================================
  // 3. POWER BANKS (8 Models)
  // =========================================================================
  {
    handle: 'baseus-bipow-pro-20000mah-22-5w',
    sourceKey: 'tb:baseus:bipow-pro-20k',
    sourceUrl: 'https://www.baseus.com',
    categoryId: 'powerbanks',
    brand: 'Baseus',
    title: 'Baseus Bipow Pro 20,000mAh 22.5W PD',
    titleBn: 'বেসিউস বাইপাউ প্রো ২০,০০০mAh ২২.৫W PD',
    sku: 'BAS-BIPOWP-20K',
    sourceCnyMin: 98,
    sourceCnyMax: 110,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_EnerFill_FC51_Bipow2_Pro_Power_Bank_10000mAh_22.5W_1.jpg?v=1750233949',
    description:
      'Compact Baseus Bipow Pro 20,000mAh power bank delivering 22.5W SCP & 20W PD fast charging, bright digital percentage LED display, 3-device simultaneous output, and BPS II safety chip.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Overseas Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_EnerFill_FC51_Bipow2_Pro_Power_Bank_10000mAh_22.5W_1.jpg?v=1750233949',
      },
      {
        name: 'Starlight White',
        colorHex: '#F4F4F5',
        skuSuffix: 'WHT',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/power-bank/baseus/bipow-15w-white/bipow-15w-white-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Battery Capacity', value: '20,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '22.5W SCP / 20W PD Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: 'USB Type-C + Dual USB-A', isHighlight: true },
      { key: 'Safety Materials', value: 'Fireproof PC + ABS', isHighlight: false },
    ],
  },
  {
    handle: 'baseus-blade-20000mah-100w',
    sourceKey: 'tb:baseus:blade-100w-20k',
    sourceUrl: 'https://www.baseus.com/products/blade-laptop-power-bank-100w-20000mah',
    categoryId: 'powerbanks',
    brand: 'Baseus',
    title: 'Baseus Blade 20,000mAh 100W Ultra-Slim Laptop Power Bank',
    titleBn: 'বেসিউস ব্লেড ২০,০০০mAh ১০০W আল্ট্রা-স্লিম ল্যাপটপ পাওয়ার ব্যাংক',
    sku: 'BAS-BLADE100-20K',
    sourceCnyMin: 245,
    sourceCnyMax: 270,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0555/8432/5709/products/Baseus_Blade_Laptop_Power_Bank_100W_20000mAh_1_front_side.jpg?v=1699274864',
    description:
      'Ultra-thin 18mm flat-profile laptop power bank engineered for MacBook/ultrabooks and phones: 20,000mAh capacity, 100W bidirectional USB-C PD + dual USB-A ports, and live wattage LED telemetry.',
    warranty: '1 Year Brand Warranty',
    variants: [
      { name: 'Space Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '20,000mAh (74Wh Airline Safe)', isHighlight: true },
      { key: 'Fast Charging Output', value: '100W PD Laptop Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: '2x USB-C + 2x USB-A', isHighlight: true },
      { key: 'Display', value: 'Live Voltage/Wattage LED Screen', isHighlight: false },
    ],
  },
  {
    handle: 'baseus-magnetic-mini-10000mah-20w',
    sourceKey: 'tb:baseus:magnetic-mini-10k',
    sourceUrl: 'https://www.baseus.com',
    categoryId: 'powerbanks',
    brand: 'Baseus',
    title: 'Baseus Magnetic Mini 10,000mAh 20W MagSafe',
    titleBn: 'বেসিউস ম্যাগনেটিক মিনি ১০,০০০mAh MagSafe',
    sku: 'BAS-MAGMINI-10K',
    sourceCnyMin: 89,
    sourceCnyMax: 99,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/power-bank/baseus/magnetic-mini-air/magnetic-mini-air-01-500x500.webp',
    description:
      'Pocket-friendly Baseus Magnetic Mini 10,000mAh MagSafe wireless power bank with strong N52 magnets (15W/7.5W wireless + 20W PD USB-C wired fast charging) that never blocks iPhone camera lenses.',
    warranty: '6 Months Official Warranty',
    variants: [
      {
        name: 'Cosmic Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/power-bank/baseus/magnetic-mini-air/magnetic-mini-air-01-500x500.webp',
      },
    ],
    specs: [
      { key: 'Battery Capacity', value: '10,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '20W PD + 15W MagSafe Wireless', isHighlight: true },
      { key: 'Output Ports', value: 'MagSafe Wireless + USB Type-C', isHighlight: true },
      { key: 'Safety Materials', value: 'Silicone Grip + Fireproof PC', isHighlight: false },
    ],
  },
  {
    handle: 'ugreen-nexode-20000mah-100w-pb720',
    sourceKey: 'tb:ugreen:nexode-100w-20k',
    sourceUrl: 'https://www.ugreen.com',
    categoryId: 'powerbanks',
    brand: 'UGREEN',
    title: 'UGREEN Nexode 20,000mAh 100W Smart Display',
    titleBn: 'ইউজিরিন নেক্সোড ২০,০০০mAh ১০০W স্মার্ট ডিসপ্লে',
    sku: 'UGR-PB720-20K',
    sourceCnyMin: 215,
    sourceCnyMax: 238,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/power-bank/ugreen/nexode-pb722/nexode-pb722-01-500x500.webp',
    description:
      'Vertical column UGREEN Nexode 20,000mAh 100W power bank with smart TFT display showing per-port real-time wattage/voltage curves, 100W USB-C PD 3.0 laptop charging, and 65W rapid self-recharge.',
    warranty: '1 Year Brand Warranty',
    variants: [{ name: 'Space Grey', colorHex: '#475569', skuSuffix: 'GRY' }],
    specs: [
      { key: 'Battery Capacity', value: '20,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '100W PD 3.0 Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: '2x USB-C + USB-A', isHighlight: true },
      { key: 'Display', value: 'Smart TFT Wattage Display', isHighlight: false },
    ],
  },
  {
    handle: 'ugreen-uno-10000mah-30w-robot-magnetic',
    sourceKey: 'tb:ugreen:uno-10k-robot',
    sourceUrl: 'https://www.ugreen.com',
    categoryId: 'powerbanks',
    brand: 'UGREEN',
    title: 'UGREEN Uno 10,000mAh 30W Robot Magnetic',
    titleBn: 'ইউজিরিন উনো ১০,০০০mAh ৩০W রোবট ম্যাগনেটিক',
    sku: 'UGR-UNO10K-30W',
    sourceCnyMin: 168,
    sourceCnyMax: 185,
    imageUrl:
      'https://www.ugreen.com/cdn/shop/files/45ec4eed5a707734f0e3bb302aae2252.webp?v=1766052087',
    description:
      'Playful UGREEN Uno 10,000mAh 30W Robot Power Bank with expressive TFT emoji face display, MagSafe wireless magnetic snap or 30W built-in USB-C cable, and foldable metal kickstand.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Space Grey / Black', colorHex: '#334155', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '10,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '30W PD + Qi2 Magnetic Wireless', isHighlight: true },
      { key: 'Output Ports', value: 'Built-in USB-C + MagSafe + USB-C', isHighlight: true },
      { key: 'Display', value: 'Robot TFT Emoji Status Display', isHighlight: false },
    ],
  },
  {
    handle: 'anker-zolo-10000mah-30w-usb-c',
    sourceKey: 'tb:anker:zolo-10k-30w',
    sourceUrl: 'https://www.anker.com',
    categoryId: 'powerbanks',
    brand: 'Anker',
    title: 'Anker Zolo 10,000mAh 30W Built-in USB-C',
    titleBn: 'অ্যাংকার জোলো ১০,০০০mAh ৩০W বিল্ট-ইন USB-C',
    sku: 'ANK-ZOLO10K-30W',
    sourceCnyMin: 118,
    sourceCnyMax: 132,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/power-bank/anker/zolo-10k/zolo-10k-500x500.webp',
    description:
      'Ultra-compact Anker Zolo 10,000mAh power bank featuring an integrated 10,000+ bend braided USB-C lanyard cable, 30W bidirectional fast charging, and ActiveShield 2.0 thermal guard.',
    warranty: '18 Months Official Warranty',
    variants: [
      {
        name: 'Black',
        colorHex: '#141419',
        skuSuffix: 'BLK',
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/power-bank/anker/zolo-10k/zolo-10k-500x500.webp',
      },
    ],
    specs: [
      { key: 'Battery Capacity', value: '10,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '30W Bidirectional PD Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: 'Built-in USB-C Cable + USB-C + USB-A', isHighlight: true },
      { key: 'Safety', value: 'Anker ActiveShield 2.0', isHighlight: false },
    ],
  },
  {
    handle: 'cuktech-10-10000mah-100w-pd31',
    sourceKey: 'tb:cuktech:cuktech-10-10k',
    sourceUrl: 'https://cuktech.com',
    categoryId: 'powerbanks',
    brand: 'Cuktech',
    title: 'Cuktech 10 10,000mAh 100W PD 3.1',
    titleBn: 'কুকটেক ১০ ১০,০০০mAh ১০০W PD 3.1',
    sku: 'CTK-10-100W',
    sourceCnyMin: 168,
    sourceCnyMax: 189,
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0727/1501/0367/files/6391ace427ade714b70fb966024ae804_4649d2fa-35e7-4771-be0e-0e01d4394315.jpg?v=1715750701',
    description:
      'Xiaomi-ecosystem Cuktech 10 pocket beast pushing 100W PD 3.1 / 120W HyperCharge single-port output from a 10,000mAh automotive-grade 21700 cell pack with crisp real-time TFT telemetry screen.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Titanium Silver-Grey', colorHex: '#64748B', skuSuffix: 'GRY' },
    ],
    specs: [
      { key: 'Battery Capacity', value: '10,000mAh (21700 High-Rate Cells)', isHighlight: true },
      { key: 'Fast Charging Output', value: '100W PD 3.1 / 150W Total Max', isHighlight: true },
      { key: 'Output Ports', value: 'USB-C (100W) + USB-A (33W)', isHighlight: true },
      { key: 'Display', value: 'Color TFT Live Current/Voltage Screen', isHighlight: false },
    ],
  },
  {
    handle: 'romoss-sense-8p-plus-30000mah',
    sourceKey: 'tb:romoss:sense-8p-plus-30k',
    sourceUrl: 'https://www.romoss.com',
    categoryId: 'powerbanks',
    brand: 'Romoss',
    title: 'Romoss Sense 8P+ 30,000mAh 22.5W',
    titleBn: 'রোমস সেন্স ৮পি+ ৩০,০০০mAh ২২.৫W',
    sku: 'RMS-SENSE8P-30K',
    sourceCnyMin: 95,
    sourceCnyMax: 108,
    imageUrl:
      'https://img.drz.lazcdn.com/static/pk/p/f01fdbd2ec20a3354ded99d72dfce421.jpg_720x720q80.jpg',
    description:
      'Massive 30,000mAh Romoss Sense 8P+ marathon backup power bank with 22.5W SuperCharge / 18W PD fast charging, mirror-finish digital LED display, and 3 inputs (USB-C, Micro, Lightning) + 3 outputs.',
    warranty: '6 Months Official Warranty',
    variants: [{ name: 'Ceramic White', colorHex: '#F4F4F5', skuSuffix: 'WHT' }],
    specs: [
      { key: 'Battery Capacity', value: '30,000mAh', isHighlight: true },
      { key: 'Fast Charging Output', value: '22.5W SCP / 18W PD Fast Charge', isHighlight: true },
      { key: 'Output Ports', value: 'USB Type-C + Dual USB-A', isHighlight: true },
      { key: 'Display', value: 'LED Digital Percentage Display', isHighlight: false },
    ],
  },

  // =========================================================================
  // 4. SMART GLASSES (5 Models)
  // =========================================================================
  {
    handle: 'xiaomi-mijia-smart-audio-glasses-interchangeable',
    sourceKey: 'tb:mijia:smart-audio-glasses-pro',
    sourceUrl: 'https://www.mi.com',
    categoryId: 'smartglasses',
    brand: 'Xiaomi Mijia',
    title: 'Xiaomi Mijia Smart Audio Glasses (Interchangeable Frame)',
    titleBn: 'শাওমি মিজিয়া স্মার্ট অডিও গ্লাস (ইন্টারচেঞ্জেবল ফ্রেম)',
    sku: 'MIJ-SG-PRO',
    sourceCnyMin: 459,
    sourceCnyMax: 499,
    imageUrl:
      'https://i02.appmifile.com/mi-com-product/fly-birds/mijia-smart-audio-glasses/m/c33664d04e879bc3b9f7caa16454c85c.jpg',
    description:
      'Xiaomi Mijia Smart Audio Glasses featuring patented quick-release interchangeable frames, 37.7g featherweight build, SLS0820 directional open-ear acoustic system, dual-mic ENC calls, and 10H audio playback.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Classic Browline Black', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Audio System', value: 'Open-Ear Directional SLS0820 Audio', isHighlight: true },
      { key: 'Battery Backup', value: '10H Audio / 24H Daily / 11d Standby', isHighlight: true },
      { key: 'Frame Design', value: 'Quick-Swap Interchangeable Hinge', isHighlight: true },
      { key: 'Water Resistance', value: 'IP54 Dust & Splash Proof', isHighlight: false },
      { key: 'Weight', value: '37.7g Ultralight', isHighlight: false },
    ],
  },
  {
    handle: 'mijia-smart-audio-glasses-enjoy-edition',
    sourceKey: 'tb:mijia:smart-audio-glasses-enjoy',
    sourceUrl: 'https://www.mi.com',
    categoryId: 'smartglasses',
    brand: 'Xiaomi Mijia',
    title: 'Mijia Smart Audio Glasses Enjoy Edition',
    titleBn: 'মিজিয়া স্মার্ট অডিও গ্লাস এনজয় এডিশন',
    sku: 'MIJ-SG-ENJOY',
    sourceCnyMin: 399,
    sourceCnyMax: 429,
    imageUrl:
      'https://www.startech.com.bd/image/cache/catalog/daily-lifestyle/xo-01/e13/e13-01-500x500.webp',
    description:
      'Mijia Smart Audio Glasses Enjoy Edition combining 38.1g ergonomic temples, ultrasonic open-ear air conduction audio with inverse acoustic privacy field, dual-device Bluetooth 5.2, and touch slide temple controls.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Round Black', colorHex: '#141419', skuSuffix: 'RND' },
    ],
    specs: [
      { key: 'Audio System', value: 'Air-Conduction + Anti-Leakage Privacy', isHighlight: true },
      { key: 'Battery Backup', value: '10H Playback / 11d Standby', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.2 Dual-Device', isHighlight: true },
      { key: 'Water Resistance', value: 'IP54', isHighlight: false },
      { key: 'Lens Type', value: 'Anti-Blue Light / UV400 Ready', isHighlight: false },
    ],
  },
  {
    handle: 'lenovo-lecoo-c8-polarized-sunglasses',
    sourceKey: 'tb:lenovo:lecoo-c8',
    sourceUrl: 'https://www.lenovo.com',
    categoryId: 'smartglasses',
    brand: 'Lenovo',
    title: 'Lenovo Lecoo C8 Polarized Audio Sunglasses',
    titleBn: 'লেনোভো লেকু C8 পোলারাইজড অডিও সানগ্লাস',
    sku: 'LEN-C8-BLK',
    sourceCnyMin: 98,
    sourceCnyMax: 112,
    imageUrl:
      'https://img.drz.lazcdn.com/static/bd/p/62bffb8384e29df516671a05558f06a8.jpg_720x720q80.jpg',
    description:
      'Budget-friendly Lenovo Lecoo C8 polarized UV400 audio sunglasses with dual directional open-ear drivers, hands-free Bluetooth calling, one-button voice assistant trigger, and ultralight 31g TR90 sport frame.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Matte Black (Polarized Dark)', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Lens Type', value: 'Polarized TAC UV400 Glare-Shield', isHighlight: true },
      { key: 'Audio System', value: 'Open-Ear Dual Stereo Speakers', isHighlight: true },
      { key: 'Frame Material', value: 'TR90 Ultralight (31g)', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.0', isHighlight: false },
      { key: 'Battery Backup', value: '5H Music / USB Fast Charge', isHighlight: false },
    ],
  },
  {
    handle: 'lenovo-mg10-open-ear-smart-glasses',
    sourceKey: 'tb:lenovo:mg10',
    sourceUrl: 'https://www.lenovo.com',
    categoryId: 'smartglasses',
    brand: 'Lenovo',
    title: 'Lenovo MG10 Open-Ear Smart Glasses',
    titleBn: 'লেনোভো MG10 ওপেন-ইয়ার স্মার্ট গ্লাস',
    sku: 'LEN-MG10-BLK',
    sourceCnyMin: 118,
    sourceCnyMax: 132,
    imageUrl:
      'https://i0.wp.com/garegear.com/wp-content/uploads/2024/05/MG10-Smart-Music-Sunglasses-Earphones-Wireless-Bluetooth-Headset-HIFI-Sound-Headphone-Driving-Glasses-Hands-free-Call.webp?fit=1000%2C1000&ssl=1',
    description:
      'Lenovo Thinkplus MG10 driving & everyday smart eyewear built with UV400 tinted / anti-blue-light lenses, Hi-Fi open-ear speakers, magnetic charging temple contact, and IPX5 sweat protection.',
    warranty: '6 Months Official Warranty',
    variants: [
      { name: 'Wayfarer Black (UV400)', colorHex: '#141419', skuSuffix: 'BLK' },
    ],
    specs: [
      { key: 'Lens Type', value: 'Anti-Blue Light / Polarized UV400', isHighlight: true },
      { key: 'Audio System', value: 'Hi-Fi Open-Ear Acoustic Temple', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
      { key: 'Water Resistance', value: 'IPX5 Waterproof', isHighlight: false },
      { key: 'Battery Backup', value: '6H Playback (Magnetic Charge)', isHighlight: false },
    ],
  },
  {
    handle: 'huawei-eyewear-2-titanium-frame',
    sourceKey: 'tb:huawei:eyewear-2',
    sourceUrl: 'https://consumer.huawei.com',
    categoryId: 'smartglasses',
    brand: 'Huawei',
    title: 'Huawei Eyewear 2 Open-Ear Titanium Frame',
    titleBn: 'হুয়াওয়ে আইওয়্যার ২ ওপেন-ইয়ার টাইটানিয়াম ফ্রেম',
    sku: 'HW-EYE2-TIT',
    sourceCnyMin: 1180,
    sourceCnyMax: 1290,
    imageUrl:
      'https://consumer.huawei.com/dam/content/dam/huawei-cbg-site/common/mkt/pdp/audio/huawei-eyewear-2/new/img/kv/huawei-eyewear-2-kv.jpg',
    description:
      'Ultra-premium Huawei Eyewear 2 crafted with featherweight beta-titanium frame (~4.7g without lenses), co-directional dual-diaphragm acoustic driver with up to 15dB call privacy isolation, HarmonyOS multi-device audio, and 11H battery.',
    warranty: '1 Year Brand Warranty',
    variants: [
      { name: 'Titanium Silver Half-Frame', colorHex: '#94A3B8', skuSuffix: 'SLV' },
    ],
    specs: [
      { key: 'Audio System', value: 'Co-Directional Dual-Diaphragm + Privacy', isHighlight: true },
      { key: 'Battery Backup', value: '11H Music / 9H Talk (Fast Charge)', isHighlight: true },
      { key: 'Frame Material', value: 'Aerospace Beta-Titanium', isHighlight: true },
      { key: 'Connectivity', value: 'Bluetooth 5.3 Dual-Device', isHighlight: false },
      { key: 'Water Resistance', value: 'IP54', isHighlight: false },
    ],
  },
];

export const TAOBAO_PRESET_COUNTS: Record<TaobaoCatalogPresetScope, number> = {
  all: TAOBAO_MULTI_BRAND_CATALOG.length,
  audio: TAOBAO_MULTI_BRAND_CATALOG.filter((m) => m.categoryId === 'audio').length,
  wearables: TAOBAO_MULTI_BRAND_CATALOG.filter((m) => m.categoryId === 'wearables').length,
  powerbanks: TAOBAO_MULTI_BRAND_CATALOG.filter((m) => m.categoryId === 'powerbanks').length,
  smartglasses: TAOBAO_MULTI_BRAND_CATALOG.filter((m) => m.categoryId === 'smartglasses').length,
};

/**
 * Generates editable `TaobaoImportDraft[]` across all 4 strict Miles TECH categories
 * (or a single category) with CNY -> BDT landed cost (`minPrice`), selling price
 * (`mainPrice` / `maxPrice`), exact Admin profit (`profitAmount` & `profitPercent`),
 * and anti-duplicate checking against live Firestore (`miles-tech-123`) products.
 */
export function buildTaobaoCatalogPresetDrafts(
  scope: TaobaoCatalogPresetScope,
  existingProducts: Product[],
  config: TaobaoPricingConfig = DEFAULT_TAOBAO_PRICING_CONFIG
): TaobaoImportDraft[] {
  const items =
    scope === 'all'
      ? TAOBAO_MULTI_BRAND_CATALOG
      : TAOBAO_MULTI_BRAND_CATALOG.filter((item) => item.categoryId === scope);

  const drafts: TaobaoImportDraft[] = [];

  for (const item of items) {
    const catMeta = ALLOWED_ACCESSORY_CATEGORIES[item.categoryId];
    const pricing = calculateTaobaoBdtPricing(
      item.sourceCnyMin,
      item.sourceCnyMax,
      config
    );

    const rawVariants: ProductVariant[] = item.variants.map((v, idx) => {
      const vp = v.cnyOffset
        ? calculateTaobaoBdtPricing(
            item.sourceCnyMin + v.cnyOffset,
            item.sourceCnyMax + v.cnyOffset,
            config
          )
        : pricing;
      return {
        variantId: `tb_var_${item.handle}_${idx + 1}`,
        name: v.name,
        variantType: 'Color',
        colorHex: v.colorHex,
        price: vp.maxPrice,
        stockQuantity: 10,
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
    item.specs.forEach((sp) => {
      specMap[sp.key] = sp.value;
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
        sourceKey: item.sourceKey,
        categoryId: item.categoryId,
      },
      existingProducts
    );

    if (!duplicate.isDuplicate) {
      const batchDup = drafts.find(
        (prev) =>
          (prev.sourceKey && prev.sourceKey === item.sourceKey) ||
          normalizeDuplicateTitle(prev.title) === normalizeDuplicateTitle(item.title)
      );
      if (batchDup) {
        duplicate = {
          isDuplicate: true,
          matchReason: 'batch',
          matchedTitle: batchDup.title,
        };
      }
    }

    const originalPrice =
      pricing.maxPrice > 0 ? Math.round((pricing.maxPrice * 1.18) / 10) * 10 : undefined;

    drafts.push({
      draftId: `tb_preset_${item.handle}_${drafts.length}`,
      rawSnippet: `${item.title} ¥${item.sourceCnyMin}`,
      sourceUrl: item.sourceUrl,
      sourceKey: item.sourceKey,
      title: item.title,
      titleBn: item.titleBn,
      brand: item.brand,
      sku: item.sku,
      categoryId: item.categoryId,
      categoryName: catMeta.nameEn,
      cnyMin: item.sourceCnyMin,
      cnyMax: item.sourceCnyMax,
      minPrice: pricing.minPrice,
      mainPrice: pricing.mainPrice,
      maxPrice: pricing.maxPrice,
      originalPrice:
        originalPrice && originalPrice > pricing.maxPrice
          ? originalPrice
          : undefined,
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
