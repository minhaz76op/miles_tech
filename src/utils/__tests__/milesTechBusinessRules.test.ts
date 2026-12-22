import { describe, expect, it } from 'vitest';
import { formatPrice, toBanglaNumerals } from '../priceFormatter';
import {
  formatAccountNumber,
  isValidBdPhone,
  maskAccountNumber,
  toDisplayBdPhone,
  toE164BdPhone,
} from '../phoneValidator';
import {
  BANGLADESH_DIVISIONS,
  isInsideDhakaLocation,
} from '../bangladeshLocations';
import {
  calculateCashout,
  calculateDeliveryFee,
  filterAndSortProducts,
  isProductInStock,
  resolveCanonicalCategoryId,
} from '../checkoutMath';
import { computeLiveCatalogFacets } from '../facetUtils';
import { ADMIN_EMAIL, isAdminEmail, isAdminUser } from '../../firebase/config';
import { mapFirestoreOrder, mapFirestoreProduct, mapFirestorePromoCode, normalizeOrderStatus } from '../../firebase/mappers';
import {
  buildSearchKeywords,
  calculateDiscountPercent,
  computeVariantFinalPrice,
  generateProductSku,
  generateVariantSku,
  isValidImageUrl,
} from '../productEditorUtils';
import {
  formatFileSize,
  getImageUploadProviderLabel,
  MAX_IMAGE_FILE_SIZE_BYTES,
  resolveImageUploadConfig,
  uploadProductImageFile,
  validateImageFile,
} from '../../services/imageUploadService';
import {
  extractKeyHighlightSpecs,
  findDuplicateSpecKeys,
  getCategorySpecPack,
  getPresetValuesForKey,
  groupProductSpecsBySection,
  hydrateSpecRows,
  mergePresetSpecsWithoutDuplicates,
  reorderSpecRows,
  serializeSpecRows,
} from '../specPresets';
import { STORE_CATEGORIES } from '../../data/storefrontConfig';
import {
  calculateTaobaoBdtPricing,
  classifyAccessoryCategory,
  computeAdminPricingSummary,
  findDuplicateProduct,
  getCustomerDisplayPrice,
  parseTaobaoListingsToDrafts,
} from '../taobaoImporterUtils';
import {
  buildBdDraftFromMetadata,
  calculateBdSourcePricing,
  extractBdSourceKey,
  extractBdtPriceFromText,
  parseBdListingsToDrafts,
} from '../bdStoreImporterUtils';
import {
  calculateQcyUsdToBdtPricing,
  isOfficialQcyEarbud,
  parseQcyProductsToDrafts,
  stripHtmlToCleanText,
} from '../qcySyncUtils';
import {
  buildMultiBrandPresetDrafts,
  MULTI_BRAND_EARBUDS_CATALOG,
} from '../multiBrandCatalogUtils';
import {
  buildTaobaoCatalogPresetDrafts,
  TAOBAO_MULTI_BRAND_CATALOG,
  TAOBAO_PRESET_COUNTS,
} from '../taobaoCatalogPresets';
import {
  normalizeAddressForFirestore,
  sanitizeFirestoreData,
} from '../firestoreSanitizer';
import {
  resolveVariantGalleryIndex,
  sanitizeProductVariants,
} from '../variantUtils';
import {
  findOpaqueSubjectBounds,
  removeLightStudioBackgroundFromPixels,
} from '../transparentProductImage';
import {
  buildComponentCompareMatrix,
  parseSpecMetric,
  parseWarrantyMonths,
} from '../compareEngine';
import {
  evaluatePromoCode,
  getPromoStatus,
  normalizePromoCode,
  validatePromoDraft,
} from '../promoCodeUtils';
import {
  DEFAULT_ACCESSORY_SUGGESTIONS,
  isLegacyDummyAddress,
  isLegacyDummyPaymentMethod,
  sanitizeAddresses,
  sanitizePaymentMethods,
  sanitizeRecentSearches,
  sanitizeWishlistIds,
} from '../userStateSanitizers';
import type { Product } from '../../types/models';

const TEST_PRODUCTS: Product[] = [
  {
    id: 'p_1',
    title: 'Miles Pro TWS Earbuds ANC',
    titleBn: 'মাইলস প্রো ইয়ারবাড',
    description: 'ANC Earbuds',
    brand: 'Miles TECH',
    categoryId: 'audio',
    categoryName: 'Wireless Earbuds',
    basePrice: 2490,
    originalPrice: 3200,
    discountPercent: 22,
    imageUrl: 'https://example.com/earbuds.webp',
    images: ['https://example.com/earbuds.webp'],
    variants: [
      {
        variantId: 'v1',
        name: 'Black',
        price: 2490,
        stockQuantity: 10,
        sku: 'SKU-1',
      },
    ],
    isImportedFromChina: true,
    isPreOrder: false,
    estimatedDeliveryDays: '2-3 Days',
    warranty: '6 Months',
    specifications: {},
    ratingAvg: 4.8,
    ratingCount: 50,
    salesCount: 300,
    inStock: true,
    isFeatured: true,
    isFlashSale: true,
    isBestSeller: true,
    isNewArrival: false,
    isActive: true,
    createdAtMillis: 1000,
  },
  {
    id: 'p_2',
    title: 'Miles Horizon Smartwatch',
    titleBn: 'মাইলস হরাইজন স্মার্টওয়াচ',
    description: 'AMOLED Watch',
    brand: 'Miles TECH',
    categoryId: 'wearables',
    categoryName: 'Smartwatches',
    basePrice: 3850,
    originalPrice: 4500,
    discountPercent: 14,
    imageUrl: 'https://example.com/watch.webp',
    images: ['https://example.com/watch.webp'],
    variants: [
      {
        variantId: 'v2',
        name: 'Orange',
        price: 3850,
        stockQuantity: 5,
        sku: 'SKU-2',
      },
    ],
    isImportedFromChina: true,
    isPreOrder: false,
    estimatedDeliveryDays: '2-3 Days',
    warranty: '1 Year',
    specifications: {},
    ratingAvg: 4.9,
    ratingCount: 90,
    salesCount: 500,
    inStock: false,
    isFeatured: true,
    isFlashSale: false,
    isBestSeller: true,
    isNewArrival: true,
    isActive: true,
    createdAtMillis: 2000,
  },
  {
    id: 'p_3',
    title: 'Miles 65W GaN Charger',
    description: 'Fast charger',
    brand: 'Miles TECH',
    categoryId: 'accessories',
    categoryName: 'Power & Cables',
    basePrice: 1890,
    discountPercent: 0,
    imageUrl: 'https://example.com/charger.webp',
    images: ['https://example.com/charger.webp'],
    variants: [
      {
        variantId: 'v3',
        name: 'Black',
        price: 1890,
        stockQuantity: 20,
        sku: 'SKU-3',
      },
    ],
    isImportedFromChina: true,
    isPreOrder: false,
    estimatedDeliveryDays: '2-3 Days',
    warranty: '1 Year',
    specifications: {},
    ratingAvg: 4.7,
    ratingCount: 25,
    salesCount: 150,
    inStock: true,
    isFeatured: false,
    isFlashSale: false,
    isBestSeller: false,
    isNewArrival: true,
    isActive: true,
    createdAtMillis: 3000,
  },
];

describe('Admin Access Control & Firestore Mappers', () => {
  it('strictly authorizes only milestechofficial@gmail.com via isAdminUser and isAdminEmail', () => {
    expect(ADMIN_EMAIL).toBe('milestechofficial@gmail.com');
    expect(isAdminUser({ email: 'milestechofficial@gmail.com' })).toBe(true);
    expect(isAdminUser({ email: '  MILEStechOfficial@Gmail.com  ' })).toBe(true);
    expect(isAdminUser({ email: 'admin@milestech.bd' })).toBe(false);
    expect(isAdminUser({ email: 'customer@gmail.com' })).toBe(false);
    expect(isAdminUser({ email: null })).toBe(false);
    expect(isAdminUser(null)).toBe(false);
    expect(isAdminUser(undefined)).toBe(false);
    expect(isAdminEmail('milestechofficial@gmail.com')).toBe(true);
    expect(isAdminEmail(null)).toBe(false);
  });

  it('normalizes order statuses including legacy Android PROCESSING -> CONFIRMED', () => {
    expect(normalizeOrderStatus('PENDING')).toBe('PENDING');
    expect(normalizeOrderStatus('PROCESSING')).toBe('CONFIRMED');
    expect(normalizeOrderStatus('Confirmed')).toBe('CONFIRMED');
    expect(normalizeOrderStatus('SHIPPED')).toBe('SHIPPED');
    expect(normalizeOrderStatus('DELIVERED')).toBe('DELIVERED');
    expect(normalizeOrderStatus('CANCELLED')).toBe('CANCELLED');
  });

  it('maps Firestore product docs with storefront flags and imageUrl cleanly', () => {
    const mapped = mapFirestoreProduct('doc_123', {
      title: 'Miles Ultra Buds',
      basePrice: 2990,
      originalPrice: 3500,
      imageUrl: 'https://cdn.example.com/buds.webp',
      inStock: true,
      isFlashSale: true,
      isBestSeller: false,
      isNewArrival: true,
      variants: [{ variantId: 'v1', name: 'Black', price: 2990, stockQuantity: 8, sku: 'S1' }],
    });
    expect(mapped).not.toBeNull();
    expect(mapped?.id).toBe('doc_123');
    expect(mapped?.imageUrl).toBe('https://cdn.example.com/buds.webp');
    expect(mapped?.isFlashSale).toBe(true);
    expect(mapped?.isNewArrival).toBe(true);
    expect(mapped?.discountPercent).toBe(15);
  });
});

describe('PriceFormatter (Android parity)', () => {
  it('formats standard BDT amounts with US commas and ৳ symbol', () => {
    expect(formatPrice(2490)).toBe('৳ 2,490');
    expect(formatPrice(999)).toBe('৳ 999');
    expect(formatPrice(150000)).toBe('৳ 150,000');
    expect(formatPrice(0)).toBe('৳ 0');
  });

  it('converts digits to Bangla numerals when inBangla is true', () => {
    expect(formatPrice(2490, true)).toBe('৳ ২,৪৯০');
    expect(formatPrice(0, true)).toBe('৳ ০');
    expect(toBanglaNumerals('0123456789')).toBe('০১২৩৪৫৬৭৮৯');
  });
});

describe('PhoneNumberValidator & PaymentAccount formatting (Android parity)', () => {
  it('accepts valid Bangladeshi mobile operator numbers', () => {
    const valid = [
      '01712345678',
      '01312345678',
      '01812345678',
      '01612345678',
      '01912345678',
      '01412345678',
      '01512345678',
      '+8801712345678',
      '8801812345678',
      '01712-345678',
      '+88 01712-345678',
    ];
    for (const num of valid) {
      expect(isValidBdPhone(num)).toBe(true);
    }
  });

  it('rejects invalid operator codes, lengths, and non-numeric strings', () => {
    const invalid = [
      '01212345678',
      '01012345678',
      '01112345678',
      '017123456',
      '017123456789',
      '0171234567a',
      '',
      '   ',
      null,
    ];
    for (const num of invalid) {
      expect(isValidBdPhone(num)).toBe(false);
    }
  });

  it('normalizes E.164, display format, and masked account numbers', () => {
    expect(toE164BdPhone('01712345678')).toBe('+8801712345678');
    expect(toDisplayBdPhone('+8801712345678')).toBe('01712-345678');
    expect(maskAccountNumber('01757415576')).toBe('017 **** 5576');
    expect(formatAccountNumber('01757415576')).toBe('01757-415576');
  });
});

describe('BangladeshLocations, Delivery Fee & bKash/Nagad Cashout Math', () => {
  it('contains all 8 divisions and 64 districts', () => {
    expect(BANGLADESH_DIVISIONS).toHaveLength(8);
    const totalDistricts = BANGLADESH_DIVISIONS.reduce(
      (sum, d) => sum + d.districts.length,
      0
    );
    expect(totalDistricts).toBe(64);
  });

  it('correctly distinguishes Inside Dhaka vs Outside Dhaka', () => {
    expect(isInsideDhakaLocation('Dhaka', 'Dhaka')).toBe(true);
    expect(isInsideDhakaLocation('ঢাকা', 'ঢাকা')).toBe(true);
    expect(isInsideDhakaLocation('Dhaka', 'Gazipur')).toBe(false);
    expect(isInsideDhakaLocation('Chattogram', 'Chattogram')).toBe(false);
  });

  it('calculates delivery fee with ৳3,000 free threshold', () => {
    expect(calculateDeliveryFee(true, 2490)).toBe(70);
    expect(calculateDeliveryFee(false, 2490)).toBe(130);
    expect(calculateDeliveryFee(true, 3000)).toBe(0);
    expect(calculateDeliveryFee(false, 3500)).toBe(0);
  });

  it('calculates bKash 1.85% ceil cashout fee accurately', () => {
    const res = calculateCashout('BKASH', 2560, 0.0185, 0.0145);
    expect(res.cashoutCharge).toBe(48);
    expect(res.cashoutProvider).toBe('bKash');
    expect(2560 + res.cashoutCharge).toBe(2608);
  });

  it('calculates Nagad 1.45% ceil cashout fee accurately', () => {
    const res = calculateCashout('NAGAD', 2560, 0.0185, 0.0145);
    expect(res.cashoutCharge).toBe(38);
    expect(res.cashoutProvider).toBe('Nagad');
    expect(2560 + res.cashoutCharge).toBe(2598);
  });

  it('calculates zero cashout charge for Cash on Delivery', () => {
    const res = calculateCashout('CASH_ON_DELIVERY', 2560);
    expect(res.cashoutCharge).toBe(0);
    expect(res.cashoutProvider).toBeNull();
  });
});

describe('Daraz-Style Sorting, inStock Flag & Category Filtering', () => {
  const baseFilter = {
    query: '',
    categoryId: null,
    brand: null,
    minPrice: null,
    maxPrice: null,
    inStockOnly: false,
    sortOption: 'POPULARITY' as const,
  };

  it('sorts Price: Low to High and High to Low accurately', () => {
    const lowToHigh = filterAndSortProducts(TEST_PRODUCTS, {
      ...baseFilter,
      sortOption: 'PRICE_LOW_TO_HIGH',
    });
    expect(lowToHigh.map((p) => p.id)).toEqual(['p_3', 'p_1', 'p_2']);

    const highToLow = filterAndSortProducts(TEST_PRODUCTS, {
      ...baseFilter,
      sortOption: 'PRICE_HIGH_TO_LOW',
    });
    expect(highToLow.map((p) => p.id)).toEqual(['p_2', 'p_1', 'p_3']);
  });

  it('respects admin inStock toggle and bilingual/alias filtering', () => {
    expect(isProductInStock(TEST_PRODUCTS[1])).toBe(false);
    const inStock = filterAndSortProducts(TEST_PRODUCTS, {
      ...baseFilter,
      inStockOnly: true,
    });
    expect(inStock.map((p) => p.id)).toEqual(['p_1', 'p_3']);

    const earbuds = filterAndSortProducts(TEST_PRODUCTS, {
      ...baseFilter,
      categoryId: 'tws',
    });
    expect(earbuds.map((p) => p.id)).toEqual(['p_1']);

    const banglaQuery = filterAndSortProducts(TEST_PRODUCTS, {
      ...baseFilter,
      query: 'স্মার্টওয়াচ',
    });
    expect(banglaQuery.map((p) => p.id)).toEqual(['p_2']);
  });
});

describe('Advanced Product Editor Utilities & Firestore Compatibility', () => {
  const defaultSearchFilter = {
    query: '',
    categoryId: null,
    brand: null,
    minPrice: null,
    maxPrice: null,
    inStockOnly: false,
    sortOption: 'POPULARITY' as const,
  };

  it('calculates discount percent cleanly when originalPrice > sellingPrice', () => {
    expect(calculateDiscountPercent(2490, 3200)).toBe(22);
    expect(calculateDiscountPercent(2000, 4000)).toBe(50);
    expect(calculateDiscountPercent(2000, 2000)).toBe(0);
    expect(calculateDiscountPercent(2000, 1500)).toBe(0);
    expect(calculateDiscountPercent(2000, undefined)).toBe(0);
    expect(calculateDiscountPercent(0, 3000)).toBe(0);
  });

  it('computes variant final price for base, override, and offset modes', () => {
    expect(computeVariantFinalPrice(2500, null, null)).toBe(2500);
    expect(computeVariantFinalPrice(2500, 2890, null)).toBe(2890);
    expect(computeVariantFinalPrice(2500, null, 350)).toBe(2850);
    expect(computeVariantFinalPrice(2500, null, -200)).toBe(2300);
    expect(computeVariantFinalPrice(2500, null, -5000)).toBe(1);
  });

  it('auto-generates clean deterministic-format product and variant SKUs', () => {
    const sku = generateProductSku('Miles TECH', 'audio', 'AirPods Pro 2 ANC');
    expect(sku).toMatch(/^MI-AUD-PRO-\d{4}$/);
    expect(generateVariantSku(sku, 'Space Black', 0)).toBe(`${sku}-SPAC`);
    expect(generateVariantSku(sku, '', 2)).toBe(`${sku}-V3`);
  });

  it('normalizes and deduplicates searchKeywords across title, brand, SKU, specs, and variants', () => {
    const keywords = buildSearchKeywords({
      title: 'Miles Horizon Ultra AMOLED Smartwatch',
      titleBn: 'মাইলস হরাইজন স্মার্টওয়াচ',
      brand: 'Miles TECH',
      categoryId: 'wearables',
      categoryName: 'Smartwatches',
      sku: 'MT-MIL-WEA-HOR-99X1',
      variants: [
        { name: 'Titanium Orange', specs: '49mm Titanium', sku: 'MT-WEA-TIT' },
      ],
      specifications: { Battery: '7 Days', WaterResistance: 'IP68' },
      customKeywords: ['Watch', 'AMOLED', 'smartwatch'],
    });
    expect(keywords).toContain('horizon');
    expect(keywords).toContain('amoled');
    expect(keywords).toContain('ip68');
    expect(keywords).toContain('mt-mil-wea-hor-99x1');
    expect(keywords).toContain('titanium');
    expect(keywords).toContain('মাইলস');
    expect(new Set(keywords).size).toBe(keywords.length);
  });

  it('validates image URLs safely (allows https/http and local /assets paths)', () => {
    expect(isValidImageUrl('https://cdn.milestech.bd/img/buds.webp')).toBe(true);
    expect(isValidImageUrl('http://localhost:5173/test.png')).toBe(true);
    expect(isValidImageUrl('/assets/placeholder.png')).toBe(true);
    expect(isValidImageUrl('')).toBe(false);
    expect(isValidImageUrl('not-a-url')).toBe(false);
    expect(isValidImageUrl('javascript:alert(1)')).toBe(false);
  });

  it('maps extended Firestore product docs (sku, searchKeywords, variantType, priceOffset, variant imageUrl) and matches search by SKU/keywords', () => {
    const mapped = mapFirestoreProduct('doc_adv_1', {
      sku: 'MT-MIL-AUD-PRO-77K2',
      title: 'Miles Sonic ANC Pro',
      basePrice: 3000,
      originalPrice: 4000,
      imageUrl: 'https://cdn.example.com/sonic-main.webp',
      images: [
        'https://cdn.example.com/sonic-main.webp',
        'https://cdn.example.com/sonic-case.webp',
      ],
      searchKeywords: ['anc', 'ldac', 'bluetooth', '5.4'],
      inStock: true,
      variants: [
        {
          variantId: 'v_blk',
          name: 'Space Black',
          variantType: 'Color',
          colorHex: '#141419',
          price: 3000,
          stockQuantity: 12,
          sku: 'MT-MIL-AUD-PRO-77K2-BLK',
          imageUrl: 'https://cdn.example.com/sonic-black.webp',
        },
        {
          variantId: 'v_pro',
          name: 'Titanium Edition',
          variantType: 'Edition',
          price: 3400,
          priceOffset: 400,
          stockQuantity: 5,
          sku: 'MT-MIL-AUD-PRO-77K2-TIT',
          imageUrl: 'https://cdn.example.com/sonic-titanium.webp',
        },
      ],
    });
    expect(mapped).not.toBeNull();
    expect(mapped?.sku).toBe('MT-MIL-AUD-PRO-77K2');
    expect(mapped?.discountPercent).toBe(25);
    expect(mapped?.searchKeywords).toEqual(['anc', 'ldac', 'bluetooth', '5.4']);
    expect(mapped?.variants[1].variantType).toBe('Edition');
    expect(mapped?.variants[1].priceOffset).toBe(400);
    expect(mapped?.variants[1].imageUrl).toBe(
      'https://cdn.example.com/sonic-titanium.webp'
    );

    const bySku = filterAndSortProducts([mapped!], {
      ...defaultSearchFilter,
      query: '77k2',
    });
    expect(bySku).toHaveLength(1);

    const byKeyword = filterAndSortProducts([mapped!], {
      ...defaultSearchFilter,
      query: 'ldac',
    });
    expect(byKeyword).toHaveLength(1);
  });
});

describe('Device Gallery Image Upload Service (ImgBB & Cloudinary)', () => {
  it('validates image file types, Android WebView extension fallback, and 10MB size limit', () => {
    expect(MAX_IMAGE_FILE_SIZE_BYTES).toBe(10 * 1024 * 1024);
    expect(
      validateImageFile({ name: 'buds.webp', type: 'image/webp', size: 320_000 })
        .valid
    ).toBe(true);
    expect(
      validateImageFile({ name: 'photo.jpg', type: '', size: 8_500_000 }).valid
    ).toBe(true);

    const badType = validateImageFile({
      name: 'invoice.pdf',
      type: 'application/pdf',
      size: 50_000,
    });
    expect(badType.valid).toBe(false);
    expect(badType.error).toContain('not a supported image');

    const tooLarge = validateImageFile({
      name: 'raw-camera.png',
      type: 'image/png',
      size: MAX_IMAGE_FILE_SIZE_BYTES + 1024,
    });
    expect(tooLarge.valid).toBe(false);
    expect(tooLarge.error).toContain('exceeds');

    const empty = validateImageFile({
      name: 'empty.jpg',
      type: 'image/jpeg',
      size: 0,
    });
    expect(empty.valid).toBe(false);
    expect(formatFileSize(1_572_864)).toBe('1.50 MB');
  });

  it('prioritizes ImgBB via VITE_IMGBB_API_KEY and respects VITE_IMAGE_UPLOAD_PROVIDER', () => {
    const none = resolveImageUploadConfig({});
    expect(none.provider).toBeNull();
    expect(getImageUploadProviderLabel(none)).toBeNull();

    const imgbb = resolveImageUploadConfig({
      VITE_IMGBB_API_KEY: 'test_imgbb_key',
      VITE_IMAGE_UPLOAD_PROVIDER: 'imgbb',
    });
    expect(imgbb.provider).toBe('imgbb');
    expect(getImageUploadProviderLabel(imgbb)).toBe('ImgBB Ready');

    const bothDefaultImgbb = resolveImageUploadConfig({
      VITE_CLOUDINARY_CLOUD_NAME: 'milestech',
      VITE_CLOUDINARY_UPLOAD_PRESET: 'unsigned_products',
      VITE_IMGBB_API_KEY: 'test_imgbb_key',
    });
    expect(bothDefaultImgbb.provider).toBe('imgbb');

    const preferCloud = resolveImageUploadConfig({
      VITE_CLOUDINARY_CLOUD_NAME: 'milestech',
      VITE_CLOUDINARY_UPLOAD_PRESET: 'unsigned_products',
      VITE_IMGBB_API_KEY: 'test_imgbb_key',
      VITE_IMAGE_UPLOAD_PROVIDER: 'cloudinary',
    });
    expect(preferCloud.provider).toBe('cloudinary');
    expect(getImageUploadProviderLabel(preferCloud)).toBe('Cloudinary Ready');
  });

  it('uploads FormData with image to ImgBB endpoint and returns HTTPS display_url/url', async () => {
    const captured: {
      url: string;
      method: string;
      formData: FormData | null;
    } = { url: '', method: '', formData: null };
    const progressValues: number[] = [];

    class MockXMLHttpRequest {
      status = 200;
      responseText = JSON.stringify({
        success: true,
        data: {
          display_url: 'https://i.ibb.co/abc123/miles-buds.jpg',
          url: 'https://i.ibb.co/abc123/miles-buds-full.jpg',
        },
      });
      timeout = 0;
      upload: { onprogress: ((ev: ProgressEvent) => void) | null } = {
        onprogress: null,
      };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      open(method: string, url: string) {
        captured.method = method;
        captured.url = url;
      }
      send(body: FormData) {
        captured.formData = body;
        this.upload.onprogress?.({
          lengthComputable: true,
          loaded: 50,
          total: 100,
        } as ProgressEvent);
        this.onload?.();
      }
      abort() {}
    }

    const prevXhr = globalThis.XMLHttpRequest;
    globalThis.XMLHttpRequest = MockXMLHttpRequest as unknown as typeof XMLHttpRequest;

    try {
      const file = new File([new Uint8Array([1, 2, 3, 4])], 'miles-buds.jpg', {
        type: 'image/jpeg',
      });
      const res = await uploadProductImageFile(file, {
        config: resolveImageUploadConfig({
          VITE_IMGBB_API_KEY: 'demo_key_999',
          VITE_IMAGE_UPLOAD_PROVIDER: 'imgbb',
        }),
        onProgress: (p) => progressValues.push(p),
      });

      expect(captured.method).toBe('POST');
      expect(captured.url).toBe('https://api.imgbb.com/1/upload?key=demo_key_999');
      expect(captured.formData?.get('image')).toBeInstanceOf(File);
      expect(res.provider).toBe('imgbb');
      expect(res.url).toBe('https://i.ibb.co/abc123/miles-buds.jpg');
      expect(progressValues).toContain(50);
      expect(progressValues[progressValues.length - 1]).toBe(100);
    } finally {
      globalThis.XMLHttpRequest = prevXhr;
    }
  });

  it('merges Firestore galleryUrls and imageUrl cleanly without duplicates', () => {
    const mapped = mapFirestoreProduct('doc_gal_1', {
      title: 'Miles MagSafe Power Bank',
      basePrice: 2290,
      imageUrl: 'https://i.ibb.co/main/powerbank.webp',
      galleryUrls: [
        'https://i.ibb.co/main/powerbank.webp',
        'https://i.ibb.co/gal/side.webp',
        'https://i.ibb.co/gal/ports.webp',
      ],
    });
    expect(mapped).not.toBeNull();
    expect(mapped?.imageUrl).toBe('https://i.ibb.co/main/powerbank.webp');
    expect(mapped?.galleryUrls).toEqual([
      'https://i.ibb.co/gal/side.webp',
      'https://i.ibb.co/gal/ports.webp',
    ]);
    expect(mapped?.images).toEqual([
      'https://i.ibb.co/main/powerbank.webp',
      'https://i.ibb.co/gal/side.webp',
      'https://i.ibb.co/gal/ports.webp',
    ]);
  });
});

describe('Gadget Specifications Builder (Presets, Reorder, Highlights & Android Schema)', () => {
  it('resolves category-aware packs and merges presets without duplicating keys', () => {
    const watchPack = getCategorySpecPack('wearables');
    expect(watchPack.label).toBe('Smartwatches');
    expect(watchPack.specs.some((s) => s.key === 'Display')).toBe(true);

    const existing = [
      {
        id: 'r1',
        key: 'display',
        value: '2.02" AMOLED',
        valueBn: '',
        isHighlight: true,
      },
    ];
    const merged = mergePresetSpecsWithoutDuplicates(existing, watchPack.specs);
    const displayCount = merged.filter(
      (r) => r.key.toLowerCase() === 'display'
    ).length;
    expect(displayCount).toBe(1);
    expect(merged.length).toBe(watchPack.specs.length);
  });

  it('returns smart dropdown value lists case-insensitively for all standard gadget keys', () => {
    expect(getPresetValuesForKey('Connectivity')).toContain('Bluetooth 5.4');
    expect(getPresetValuesForKey('CONNECTIVITY')).toContain('3.5mm Aux');
    expect(getPresetValuesForKey('warranty')).toContain('6 Months Official Warranty');
    expect(getPresetValuesForKey('Water Resistance')).toContain('IP68 (5ATM)');
    expect(getPresetValuesForKey('charging port')).toContain('Magnetic Pin');
    expect(getPresetValuesForKey('Noise Cancellation')).toContain('42dB Hybrid ANC');
    expect(getPresetValuesForKey('anc')).toContain('Quad-Mic ENC');
    expect(getPresetValuesForKey('DISPLAY')).toContain('AMOLED Always-On Display');
    expect(getPresetValuesForKey('Custom Unknown Key')).toBeNull();
  });

  it('detects duplicate keys, reorders rows cleanly, skips empty rows, and preserves Android specifications + structured specs', () => {
    const rows = [
      { id: '1', key: 'Connectivity', value: 'Bluetooth 5.4', valueBn: 'ব্লুটুথ ৫.৪', isHighlight: true },
      { id: '2', key: 'Battery', value: '', valueBn: '', isHighlight: false },
      { id: '3', key: 'connectivity', value: 'Bluetooth 5.3', valueBn: '', isHighlight: false },
      { id: '4', key: 'Warranty', value: '6 Months Official Warranty', valueBn: '৬ মাসের ওয়ারেন্টি', isHighlight: true },
    ];

    const dups = findDuplicateSpecKeys(rows);
    expect(dups.has('connectivity')).toBe(true);
    expect(dups.size).toBe(1);

    const reordered = reorderSpecRows(rows, 3, 0);
    expect(reordered[0].key).toBe('Warranty');
    expect(reordered[1].key).toBe('Connectivity');

    const { specifications, specs, skippedEmptyCount } = serializeSpecRows(reordered);
    expect(skippedEmptyCount).toBe(1);
    expect(specifications).toEqual({
      Warranty: '6 Months Official Warranty',
      connectivity: 'Bluetooth 5.3',
    });
    expect(specs).toHaveLength(2);
    expect(specs[0]).toEqual({
      key: 'Warranty',
      value: '6 Months Official Warranty',
      valueBn: '৬ মাসের ওয়ারেন্টি',
      isHighlight: true,
    });
  });

  it('hydrates Firestore products containing both structured specs and legacy Android specifications map', () => {
    const mapped = mapFirestoreProduct('doc_specs_1', {
      title: 'Miles Ultra Watch',
      basePrice: 3990,
      imageUrl: 'https://i.ibb.co/watch.jpg',
      specifications: {
        Display: 'AMOLED Always-On Display',
        Weight: '52g',
      },
      specs: [
        {
          key: 'Display',
          value: 'AMOLED Always-On Display',
          valueBn: 'অ্যামোলেড অলওয়েজ-অন ডিসপ্লে',
          isHighlight: true,
        },
      ],
    });
    expect(mapped).not.toBeNull();
    expect(mapped?.specifications.Display).toBe('AMOLED Always-On Display');
    expect(mapped?.specifications.Weight).toBe('52g');
    expect(mapped?.specs).toHaveLength(2);
    expect(mapped?.specs?.[0].isHighlight).toBe(true);
    expect(mapped?.specs?.[0].valueBn).toBe('অ্যামোলেড অলওয়েজ-অন ডিসপ্লে');

    const hydrated = hydrateSpecRows(mapped!);
    expect(hydrated[0].key).toBe('Display');
    expect(hydrated[0].isHighlight).toBe(true);
    expect(hydrated[0].customMode).toBe(false);
    expect(hydrated[1].key).toBe('Weight');
  });
});

describe('User State Sanitizers (Dummy Payment Cleanup & Unified Wishlist)', () => {
  it('removes legacy dummy 01712-345678 / 01812-345678 payment accounts while keeping user-added accounts', () => {
    const raw = [
      {
        id: 'pm_1',
        provider: 'BKASH' as const,
        accountNumber: '01712-345678',
        accountType: 'PERSONAL' as const,
        isDefault: true,
        createdAtMillis: 1000,
      },
      {
        id: 'pm_2',
        provider: 'NAGAD' as const,
        accountNumber: '01812345678',
        accountType: 'PERSONAL' as const,
        isDefault: false,
        createdAtMillis: 2000,
      },
      {
        id: 'pm_user_1',
        provider: 'BKASH' as const,
        accountNumber: '01799887766',
        accountType: 'PERSONAL' as const,
        isDefault: true,
        createdAtMillis: 3000,
        userAdded: true,
      },
      {
        id: 'pm_user_explicit',
        provider: 'NAGAD' as const,
        accountNumber: '01712345678',
        accountType: 'PERSONAL' as const,
        isDefault: false,
        createdAtMillis: 4000,
        userAdded: true,
      },
    ];

    expect(isLegacyDummyPaymentMethod(raw[0])).toBe(true);
    expect(isLegacyDummyPaymentMethod(raw[1])).toBe(true);
    expect(isLegacyDummyPaymentMethod(raw[2])).toBe(false);
    expect(isLegacyDummyPaymentMethod(raw[3])).toBe(false);

    const cleaned = sanitizePaymentMethods(raw);
    expect(cleaned.map((m) => m.id)).toEqual(['pm_user_1', 'pm_user_explicit']);
    expect(cleaned[0].accountNumber).toBe('01799887766');
  });

  it('deduplicates wishlist IDs and prunes stale/deleted product IDs so empty wishlist is always 0', () => {
    expect(sanitizeWishlistIds(['p_1', 'p_1', '', '  ', 'p_2'])).toEqual([
      'p_1',
      'p_2',
    ]);

    const liveProductIds = new Set(['live_1', 'live_2']);
    expect(
      sanitizeWishlistIds(['prod_earbuds_1', 'deleted_doc'], liveProductIds)
    ).toEqual([]);
    expect(
      sanitizeWishlistIds(['prod_earbuds_1', 'live_2', 'live_2'], liveProductIds)
    ).toEqual(['live_2']);
  });

  it('removes legacy dummy Rahim Ahmed / Dhanmondi / 01712345678 addresses while preserving user-added addresses', () => {
    const raw = [
      {
        id: 'addr_1',
        fullName: 'Rahim Ahmed',
        phoneNumber: '01712345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazilaThana: 'Dhanmondi',
        streetAddress: 'House 14, Road 27, Dhanmondi, Dhaka',
        label: 'Home' as const,
        isDefault: true,
      },
      {
        id: 'addr_legacy_no_id',
        fullName: 'Some User',
        phoneNumber: '01812-345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazilaThana: 'Uttara',
        streetAddress: 'Sector 7',
        label: 'Office' as const,
        isDefault: false,
      },
      {
        id: 'addr_real_1',
        fullName: 'Minhajul Islam',
        phoneNumber: '01799887766',
        division: 'Dhaka',
        district: 'Dhaka',
        upazilaThana: 'Mirpur',
        streetAddress: 'House 8, Road 3, Section 10',
        label: 'Home' as const,
        isDefault: true,
        userAdded: true,
      },
    ];

    expect(isLegacyDummyAddress(raw[0])).toBe(true);
    expect(isLegacyDummyAddress(raw[1])).toBe(true);
    expect(isLegacyDummyAddress(raw[2])).toBe(false);

    const cleaned = sanitizeAddresses(raw);
    expect(cleaned.map((a) => a.id)).toEqual(['addr_real_1']);
    expect(cleaned[0].fullName).toBe('Minhajul Islam');
  });
});

describe('Live Firestore Facet Extraction & Multi-Facet Filtering (Zero Demo Data)', () => {
  it('returns empty facets and zero price bounds when Firestore has 0 live products', () => {
    const empty = computeLiveCatalogFacets([]);
    expect(empty.priceBounds).toEqual({ min: 0, max: 0 });
    expect(empty.availability).toEqual([]);
    expect(empty.brands).toEqual([]);
    expect(empty.specGroups).toEqual([]);
  });

  it('extracts live price bounds, brands, availability, and gadget spec facets from real products and filters accurately', () => {
    const earbudsDoc = mapFirestoreProduct('live_eb_1', {
      title: 'Soundcore Liberty 4 NC',
      brand: 'Anker',
      categoryId: 'audio',
      categoryName: 'Wireless Earbuds',
      basePrice: 6990,
      inStock: true,
      isBestSeller: true,
      warranty: '1 Year Brand Warranty',
      specs: [
        { key: 'Noise Cancellation', value: '42dB Hybrid ANC', isHighlight: true },
        { key: 'Connectivity', value: 'Bluetooth 5.3', isHighlight: true },
        { key: 'Charging Port', value: 'USB Type-C', isHighlight: false },
        { key: 'Audio Codec', value: 'LDAC / AAC / SBC', isHighlight: true },
      ],
      variants: [{ variantId: 'v1', name: 'Black', price: 6990, stockQuantity: 8 }],
    });

    const powerDoc = mapFirestoreProduct('live_pb_1', {
      title: 'UGREEN 20000mAh 100W GaN Power Bank',
      brand: 'UGREEN',
      categoryId: 'accessories',
      categoryName: 'Power & Cables',
      basePrice: 4490,
      inStock: true,
      isFlashSale: true,
      warranty: '6 Months Official Warranty',
      specs: [
        { key: 'Charging Port', value: 'USB Type-C', isHighlight: true },
        { key: 'Output Power', value: '100W PD Fast Charging', isHighlight: true },
      ],
      variants: [{ variantId: 'v1', name: 'Black', price: 4490, stockQuantity: 5 }],
    });

    expect(earbudsDoc).not.toBeNull();
    expect(powerDoc).not.toBeNull();
    if (!earbudsDoc || !powerDoc) return;

    const facets = computeLiveCatalogFacets([earbudsDoc, powerDoc]);
    expect(facets.priceBounds).toEqual({ min: 4490, max: 6990 });
    expect(facets.brands.map((b) => b.label).sort()).toEqual(['Anker', 'UGREEN']);
    expect(facets.availability.find((a) => a.value === 'IN_STOCK')?.count).toBe(2);
    expect(facets.availability.find((a) => a.value === 'FLASH_SALE')?.count).toBe(1);

    const ancGroup = facets.specGroups.find((g) => g.id === 'noise_cancellation');
    expect(ancGroup?.options.some((o) => o.value === 'Hybrid ANC' && o.count === 1)).toBe(true);

    const codecGroup = facets.specGroups.find((g) => g.id === 'audio_codecs');
    expect(codecGroup?.options.some((o) => o.value === 'LDAC' && o.count === 1)).toBe(true);

    const filteredBySpec = filterAndSortProducts([earbudsDoc, powerDoc], {
      query: '',
      categoryId: null,
      brand: null,
      brands: ['Anker', 'UGREEN'],
      minPrice: 4000,
      maxPrice: 7000,
      inStockOnly: true,
      availability: ['IN_STOCK'],
      specFacets: {
        noise_cancellation: ['Hybrid ANC'],
        charging: ['USB Type-C'],
      },
      sortOption: 'PRICE_LOW_TO_HIGH',
    });
    expect(filteredBySpec.map((p) => p.id)).toEqual(['live_eb_1']);
  });

  it('enforces the 4 compact gadget categories, IN_STOCK_FIRST sort, Smart Glasses/Power Bank deep facets, and categorized spec grouping', () => {
    expect(STORE_CATEGORIES.map((c) => c.nameEn)).toEqual([
      'Wireless Earbuds',
      'Smart Glasses',
      'Smartwatches',
      'Power Banks',
    ]);

    const glassesDoc = mapFirestoreProduct('live_sg_1', {
      title: 'Miles Vision Audio Smart Glasses',
      brand: 'Miles TECH',
      categoryId: 'smartglasses',
      categoryName: 'Smart Glasses',
      basePrice: 5490,
      inStock: true,
      warranty: '6 Months Official Warranty',
      specs: [
        { key: 'Audio System', value: 'Open-Ear Directional Audio', isHighlight: true },
        { key: 'Lens Type', value: 'Polarized UV400', isHighlight: true },
        { key: 'Frame Material', value: 'TR90 Ultralight', isHighlight: true },
        { key: 'Battery Backup', value: '6H Music / 160H Standby', isHighlight: true },
        { key: 'In the Box', value: 'Glasses, Case, Magnetic Cable' },
      ],
      variants: [{ variantId: 'v1', name: 'Matte Black', price: 5490, stockQuantity: 4 }],
    });

    const outOfStockBank = mapFirestoreProduct('live_pb_2', {
      title: 'Anker Prime 20000mAh 65W PD Power Bank',
      brand: 'Anker',
      categoryId: 'powerbanks',
      categoryName: 'Power Banks',
      basePrice: 5990,
      inStock: false,
      isPreOrder: true,
      salesCount: 999,
      warranty: '1 Year Brand Warranty',
      specs: [
        { key: 'Battery Capacity', value: '20,000mAh', isHighlight: true },
        { key: 'Output Power', value: '65W PD / GaN', isHighlight: true },
        { key: 'Output Ports', value: '2x USB-C + Built-in Cable' },
      ],
      variants: [{ variantId: 'v1', name: 'Graphite', price: 5990, stockQuantity: 0 }],
    });

    expect(glassesDoc).not.toBeNull();
    expect(outOfStockBank).not.toBeNull();
    if (!glassesDoc || !outOfStockBank) return;

    // IN_STOCK_FIRST prioritizes live in-stock items ahead of higher-sales out-of-stock items
    const sortedInStockFirst = filterAndSortProducts([outOfStockBank, glassesDoc], {
      query: '',
      categoryId: null,
      brand: null,
      minPrice: null,
      maxPrice: null,
      inStockOnly: false,
      sortOption: 'IN_STOCK_FIRST',
    });
    expect(sortedInStockFirst.map((p) => p.id)).toEqual(['live_sg_1', 'live_pb_2']);

    // Smart Glasses deep facets
    const sgFacets = computeLiveCatalogFacets([glassesDoc]);
    expect(sgFacets.specGroups.find((g) => g.id === 'glasses_optics')?.options.some((o) => o.value === 'Polarized')).toBe(true);
    expect(sgFacets.specGroups.find((g) => g.id === 'glasses_audio')?.options.some((o) => o.value === 'Open-Ear Directional Audio')).toBe(true);
    expect(sgFacets.specGroups.find((g) => g.id === 'frame_material')?.options.some((o) => o.value === 'TR90')).toBe(true);

    // Power Bank deep facets + Pre-Order availability
    const pbFacets = computeLiveCatalogFacets([outOfStockBank]);
    expect(pbFacets.availability.some((a) => a.value === 'PRE_ORDER' && a.count === 1)).toBe(true);
    expect(pbFacets.specGroups.find((g) => g.id === 'battery_capacity')?.options.some((o) => o.value === '20,000mAh')).toBe(true);
    expect(pbFacets.specGroups.find((g) => g.id === 'charging')?.options.some((o) => o.value === '65W+ PD / GaN')).toBe(true);
    expect(pbFacets.specGroups.find((g) => g.id === 'output_ports')?.options.some((o) => o.value === 'Built-in Cable')).toBe(true);

    // Micro-spec highlight grid & Categorized spec sections
    const highlights = extractKeyHighlightSpecs(glassesDoc, 4);
    expect(highlights).toHaveLength(4);
    const sections = groupProductSpecsBySection(glassesDoc, 'MT-SG-001');
    expect(sections.some((s) => s.titleEn === 'Optics & Audio')).toBe(true);
    expect(sections.some((s) => s.titleEn === 'Battery & Charging')).toBe(true);
    expect(sections.some((s) => s.titleEn === 'Build, Durability & Materials')).toBe(true);
    expect(sections.some((s) => s.titleEn === 'In the Box')).toBe(true);
  });
});

describe('Taobao-to-BDT Smart Importer, Anti-Duplicate & Customer vs Admin Pricing', () => {
  it('blocks smartphones & laptops while classifying compact accessories accurately (including "for iPhone")', () => {
    expect(
      classifyAccessoryCategory('iPhone 15 Pro Max 256GB Smartphone ¥7999').categoryId
    ).toBeNull();
    expect(
      classifyAccessoryCategory('iPhone 15 Pro Max 256GB Smartphone ¥7999').blockedReason
    ).toBeTruthy();

    expect(
      classifyAccessoryCategory('MacBook Pro 14 M3 Laptop ¥12999').categoryId
    ).toBeNull();

    // Compatibility phrase "for iPhone 15" MUST NOT block a real Power Bank!
    expect(
      classifyAccessoryCategory(
        'UGREEN Nexode 20000mAh 65W PD Power Bank for iPhone 15 / MacBook ¥189'
      ).categoryId
    ).toBe('powerbanks');

    expect(
      classifyAccessoryCategory(
        'SoundPEATS Air4 Pro TWS Wireless Earbuds 45dB Hybrid ANC 13mm Driver BT 5.3 ¥199'
      ).categoryId
    ).toBe('audio');

    expect(
      classifyAccessoryCategory(
        'Open-Ear Audio Smart Glasses Polarized UV400 TR90 Frame Bluetooth 5.4 ¥159'
      ).categoryId
    ).toBe('smartglasses');

    expect(
      classifyAccessoryCategory(
        'Amazfit Balance 1.5" AMOLED Smartwatch Bluetooth Calling 5ATM 14 Days ¥699'
      ).categoryId
    ).toBe('wearables');
  });

  it('extracts structured specs, variants, CNY->BDT landed cost, and exact Admin profit vs Customer max price', () => {
    const raw = `
      UGREEN PB506 20000mAh 65W PD GaN Power Bank Dual USB-C LED Display
      https://item.taobao.com/item.htm?id=784512390123
      ¥120-145
      Colors: Obsidian Black, Titanium Silver
      Fireproof PC + ABS, USB Type-C
    `;
    const drafts = parseTaobaoListingsToDrafts(raw, [], {
      exchangeRate: 17.5,
      shippingBdt: 180,
      bufferBdt: 70,
      targetMarginPercent: 45,
      roundToNearest: 10,
    });

    expect(drafts).toHaveLength(1);
    const d = drafts[0];
    expect(d.categoryId).toBe('powerbanks');
    expect(d.sourceKey).toBe('taobao:784512390123');
    expect(d.minPrice).toBe(Math.ceil(120 * 17.5 + 180 + 70)); // 2350
    expect(d.maxPrice).toBeGreaterThanOrEqual(d.mainPrice);
    expect(d.profitAmount).toBe(d.mainPrice - d.minPrice);
    expect(d.profitPercent).toBeGreaterThan(0);
    expect(d.specs.some((s) => s.key === 'Battery Capacity' && s.value === '20,000mAh')).toBe(true);
    expect(d.specs.some((s) => s.key === 'Fast Charging Output' && s.value.includes('65W'))).toBe(true);
    expect(d.specs.some((s) => s.key === 'Output Ports' && s.value.includes('Dual USB-C'))).toBe(true);
    expect(d.variants.map((v) => v.name)).toEqual(['Obsidian Black', 'Titanium Silver']);

    // Customer display price ALWAYS returns highest / final selling price (never cost/minPrice)
    const mapped = mapFirestoreProduct('pb_live_1', {
      title: d.title,
      brand: d.brand,
      categoryId: d.categoryId,
      categoryName: d.categoryName,
      basePrice: d.maxPrice,
      minPrice: d.minPrice,
      mainPrice: d.mainPrice,
      maxPrice: d.maxPrice,
      profitAmount: d.profitAmount,
      profitPercent: d.profitPercent,
      sourceKey: d.sourceKey,
      variants: d.variants,
      specs: d.specs,
    });
    expect(mapped).not.toBeNull();
    if (!mapped) return;

    expect(getCustomerDisplayPrice(mapped)).toBe(d.maxPrice);
    expect(getCustomerDisplayPrice(mapped)).toBeGreaterThan(d.minPrice);

    const adminSummary = computeAdminPricingSummary({
      basePrice: mapped.basePrice,
      minPrice: mapped.minPrice,
      mainPrice: mapped.mainPrice,
      maxPrice: mapped.maxPrice,
      variants: mapped.variants,
    });
    expect(adminSummary.minPrice).toBe(d.minPrice);
    expect(adminSummary.mainPrice).toBe(d.mainPrice);
    expect(adminSummary.maxPrice).toBe(d.maxPrice);
    expect(adminSummary.profitAmount).toBe(d.mainPrice - d.minPrice);

    // Pricing helper direct sanity check
    const direct = calculateTaobaoBdtPricing(100, 100, {
      exchangeRate: 17.5,
      shippingBdt: 180,
      bufferBdt: 70,
      targetMarginPercent: 40,
      roundToNearest: 10,
    });
    expect(direct.minPrice).toBe(2000);
    expect(direct.mainPrice).toBe(2800);
    expect(direct.maxPrice).toBe(2800);
    expect(direct.profitAmount).toBe(800);
    expect(direct.profitPercent).toBe(40);
  });

  it('prevents duplicate products by sourceKey, SKU/model, title, and within the same import batch', () => {
    const existing = mapFirestoreProduct('exist_1', {
      title: 'UGREEN PB506 20000mAh 65W PD Power Bank',
      brand: 'UGREEN',
      categoryId: 'powerbanks',
      categoryName: 'Power Banks',
      sku: 'MT-PWR-PB506',
      sourceKey: 'taobao:784512390123',
      basePrice: 3990,
      minPrice: 2350,
      mainPrice: 3990,
      maxPrice: 3990,
    });
    expect(existing).not.toBeNull();
    if (!existing) return;

    // 1. Source Key duplicate
    const bySource = findDuplicateProduct(
      {
        title: 'Completely Different Listing Name',
        sourceKey: 'taobao:784512390123',
        categoryId: 'powerbanks',
      },
      [existing]
    );
    expect(bySource.isDuplicate).toBe(true);
    expect(bySource.matchReason).toBe('sourceKey');

    // 2. SKU duplicate
    const bySku = findDuplicateProduct(
      {
        title: 'Another Title',
        sku: 'MT-PWR-PB506',
        categoryId: 'powerbanks',
      },
      [existing]
    );
    expect(bySku.isDuplicate).toBe(true);
    expect(bySku.matchReason).toBe('sku');

    // 3. Normalized Title duplicate
    const byTitle = findDuplicateProduct(
      {
        title: 'New 2026 UGREEN PB506 20000mAh 65W PD Power Bank',
        categoryId: 'powerbanks',
      },
      [existing]
    );
    expect(byTitle.isDuplicate).toBe(true);
    expect(byTitle.matchReason).toBe('title');

    // 4. Duplicate inside same batch defaults second occurrence to `skip`
    const batchRaw = `
      Miles Pro ANC Wireless Earbuds 45dB Bluetooth 5.4 ¥99
      ---
      Miles Pro ANC Wireless Earbuds 45dB Bluetooth 5.4 ¥99
    `;
    const batchDrafts = parseTaobaoListingsToDrafts(batchRaw, [existing]);
    expect(batchDrafts).toHaveLength(2);
    expect(batchDrafts[0].duplicate.isDuplicate).toBe(false);
    expect(batchDrafts[0].action).toBe('import');
    expect(batchDrafts[1].duplicate.isDuplicate).toBe(true);
    expect(batchDrafts[1].duplicate.matchReason).toBe('batch');
    expect(batchDrafts[1].action).toBe('skip');
  });

  it('parses real Chinese Taobao mobile share links (m.tb.cn + 「title」 + 毫安/快充) cleanly', () => {
    const mobileShare =
      '【淘宝】https://m.tb.cn/h.gXYZ987?tk=AbCdEf CZ0001 「UGREEN 绿联充电宝 20000毫安 65W快充 移动电源」 ¥139';
    const drafts = parseTaobaoListingsToDrafts(mobileShare, []);
    expect(drafts).toHaveLength(1);
    const item = drafts[0];
    expect(item.categoryId).toBe('powerbanks');
    expect(item.sourceKey).toBe('taobao:tb:h.gxyz987');
    expect(item.title).toContain('UGREEN');
    expect(item.title).not.toContain('【淘宝】');
    expect(item.specs.some((s) => s.key === 'Battery Capacity' && s.value === '20,000mAh')).toBe(true);
    expect(item.specs.some((s) => s.key === 'Fast Charging Output' && s.value.includes('65W'))).toBe(true);
    expect(item.minPrice).toBeGreaterThan(0);
    expect(item.maxPrice).toBeGreaterThan(item.minPrice);
  });

  it('resolves category slugs/aliases cleanly and strips stale suggestion chips (Headphones, 65W Charger)', () => {
    expect(resolveCanonicalCategoryId('audio')).toBe('audio');
    expect(resolveCanonicalCategoryId('Wireless Earbuds')).toBe('audio');
    expect(resolveCanonicalCategoryId('wireless-earbuds')).toBe('audio');
    expect(resolveCanonicalCategoryId('smart-glasses')).toBe('smartglasses');
    expect(resolveCanonicalCategoryId('Smartwatches')).toBe('wearables');
    expect(resolveCanonicalCategoryId('Power Banks')).toBe('powerbanks');

    // Firestore product saved with categoryId: "Wireless Earbuds" maps to canonical `audio` and matches ?category=audio
    const savedAsName = mapFirestoreProduct('eb_by_name', {
      title: 'Miles Air Pro ANC Earbuds',
      brand: 'Miles TECH',
      categoryId: 'Wireless Earbuds',
      categoryName: 'Wireless Earbuds',
      basePrice: 2490,
      inStock: true,
    });
    expect(savedAsName?.categoryId).toBe('audio');
    expect(savedAsName?.categoryName).toBe('Wireless Earbuds');
    if (savedAsName) {
      const matched = filterAndSortProducts([savedAsName], {
        query: '',
        categoryId: 'audio',
        brand: null,
        minPrice: null,
        maxPrice: null,
        inStockOnly: false,
        sortOption: 'POPULARITY',
      });
      expect(matched.map((p) => p.id)).toEqual(['eb_by_name']);
    }

    // Stale cached suggestion chips are stripped cleanly
    const cleaned = sanitizeRecentSearches([
      'Earbuds',
      'Headphones',
      '65W Charger',
      'ANC',
    ]);
    expect(cleaned).toEqual(['Earbuds', 'ANC']);
    expect(sanitizeRecentSearches(['Headphones', '65W Charger'])).toEqual(
      DEFAULT_ACCESSORY_SUGGESTIONS
    );
  });
});

describe('BD Store URL & Quick Batch Importer (Direct BDT ৳ Pricing, 4-Category Gating & Anti-Duplicate)', () => {
  it('calculates exact minPrice, mainPrice, maxPrice, profitAmount, and profitPercent in % markup and flat +৳ modes', () => {
    const pct = calculateBdSourcePricing(2000, {
      markupMode: 'percent',
      markupPercent: 20,
      fixedMarkupBdt: 350,
      packagingBufferBdt: 50,
      roundToNearest: 10,
    });
    // (2000 + 50) * 1.20 = 2460
    expect(pct.minPrice).toBe(2000);
    expect(pct.mainPrice).toBe(2460);
    expect(pct.maxPrice).toBe(2460);
    expect(pct.profitAmount).toBe(460);
    expect(pct.profitPercent).toBe(23);

    const flat = calculateBdSourcePricing(2490, {
      markupMode: 'fixed',
      markupPercent: 18,
      fixedMarkupBdt: 400,
      packagingBufferBdt: 60,
      roundToNearest: 10,
    });
    // 2490 + 60 + 400 = 2950
    expect(flat.minPrice).toBe(2490);
    expect(flat.mainPrice).toBe(2950);
    expect(flat.maxPrice).toBe(2950);
    expect(flat.profitAmount).toBe(460);
    expect(flat.profitPercent).toBe(18);
  });

  it('extracts direct BDT prices from English and Bangla text while ignoring mAh/Wattage specs', () => {
    expect(
      extractBdtPriceFromText('UGREEN 20000mAh 65W PD Power Bank — Special Price: ৳ 3,450 Regular Price: ৳ 4,200')
    ).toEqual({ bdtPrice: 3450, regularPrice: 4200 });

    expect(
      extractBdtPriceFromText('Oraimo SpaceBuds ANC — দাম: ২,৪৯০ টাকা (পূর্বের দাম ৩,২০০)')
    ).toEqual({ bdtPrice: 2490, regularPrice: 3200 });

    expect(
      extractBdtPriceFromText('Soundcore R50i NC TWS Earbuds 42dB ANC 10mm Driver BDT 2,250')
    ).toEqual({ bdtPrice: 2250, regularPrice: undefined });

    expect(extractBdSourceKey('https://www.startech.com.bd/oraimo-spacebuds/')).toEqual({
      sourceUrl: 'https://www.startech.com.bd/oraimo-spacebuds/',
      sourceKey: 'bd:startech.com.bd/oraimo-spacebuds',
    });
  });

  it('parses multi-item BD text and JSON batches, enforces 4 categories, blocks smartphones, and prevents duplicates', () => {
    const existing = mapFirestoreProduct('bd_exist_1', {
      title: 'Oraimo SpaceBuds OTW-630 ANC Wireless Earbuds',
      brand: 'Oraimo',
      categoryId: 'audio',
      categoryName: 'Wireless Earbuds',
      sourceKey: 'bd:startech.com.bd/oraimo-spacebuds-otw-630',
      basePrice: 2890,
      minPrice: 2400,
      mainPrice: 2890,
      maxPrice: 2890,
    });
    expect(existing).not.toBeNull();
    if (!existing) return;

    const batchText = `
      https://www.startech.com.bd/oraimo-spacebuds-otw-630
      Oraimo SpaceBuds OTW-630 ANC Wireless Earbuds | Star Tech
      ৳ 2,400
      50dB Hybrid ANC, 11mm Driver, 40H Playback, Bluetooth 5.4, IPX5
      ---
      Samsung Galaxy S24 Ultra 5G 256GB Smartphone
      ৳ 135,000
      ---
      UGREEN PB506 20000mAh 65W PD GaN Power Bank
      https://www.ryans.com/ugreen-pb506-20000mah-65w-power-bank
      BDT 3,600
      Dual USB-C, LED Display, Fireproof PC + ABS
      Colors: Obsidian Black, Graphite
      ---
      UGREEN PB506 20000mAh 65W PD GaN Power Bank
      BDT 3,600
    `;

    const drafts = parseBdListingsToDrafts(batchText, [existing], {
      markupMode: 'percent',
      markupPercent: 20,
      fixedMarkupBdt: 350,
      packagingBufferBdt: 50,
      roundToNearest: 10,
    });

    expect(drafts).toHaveLength(4);

    // 1. Existing Firestore duplicate via sourceKey -> skipped by default
    expect(drafts[0].duplicate.isDuplicate).toBe(true);
    expect(drafts[0].duplicate.matchReason).toBe('sourceKey');
    expect(drafts[0].action).toBe('skip');

    // 2. Smartphone -> blocked & skipped
    expect(drafts[1].categoryId).toBeNull();
    expect(drafts[1].blockedReason).toBeTruthy();
    expect(drafts[1].action).toBe('skip');

    // 3. Valid Power Bank -> imported with structured specs, variants & profit math
    const pb = drafts[2];
    expect(pb.categoryId).toBe('powerbanks');
    expect(pb.brand).toBe('UGREEN');
    expect(pb.sourceKey).toBe('bd:ryans.com/ugreen-pb506-20000mah-65w-power-bank');
    expect(pb.minPrice).toBe(3600);
    expect(pb.maxPrice).toBeGreaterThan(3600);
    expect(pb.profitAmount).toBe(pb.maxPrice - pb.minPrice);
    expect(pb.specs.some((s) => s.key === 'Battery Capacity' && s.value === '20,000mAh')).toBe(true);
    expect(pb.specs.some((s) => s.key === 'Fast Charging Output' && s.value.includes('65W'))).toBe(true);
    expect(pb.variants.map((v) => v.name)).toEqual(['Obsidian Black', 'Graphite']);
    expect(pb.action).toBe('import');

    // 4. Duplicate inside same batch -> flagged as batch duplicate & skipped
    expect(drafts[3].duplicate.isDuplicate).toBe(true);
    expect(drafts[3].duplicate.matchReason).toBe('batch');
    expect(drafts[3].action).toBe('skip');

    // JSON batch + Customer maxPrice-only verification
    const jsonDrafts = parseBdListingsToDrafts(
      JSON.stringify([
        {
          title: 'Amazfit Bip 5 Unity AMOLED Smartwatch',
          brand: 'Amazfit',
          price: 5400,
          specs: 'AMOLED Display, Bluetooth Calling, 11 Days Battery, IP68',
        },
      ]),
      []
    );
    expect(jsonDrafts).toHaveLength(1);
    expect(jsonDrafts[0].categoryId).toBe('wearables');
    expect(jsonDrafts[0].minPrice).toBe(5400);

    const urlDraft = buildBdDraftFromMetadata(
      {
        ok: true,
        url: 'https://www.startech.com.bd/miles-vision-smart-glasses',
        title: 'Miles Vision Audio Smart Glasses | Star Tech',
        bdtPrice: 4200,
        description: 'Open-Ear Directional Audio Polarized UV400 TR90 Frame Bluetooth 5.4',
      },
      []
    );
    expect(urlDraft.categoryId).toBe('smartglasses');
    expect(urlDraft.title).toBe('Miles Vision Audio Smart Glasses');

    const published = mapFirestoreProduct('sg_bd_1', {
      title: urlDraft.title,
      brand: urlDraft.brand,
      categoryId: urlDraft.categoryId,
      categoryName: urlDraft.categoryName,
      basePrice: urlDraft.maxPrice,
      minPrice: urlDraft.minPrice,
      mainPrice: urlDraft.mainPrice,
      maxPrice: urlDraft.maxPrice,
      profitAmount: urlDraft.profitAmount,
      profitPercent: urlDraft.profitPercent,
      sourceKey: urlDraft.sourceKey,
    });
    expect(published).not.toBeNull();
    if (published) {
      expect(getCustomerDisplayPrice(published)).toBe(urlDraft.maxPrice);
      expect(getCustomerDisplayPrice(published)).toBeGreaterThan(urlDraft.minPrice);
    }
  });
});

describe('Official QCY Earbuds Sync Importer (Earbuds-Only Filter, USD->BDT Pricing & Dedup)', () => {
  it('strictly accepts official QCY TWS & Open-Ear earbuds and rejects headphones/speakers/watches', () => {
    expect(
      isOfficialQcyEarbud({
        id: 1,
        title: 'QCY MeloBuds N70 ANC Wireless Earbuds',
        handle: 'qcy-melobuds-n70',
        _qcyCollection: 'true-wireless-earbuds',
      })
    ).toBe(true);
    expect(
      isOfficialQcyEarbud({
        id: 2,
        title: 'QCY Crossky C50 Open-Ear Earbuds',
        handle: 'qcy-crossky-c50',
        _qcyCollection: 'open-ear-earbuds',
      })
    ).toBe(true);
    expect(
      isOfficialQcyEarbud({
        id: 3,
        title: 'QCY H3 Pro ANC Over-Ear Headphones',
        handle: 'qcy-h3-pro-headphones',
      })
    ).toBe(false);
    expect(
      isOfficialQcyEarbud({
        id: 4,
        title: 'QCY SP7 Portable Bluetooth Speaker',
        handle: 'qcy-sp7-speaker',
      })
    ).toBe(false);
    expect(
      isOfficialQcyEarbud({
        id: 5,
        title: 'QCY Watch GT Smartwatch',
        handle: 'qcy-watch-gt',
      })
    ).toBe(false);
  });

  it('converts USD to BDT landed cost, mainPrice, maxPrice, and exact admin profit accurately', () => {
    const pricing = calculateQcyUsdToBdtPricing([39.99, 44.99], {
      usdToBdtRate: 120,
      shippingDutyBdt: 350,
      targetMarginPercent: 25,
      roundToNearest: 10,
    });
    // minPrice = ceil(39.99 * 120 + 350) = ceil(5148.8) = 5149
    expect(pricing.minUsd).toBe(39.99);
    expect(pricing.maxUsd).toBe(44.99);
    expect(pricing.minPrice).toBe(5149);
    expect(pricing.mainPrice).toBeGreaterThan(pricing.minPrice);
    expect(pricing.maxPrice).toBeGreaterThanOrEqual(pricing.mainPrice);
    expect(pricing.profitAmount).toBe(pricing.mainPrice - pricing.minPrice);
    expect(pricing.profitPercent).toBeGreaterThan(0);
  });

  it('extracts specs, color variants, clean HTML description, enforces Wireless Earbuds category, and prevents duplicates', () => {
    const existing = mapFirestoreProduct('qcy_exist_1', {
      title: 'QCY T13 ANC',
      brand: 'QCY',
      categoryId: 'audio',
      categoryName: 'Wireless Earbuds',
      sourceKey: 'qcy:qcy-t13-anc',
      basePrice: 2490,
      minPrice: 1900,
      mainPrice: 2490,
      maxPrice: 2490,
    });
    expect(existing).not.toBeNull();
    if (!existing) return;

    const cleanText = stripHtmlToCleanText(
      '<p>56dB Hybrid ANC &amp; <strong>LDAC Hi-Res</strong></p><ul><li>Bluetooth 5.4</li><li>50H Total Playtime</li></ul>'
    );
    expect(cleanText).toContain('56dB Hybrid ANC & LDAC Hi-Res');
    expect(cleanText).not.toContain('<strong>');

    const drafts = parseQcyProductsToDrafts(
      [
        {
          id: 101,
          title: 'MeloBuds N70',
          handle: 'qcy-melobuds-n70',
          body_html:
            '<p>56dB Adaptive Hybrid ANC, 10mm MEMS Dual-Driver, Bluetooth 6.0, 50H Total Playtime, IPX5, LDAC Hi-Res Audio.</p>',
          images: [
            { src: 'https://cdn.shopify.com/qcy/n70-main.jpg' },
            { src: 'https://cdn.shopify.com/qcy/n70-case.jpg' },
          ],
          variants: [
            { id: 1, title: 'Midnight Black', option1: 'Midnight Black', price: '59.99', compare_at_price: '69.99', available: true },
            { id: 2, title: 'Titanium Gold', option1: 'Titanium Gold', price: '62.99', available: true },
          ],
          _qcyCollection: 'true-wireless-earbuds',
        },
        {
          id: 102,
          title: 'QCY T13 ANC',
          handle: 'qcy-t13-anc',
          body_html: '<p>28dB ANC, 10mm Driver, Bluetooth 5.3, 30H Playtime, IPX5.</p>',
          images: [{ src: 'https://cdn.shopify.com/qcy/t13-anc.jpg' }],
          variants: [{ id: 3, title: 'White', option1: 'White', price: '24.99', available: true }],
          _qcyCollection: 'true-wireless-earbuds',
        },
        {
          id: 103,
          title: 'QCY H3 Pro Over-Ear Headphones',
          handle: 'qcy-h3-pro',
          body_html: '<p>Over-ear headphones</p>',
          variants: [{ id: 4, title: 'Black', price: '49.99', available: true }],
        },
        {
          id: 104,
          title: 'QCY MeloBuds Pro',
          handle: 'qcy-melobuds-pro',
          body_html: '<p>46dB Adaptive ANC, LDAC Hi-Res Audio, 34H Playback.</p>',
          images: [{ src: 'https://cdn.shopify.com/qcy/ht08-live.png' }],
          variants: [
            { id: 5, title: 'Black', option1: 'Black', sku: 'HT08-BLACK', price: '39.99', available: true },
            { id: 6, title: 'Gold', option1: 'Gold', sku: 'HT08-GOLD', price: '41.99', available: true },
          ],
          _qcyCollection: 'true-wireless-earbuds',
        },
      ],
      [existing]
    );

    // Headphones (H3 Pro) excluded; 3 priority fallbacks/enriched + T13 ANC + N70 = 5 earbuds (no duplicate HT08 or T13 ANC!)
    expect(drafts).toHaveLength(5);
    expect(drafts.slice(0, 4).map((d) => d.title)).toEqual([
      'QCY MeloBuds Pro (HT08)',
      'QCY HT05 MeloBuds ANC',
      'QCY AilyBuds Pro (HT15)',
      'QCY T13 ANC',
    ]);

    // HT08 merged live variants/price with complete blueprint specs (Driver/Bluetooth/IPX5 filled cleanly)
    const ht08 = drafts[0];
    expect(ht08.isPriorityModel).toBe(true);
    expect(ht08.imageUrl).toBe('https://cdn.shopify.com/qcy/ht08-live.png');
    expect(ht08.variants.map((v) => v.name)).toEqual(['Black', 'Gold']);
    expect(ht08.specs.some((s) => s.key === 'Driver' && s.value.includes('12mm'))).toBe(true);
    expect(ht08.specs.some((s) => s.key === 'Audio Codec' && s.value.includes('LDAC'))).toBe(true);

    // Live non-priority MeloBuds N70 preserved with all extracted specs
    const n70 = drafts.find((d) => d.sourceKey === 'qcy:qcy-melobuds-n70')!;
    expect(n70).toBeTruthy();
    expect(n70.title).toBe('QCY MeloBuds N70');
    expect(n70.categoryId).toBe('audio');
    expect(n70.categoryName).toBe('Wireless Earbuds');
    expect(n70.variants.map((v) => v.name)).toEqual(['Midnight Black', 'Titanium Gold']);
    expect(n70.specs.some((s) => s.key === 'Noise Cancellation' && s.value.includes('56dB'))).toBe(true);
    expect(n70.specs.some((s) => s.key === 'Connectivity' && s.value.includes('Bluetooth 6.0'))).toBe(true);
    expect(n70.specs.some((s) => s.key === 'Total Playtime' && s.value.includes('50H'))).toBe(true);
    expect(n70.specs.some((s) => s.key === 'Water Resistance' && s.value.includes('IPX5'))).toBe(true);
    expect(n70.specs.some((s) => s.key === 'Audio Codec' && s.value.includes('LDAC'))).toBe(true);
    expect(n70.duplicate.isDuplicate).toBe(false);
    expect(n70.action).toBe('import');

    // Customer storefront display price returns maxPrice ONLY
    const published = mapFirestoreProduct('qcy_n70_live', {
      title: n70.title,
      brand: n70.brand,
      categoryId: n70.categoryId,
      categoryName: n70.categoryName,
      basePrice: n70.maxPrice,
      minPrice: n70.minPrice,
      mainPrice: n70.mainPrice,
      maxPrice: n70.maxPrice,
      sourceKey: n70.sourceKey,
    });
    expect(published).not.toBeNull();
    if (published) {
      expect(getCustomerDisplayPrice(published)).toBe(n70.maxPrice);
      expect(getCustomerDisplayPrice(published)).toBeGreaterThan(n70.minPrice);
    }

    // Existing QCY T13 ANC detected as duplicate via sourceKey & skipped by default
    const t13 = drafts[3];
    expect(t13.duplicate.isDuplicate).toBe(true);
    expect(t13.duplicate.matchReason).toBe('sourceKey');
    expect(t13.action).toBe('skip');
  });

  it('guarantees all 4 flagship priority QCY models with working HTTPS images and specs even when live feed returns empty', () => {
    const fallbackOnly = parseQcyProductsToDrafts([], []);
    expect(fallbackOnly).toHaveLength(4);
    expect(fallbackOnly.map((d) => d.title)).toEqual([
      'QCY MeloBuds Pro (HT08)',
      'QCY HT05 MeloBuds ANC',
      'QCY AilyBuds Pro (HT15)',
      'QCY T13 ANC',
    ]);
    for (const item of fallbackOnly) {
      expect(item.categoryId).toBe('audio');
      expect(item.isPriorityModel).toBe(true);
      expect(item.imageUrl).toMatch(/^https:\/\//);
      expect(item.specs.length).toBeGreaterThanOrEqual(6);
      expect(item.variants.length).toBeGreaterThanOrEqual(2);
      expect(item.minPrice).toBeGreaterThan(0);
      expect(item.maxPrice).toBeGreaterThan(item.minPrice);
      expect(item.profitAmount).toBe(item.mainPrice - item.minPrice);
      expect(item.action).toBe('import');
    }
  });

  it('builds 17-model Multi-Brand Earbuds lineup & 3 category presets with strict categories, BDT profit math, and zero duplicates', () => {
    const existing = mapFirestoreProduct('live_cmf_1', {
      title: 'CMF Buds Pro 2 (Smart Dial + LDAC)',
      brand: 'CMF',
      categoryId: 'audio',
      categoryName: 'Wireless Earbuds',
      sourceKey: 'mb:cmf:cmf-buds-pro-2',
      basePrice: 5500,
    });
    expect(existing).not.toBeNull();
    if (!existing) return;

    const earbudsDrafts = buildMultiBrandPresetDrafts('earbuds_16plus', [existing]);
    expect(MULTI_BRAND_EARBUDS_CATALOG).toHaveLength(17);
    expect(earbudsDrafts).toHaveLength(17);

    const expectedModels = [
      'QCY MeloBuds Pro (HT08)',
      'QCY HT05 MeloBuds ANC',
      'QCY AilyBuds Pro (HT15)',
      'QCY T13 ANC',
      'SoundPEATS T3 Pro ANC',
      'SoundPEATS Capsule3 Pro+ (LDAC + xMEMS)',
      'SoundPEATS Air4 Pro Adaptive ANC',
      'Soundcore R50i NC',
      'Soundcore Liberty 4 NC',
      'Soundcore P40i Adaptive ANC',
      'Baseus Bowie MA10 Pro',
      'Baseus Bowie EZ10 Mini',
      'CMF Buds Pro 2 (Smart Dial + LDAC)',
      'Edifier X5 Pro ANC',
      'Edifier NeoBuds Pro 2',
      'Moondrop Space Travel ANC',
      'Haylou Mori Pro ANC',
    ];
    expect(earbudsDrafts.map((d) => d.title)).toEqual(expectedModels);

    for (const d of earbudsDrafts) {
      expect(d.categoryId).toBe('audio');
      expect(d.categoryName).toBe('Wireless Earbuds');
      expect(d.imageUrl).toMatch(/^https:\/\//);
      expect(d.specs.length).toBeGreaterThanOrEqual(6);
      expect(d.variants.length).toBeGreaterThanOrEqual(1);
      expect(d.minPrice).toBeGreaterThan(0);
      expect(d.maxPrice).toBeGreaterThan(d.minPrice);
      expect(d.profitAmount).toBe(d.mainPrice - d.minPrice);
    }

    const cmfDup = earbudsDrafts.find((d) => d.brand === 'CMF')!;
    expect(cmfDup.duplicate.isDuplicate).toBe(true);
    expect(cmfDup.action).toBe('skip');

    // Category loaders map strictly to Smart Glasses, Smartwatches & Power Banks
    const glasses = buildMultiBrandPresetDrafts('smartglasses', []);
    expect(glasses.length).toBeGreaterThanOrEqual(3);
    expect(glasses.every((g) => g.categoryId === 'smartglasses')).toBe(true);

    const watches = buildMultiBrandPresetDrafts('wearables', []);
    expect(watches.length).toBeGreaterThanOrEqual(3);
    expect(watches.every((w) => w.categoryId === 'wearables')).toBe(true);

    const powerbanks = buildMultiBrandPresetDrafts('powerbanks', []);
    expect(powerbanks.length).toBeGreaterThanOrEqual(4);
    expect(powerbanks.every((p) => p.categoryId === 'powerbanks')).toBe(true);
  });

  it('builds 38-model All-Category Taobao catalog (17 Earbuds, 8 Smartwatches, 8 Power Banks, 5 Smart Glasses) with CNY->BDT profit math & dedup', () => {
    expect(TAOBAO_PRESET_COUNTS).toEqual({
      all: 38,
      audio: 17,
      wearables: 8,
      powerbanks: 8,
      smartglasses: 5,
    });
    expect(TAOBAO_MULTI_BRAND_CATALOG).toHaveLength(38);

    const existing = mapFirestoreProduct('live_watch_1', {
      title: 'Redmi Watch 5 Active',
      brand: 'Redmi',
      categoryId: 'wearables',
      categoryName: 'Smartwatches',
      sourceKey: 'tb:redmi:watch-5-active',
      basePrice: 3990,
    });
    expect(existing).not.toBeNull();
    if (!existing) return;

    const allDrafts = buildTaobaoCatalogPresetDrafts('all', [existing], {
      exchangeRate: 17.5,
      shippingBdt: 180,
      bufferBdt: 70,
      targetMarginPercent: 40,
      roundToNearest: 10,
    });
    expect(allDrafts).toHaveLength(38);

    // Every item has valid HTTPS image, specs, variants & accurate CNY->BDT profit math
    for (const d of allDrafts) {
      expect(['audio', 'wearables', 'powerbanks', 'smartglasses']).toContain(
        d.categoryId
      );
      expect(d.imageUrl).toMatch(/^https:\/\//);
      expect(d.specs.length).toBeGreaterThanOrEqual(4);
      expect(d.variants.length).toBeGreaterThanOrEqual(1);
      expect(d.minPrice).toBeGreaterThan(0);
      expect(d.maxPrice).toBeGreaterThan(d.minPrice);
      expect(d.profitAmount).toBe(d.mainPrice - d.minPrice);
      expect(d.profitPercent).toBeGreaterThan(0);
    }

    // Category-specific scoped loaders
    expect(buildTaobaoCatalogPresetDrafts('audio', [])).toHaveLength(17);
    expect(buildTaobaoCatalogPresetDrafts('wearables', [])).toHaveLength(8);
    expect(buildTaobaoCatalogPresetDrafts('powerbanks', [])).toHaveLength(8);
    expect(buildTaobaoCatalogPresetDrafts('smartglasses', [])).toHaveLength(5);

    // Anti-duplicate skips existing Redmi Watch 5 Active
    const redmiDup = allDrafts.find(
      (d) => d.sourceKey === 'tb:redmi:watch-5-active'
    )!;
    expect(redmiDup.duplicate.isDuplicate).toBe(true);
    expect(redmiDup.action).toBe('skip');

    // Customer view strictly shows maxPrice only
    const cuktech = allDrafts.find((d) => d.brand === 'Cuktech')!;
    const mapped = mapFirestoreProduct('live_ctk_10', {
      title: cuktech.title,
      brand: cuktech.brand,
      categoryId: cuktech.categoryId,
      categoryName: cuktech.categoryName,
      basePrice: cuktech.maxPrice,
      minPrice: cuktech.minPrice,
      mainPrice: cuktech.mainPrice,
      maxPrice: cuktech.maxPrice,
      sourceKey: cuktech.sourceKey,
    });
    expect(mapped).not.toBeNull();
    if (mapped) {
      expect(getCustomerDisplayPrice(mapped)).toBe(cuktech.maxPrice);
      expect(getCustomerDisplayPrice(mapped)).toBeGreaterThan(cuktech.minPrice);
    }
  });

  it('recursively strips undefined/NaN values and normalizes shippingAddress.landmark before Firestore writes', () => {
    class MockFieldValueSentinel {
      _methodName = 'serverTimestamp';
    }
    const sentinel = new MockFieldValueSentinel();

    const cleanAddr = normalizeAddressForFirestore({
      id: 'addr_1',
      fullName: 'Minhaz Official',
      phoneNumber: '01757415576',
      division: 'Dhaka',
      district: 'Dhaka',
      upazilaThana: 'Savar',
      streetAddress: 'MA villa',
      landmark: undefined,
      label: 'Home',
      isDefault: true,
    });
    expect(cleanAddr.landmark).toBe('');
    expect(Object.values(cleanAddr)).not.toContain(undefined);

    const dirtyOrder = {
      orderId: 'MT-20261212-5543',
      shippingAddress: {
        ...cleanAddr,
        extraUndefined: undefined,
      },
      items: [
        {
          productId: 'p1',
          title: 'QCY MeloBuds Pro (HT08)',
          imageUrl: undefined,
          unitPrice: 3640,
          badNumber: Number.NaN,
        },
      ],
      senderNumber: null,
      optionalNote: undefined,
      createdAt: sentinel,
    };

    const sanitized = sanitizeFirestoreData(dirtyOrder) as Record<string, unknown>;
    expect('optionalNote' in sanitized).toBe(false);
    expect(sanitized.senderNumber).toBeNull();
    expect(sanitized.createdAt).toBe(sentinel);

    const shippingOut = sanitized.shippingAddress as Record<string, unknown>;
    expect(shippingOut.landmark).toBe('');
    expect('extraUndefined' in shippingOut).toBe(false);

    const itemsOut = sanitized.items as Record<string, unknown>[];
    expect(itemsOut).toHaveLength(1);
    expect('imageUrl' in itemsOut[0]).toBe(false);
    expect('badNumber' in itemsOut[0]).toBe(false);
  });

  it('removes colors not available in photos (e.g. Moon White & Blue on EZ10, Ivory on NeoBuds Pro 2, unphotographed custom colors) and heals swapped CMF Buds Pro 2 photos', () => {
    const ez10Draft = buildMultiBrandPresetDrafts('earbuds_16plus', []).find(
      (d) => d.title === 'Baseus Bowie EZ10 Mini'
    );
    expect(ez10Draft).toBeDefined();
    expect(ez10Draft?.variants.map((v) => v.name)).toEqual(['Cluster Black']);

    // Also sanitizes legacy Firestore product docs that still stored Moon White & Blue without photos
    const mappedLegacyEz10 = mapFirestoreProduct('legacy_ez10', {
      title: 'Baseus Bowie EZ10 Mini',
      brand: 'Baseus',
      categoryId: 'audio',
      basePrice: 1890,
      imageUrl: 'https://example.com/ez10-black.webp',
      variants: [
        { variantId: 'v1', name: 'Cluster Black', price: 1890, stockQuantity: 10, sku: 'EZ-BLK', imageUrl: 'https://example.com/ez10-black.webp' },
        { variantId: 'v2', name: 'Moon White', price: 1890, stockQuantity: 10, sku: 'EZ-WHT', imageUrl: 'https://example.com/ez10-black.webp' },
        { variantId: 'v3', name: 'Blue', price: 1890, stockQuantity: 10, sku: 'EZ-BLU', imageUrl: 'https://example.com/ez10-black.webp' },
      ],
    });
    expect(mappedLegacyEz10?.variants.map((v) => v.name)).toEqual([
      'Cluster Black',
    ]);
    expect(mappedLegacyEz10?.isImportedFromChina).toBe(false);

    // Removes bogus same-color secondary photos in legacy Firestore docs (Edifier NeoBuds Pro 2 Ivory, Baseus Magnetic Mini Pink/White)
    const mappedNeo = mapFirestoreProduct('legacy_neobuds', {
      title: 'Edifier NeoBuds Pro 2',
      brand: 'Edifier',
      categoryId: 'audio',
      basePrice: 11990,
      imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/neobuds-pro-2/neobuds-pro-2-01-500x500.webp',
      variants: [
        { variantId: 'e1', name: 'Black', price: 11990, stockQuantity: 8, sku: 'NB-BLK', imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/neobuds-pro-2/neobuds-pro-2-01-500x500.webp' },
        { variantId: 'e2', name: 'Ivory', price: 11990, stockQuantity: 8, sku: 'NB-IVR', imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/neobuds-pro-2/neobuds-pro-2-02-500x500.webp' },
      ],
    });
    expect(mappedNeo?.variants.map((v) => v.name)).toEqual(['Black']);

    // Heals swapped CMF Buds Pro 2 Dark Grey (01) / Orange (02) / Blue (03) & strips unphotographed Light Grey
    const mappedCmf = mapFirestoreProduct('legacy_cmf2', {
      title: 'CMF Buds Pro 2 (Smart Dial + LDAC)',
      brand: 'CMF',
      categoryId: 'audio',
      basePrice: 5500,
      imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-01-500x500.webp',
      variants: [
        { variantId: 'c1', name: 'Orange', price: 5500, stockQuantity: 10, sku: 'CMF-ORN', imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-01-500x500.webp' },
        { variantId: 'c2', name: 'Dark Grey', price: 5500, stockQuantity: 10, sku: 'CMF-GRY', imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-02-500x500.webp' },
        { variantId: 'c3', name: 'Blue', price: 5500, stockQuantity: 10, sku: 'CMF-BLU', imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-03-500x500.webp' },
        { variantId: 'c4', name: 'Light Grey', price: 5500, stockQuantity: 10, sku: 'CMF-LGR', imageUrl: 'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-02-500x500.webp' },
      ],
    });
    expect(mappedCmf?.variants.map((v) => v.name)).toEqual(['Orange', 'Dark Grey', 'Blue']);
    expect(mappedCmf?.variants[0].imageUrl).toContain('buds-pro-2-02');
    expect(mappedCmf?.variants[1].imageUrl).toContain('buds-pro-2-01');
    expect(mappedCmf?.variants[2].imageUrl).toContain('buds-pro-2-03');

    // Strips colors without a photo on any arbitrary Firestore product while keeping photographed colors
    const mappedCustom = mapFirestoreProduct('custom_tws', {
      title: 'Soundcore A20i Mini',
      brand: 'Soundcore',
      categoryId: 'audio',
      basePrice: 2490,
      imageUrl: 'https://cdn.example.com/a20i-black.webp',
      galleryUrls: ['https://cdn.example.com/a20i-white.webp'],
      variants: [
        { variantId: 'a1', name: 'Black', price: 2490, stockQuantity: 10, sku: 'A20-BLK' },
        { variantId: 'a2', name: 'White', price: 2490, stockQuantity: 10, sku: 'A20-WHT' },
        { variantId: 'a3', name: 'Pink', price: 2490, stockQuantity: 10, sku: 'A20-PNK' },
      ],
    });
    expect(mappedCustom?.variants.map((v) => v.name)).toEqual(['Black', 'White']);

    // Every curated catalog preset color variant must carry a unique, non-empty photo
    const allPresetDrafts = [
      ...buildMultiBrandPresetDrafts('earbuds_16plus', []),
      ...buildMultiBrandPresetDrafts('smartglasses', []),
      ...buildMultiBrandPresetDrafts('wearables', []),
      ...buildMultiBrandPresetDrafts('powerbanks', []),
      ...buildTaobaoCatalogPresetDrafts('all', []),
    ];
    for (const draft of allPresetDrafts) {
      const colorImgs = draft.variants.map((v) => v.imageUrl?.trim()).filter(Boolean);
      expect(colorImgs).toHaveLength(draft.variants.length);
      expect(new Set(colorImgs).size).toBe(draft.variants.length);
    }

    // Heals legacy copied images when 2 colors & 2 gallery images exist (e.g. Haylou Mori Pro ANC)
    const gallery = [
      'https://cdn.example.com/black_1.jpg',
      'https://cdn.example.com/white_2.jpg',
    ];
    const healed = sanitizeProductVariants(
      'Haylou Mori Pro ANC',
      [
        { variantId: 'h1', name: 'Midnight Black', price: 2990, stockQuantity: 8, sku: 'H-BLK', imageUrl: gallery[0] },
        { variantId: 'h2', name: 'Snow White', price: 2990, stockQuantity: 8, sku: 'H-WHT', imageUrl: gallery[0] },
      ],
      gallery[0],
      gallery
    );
    expect(healed[0].imageUrl).toBe(gallery[0]);
    expect(healed[1].imageUrl).toBe(gallery[1]);
    expect(resolveVariantGalleryIndex(healed[0], 0, healed, gallery)).toBe(0);
    expect(resolveVariantGalleryIndex(healed[1], 1, healed, gallery)).toBe(1);
    expect(
      resolveVariantGalleryIndex(
        mappedLegacyEz10!.variants[0],
        0,
        mappedLegacyEz10!.variants,
        ['https://example.com/ez10-black.webp']
      )
    ).toBe(0);
  });

  it('converts edge-connected light studio backdrops to transparent alpha while protecting interior gadget pixels and dark photos', () => {
    const w = 16;
    const h = 16;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Fill studio white backdrop (#FAFAFA)
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 250;
      rgba[i * 4 + 1] = 250;
      rgba[i * 4 + 2] = 250;
      rgba[i * 4 + 3] = 255;
    }

    // Draw dark earbud housing (x: 4..11, y: 4..11) with a pure white LED highlight inside (7..8, 7..8)
    for (let y = 4; y <= 11; y++) {
      for (let x = 4; x <= 11; x++) {
        const idx = (y * w + x) * 4;
        const isInnerHighlight = x >= 7 && x <= 8 && y >= 7 && y <= 8;
        rgba[idx] = isInnerHighlight ? 255 : 28;
        rgba[idx + 1] = isInnerHighlight ? 255 : 30;
        rgba[idx + 2] = isInnerHighlight ? 255 : 34;
        rgba[idx + 3] = 255;
      }
    }

    const res = removeLightStudioBackgroundFromPixels(rgba, w, h);
    expect(res.changed).toBe(true);
    expect(res.alreadyTransparent).toBe(false);
    // Corner studio pixel became transparent
    expect(rgba[3]).toBe(0);
    // Dark product body pixel stays fully opaque
    expect(rgba[(5 * w + 5) * 4 + 3]).toBe(255);
    // Interior white highlight pixel is NOT connected to edge, so stays 100% opaque
    expect(rgba[(7 * w + 7) * 4 + 3]).toBe(255);
    // Opaque subject bounding box detects the exact gadget bounds for centered inset framing
    expect(findOpaqueSubjectBounds(rgba, w, h)).toEqual({
      minX: 4,
      minY: 4,
      maxX: 11,
      maxY: 11,
    });

    // Dark lifestyle photo should be untouched
    const darkPhoto = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      darkPhoto[i * 4] = 18;
      darkPhoto[i * 4 + 1] = 20;
      darkPhoto[i * 4 + 2] = 26;
      darkPhoto[i * 4 + 3] = 255;
    }
    const darkRes = removeLightStudioBackgroundFromPixels(darkPhoto, w, h);
    expect(darkRes.changed).toBe(false);
    expect(darkPhoto[3]).toBe(255);

    // Off-white / soft-grey studio gradient backdrop (#FFFFFF at top -> #D2D5DA at bottom)
    const grad = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const shade = Math.round(255 - (y / (h - 1)) * 42); // 255 -> 213 smooth studio gradient
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        grad[idx] = shade;
        grad[idx + 1] = shade;
        grad[idx + 2] = Math.min(255, shade + 2);
        grad[idx + 3] = 255;
      }
    }
    // Draw centered dark earbuds case (x: 5..10, y: 5..10)
    for (let y = 5; y <= 10; y++) {
      for (let x = 5; x <= 10; x++) {
        const idx = (y * w + x) * 4;
        grad[idx] = 24;
        grad[idx + 1] = 26;
        grad[idx + 2] = 30;
        grad[idx + 3] = 255;
      }
    }
    const gradRes = removeLightStudioBackgroundFromPixels(grad, w, h);
    expect(gradRes.changed).toBe(true);
    // Both top-left pure white and bottom-right soft-grey studio gradient pixels become transparent
    expect(grad[3]).toBe(0);
    expect(grad[((h - 1) * w + (w - 1)) * 4 + 3]).toBe(0);
    // Dark case center remains 100% opaque
    expect(grad[(7 * w + 7) * 4 + 3]).toBe(255);

    // Pastel lavender smartwatch strap on pure #FFFFFF backdrop (exact Amazfit Bip 5 Unity case):
    // outer #FFFFFF AND interior strap-loop hole become transparent while lavender strap stays 100% opaque!
    const sw = 48;
    const sh = 48;
    const watch = new Uint8ClampedArray(sw * sh * 4);
    for (let i = 0; i < sw * sh; i++) {
      watch[i * 4] = 255;
      watch[i * 4 + 1] = 255;
      watch[i * 4 + 2] = 255;
      watch[i * 4 + 3] = 255;
    }
    // Draw closed lavender strap ring (outer box 8..39, inner white hole 16..31)
    for (let y = 8; y <= 39; y++) {
      for (let x = 8; x <= 39; x++) {
        const isInnerHole = x >= 16 && x <= 31 && y >= 16 && y <= 31;
        if (isInnerHole) continue;
        const idx = (y * sw + x) * 4;
        watch[idx] = 225;
        watch[idx + 1] = 222;
        watch[idx + 2] = 244;
        watch[idx + 3] = 255;
      }
    }
    const watchRes = removeLightStudioBackgroundFromPixels(watch, sw, sh);
    expect(watchRes.changed).toBe(true);
    // Outer pure white corner -> transparent
    expect(watch[3]).toBe(0);
    // Pastel lavender strap pixels (outer edge, mid strap, inner edge) -> 100% OPAQUE (zero erosion!)
    expect(watch[(8 * sw + 24) * 4 + 3]).toBe(255);
    expect(watch[(12 * sw + 24) * 4 + 3]).toBe(255);
    expect(watch[(15 * sw + 24) * 4 + 3]).toBe(255);
    // Enclosed pure-white hole inside the closed strap loop -> transparent!
    expect(watch[(24 * sw + 24) * 4 + 3]).toBe(0);
  });

  it('populates missing color variant images (e.g. Velvet Black & Clear White on Soundcore Liberty 4 NC) and merges them into gallery', () => {
    const mappedLiberty = mapFirestoreProduct('legacy_l4nc', {
      title: 'Soundcore Liberty 4 NC',
      brand: 'Soundcore',
      categoryId: 'audio',
      basePrice: 8490,
      imageUrl:
        'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-navy-blue-500x500.webp',
      variants: [
        { variantId: 'v1', name: 'Navy Blue', price: 8490, stockQuantity: 10, sku: 'L4-NVY' },
        { variantId: 'v2', name: 'Velvet Black', price: 8490, stockQuantity: 10, sku: 'L4-BLK' },
        { variantId: 'v3', name: 'Clear White', price: 8490, stockQuantity: 10, sku: 'L4-WHT' },
      ],
    });
    expect(mappedLiberty).not.toBeNull();
    const urls = mappedLiberty!.variants.map((v) => v.imageUrl);
    expect(urls[0]).toContain('navy-blue');
    expect(urls[1]).toContain('black');
    expect(urls[2]).toContain('white');
    expect(new Set(urls).size).toBe(3);
    expect(mappedLiberty!.images).toContain(urls[1]);
    expect(mappedLiberty!.images).toContain(urls[2]);
    expect(
      resolveVariantGalleryIndex(
        mappedLiberty!.variants[1],
        1,
        mappedLiberty!.variants,
        mappedLiberty!.images
      )
    ).toBe(mappedLiberty!.images.indexOf(urls[1]!));
    expect(
      resolveVariantGalleryIndex(
        mappedLiberty!.variants[2],
        2,
        mappedLiberty!.variants,
        mappedLiberty!.images
      )
    ).toBe(mappedLiberty!.images.indexOf(urls[2]!));
  });

  it('builds advanced component-by-component compare matrix with subsystem winners, baseline deltas, and zero Delivery rows', () => {
    const earA = mapFirestoreProduct('cmp_ht08', {
      title: 'QCY MeloBuds Pro (HT08)',
      brand: 'QCY',
      categoryId: 'audio',
      basePrice: 3640,
      minPrice: 2400,
      maxPrice: 3890,
      ratingAvg: 4.8,
      warranty: '6 Months Official Warranty',
      estimatedDeliveryDays: '2-3 Days',
      imageUrl: 'https://example.com/ht08.png',
      variants: [
        { variantId: 'v1', name: 'Black', colorHex: '#141419', price: 3890, stockQuantity: 10, sku: 'HT08-B' },
        { variantId: 'v2', name: 'White', colorHex: '#F4F4F5', price: 3890, stockQuantity: 8, sku: 'HT08-W' },
      ],
      specs: [
        { key: 'Noise Cancellation', value: '46dB Adaptive Hybrid ANC', isHighlight: true },
        { key: 'Driver', value: '12mm Dynamic Driver', isHighlight: true },
        { key: 'Low Latency', value: '80ms Gaming Mode', isHighlight: false },
        { key: 'Total Playtime', value: '34H Total Playtime', isHighlight: true },
        { key: 'Water Resistance', value: 'IPX5', isHighlight: false },
      ],
    })!;

    const earB = mapFirestoreProduct('cmp_l4nc', {
      title: 'Soundcore Liberty 4 NC',
      brand: 'Soundcore',
      categoryId: 'audio',
      basePrice: 8490,
      minPrice: 5900,
      maxPrice: 8490,
      ratingAvg: 4.9,
      warranty: '18 Months Official Warranty',
      estimatedDeliveryDays: '1-2 Days',
      imageUrl: 'https://example.com/l4nc.png',
      variants: [
        { variantId: 'v1', name: 'Navy Blue', colorHex: '#1E3A8A', price: 8490, stockQuantity: 5, sku: 'L4-N' },
      ],
      specs: [
        { key: 'Noise Cancellation', value: '50dB Adaptive ANC 2.0', isHighlight: true },
        { key: 'Driver', value: '11mm Custom Dynamic', isHighlight: true },
        { key: 'Low Latency', value: '45ms Gaming Mode', isHighlight: false },
        { key: 'Total Playtime', value: '50H Total Playtime', isHighlight: true },
        { key: 'Water Resistance', value: 'IPX4', isHighlight: false },
      ],
    })!;

    const matrix = buildComponentCompareMatrix([earA, earB], false, 0);
    expect(matrix.products).toHaveLength(2);

    // Strictly NO Delivery row anywhere in compare matrix
    const allRows = matrix.groups.flatMap((g) => g.rows);
    expect(allRows.some((r) => /delivery/i.test(r.labelEn))).toBe(false);

    // Pricing uses customer-facing selling price (maxPrice 3890 vs 8490), lower price wins
    const priceRow = allRows.find((r) => r.id === 'core:price')!;
    expect(priceRow.values[0].numericValue).toBe(3890);
    expect(priceRow.values[0].isWinner).toBe(true);
    expect(matrix.bestValueIndex).toBe(0);

    // ANC: 50dB beats 46dB (+4dB delta vs baseline)
    const ancRow = allRows.find((r) => r.id === 'spec:noise cancellation')!;
    expect(ancRow.groupId).toBe('anc_calls');
    expect(ancRow.values[1].isWinner).toBe(true);
    expect(ancRow.values[1].deltaFromBaseline).toBe('+4dB');
    expect(ancRow.values[1].deltaPositive).toBe(true);

    // Latency: LOWER is better (45ms beats 80ms, -35ms delta is positive!)
    const latRow = allRows.find((r) => r.id === 'spec:low latency')!;
    expect(latRow.values[1].isWinner).toBe(true);
    expect(latRow.values[1].deltaFromBaseline).toBe('-35ms');
    expect(latRow.values[1].deltaPositive).toBe(true);

    // Battery: 50H beats 34H (+16H)
    const batRow = allRows.find((r) => r.id === 'spec:total playback')!;
    expect(batRow.groupId).toBe('battery_power');
    expect(batRow.values[1].isWinner).toBe(true);
    expect(batRow.values[1].deltaFromBaseline).toBe('+16H');

    // Water Resistance: IPX5 (earA) beats IPX4 (earB)
    const ipRow = allRows.find((r) => r.id === 'spec:water resistance')!;
    expect(ipRow.groupId).toBe('build_durability');
    expect(ipRow.values[0].isWinner).toBe(true);

    // Warranty & Metric parser checks
    expect(parseWarrantyMonths('18 Months Official Warranty')).toBe(18);
    expect(parseWarrantyMonths('1 Year Brand Warranty')).toBe(12);
    expect(parseSpecMetric('output power', '200W Max (140W PD 3.1)')?.value).toBe(200);
    expect(parseSpecMetric('battery capacity', '25,000mAh')?.value).toBe(25000);
  });
});

describe('Promo Code Management & Checkout Validation (Firestore promoCodes)', () => {
  const now = 1_760_000_000_000;
  const earbudProd = mapFirestoreProduct('prod_buds', {
    title: 'QCY MeloBuds Pro',
    brand: 'QCY',
    categoryId: 'audio',
    basePrice: 3500,
    minPrice: 2200,
    maxPrice: 3800,
  })!;
  const watchProd = mapFirestoreProduct('prod_watch', {
    title: 'Amazfit Bip Max',
    brand: 'Amazfit',
    categoryId: 'wearables',
    basePrice: 6000,
    minPrice: 4100,
    maxPrice: 6000,
  })!;

  const cartEarbud = {
    id: 'prod_buds_v1',
    productId: 'prod_buds',
    variantId: 'v1',
    title: earbudProd.title,
    variantName: 'Black',
    price: 3800,
    quantity: 1,
    imageUrl: '',
    stockAvailable: 10,
  };
  const cartWatch = {
    id: 'prod_watch_v1',
    productId: 'prod_watch',
    variantId: 'v1',
    title: watchProd.title,
    variantName: 'Black',
    price: 6000,
    quantity: 1,
    imageUrl: '',
    stockAvailable: 5,
  };

  it('normalizes promo codes, validates drafts, and computes promo status badges', () => {
    expect(normalizePromoCode(' save 15! ')).toBe('SAVE15');
    expect(
      validatePromoDraft({
        code: 'AB',
        discountType: 'FIXED',
        discountValue: 100,
        scopeType: 'ALL',
        allowedCategories: [],
        allowedProductIds: [],
        minSubtotal: 0,
        perUserLimit: 1,
        isActive: true,
      }).valid
    ).toBe(false);
    expect(
      validatePromoDraft({
        code: 'SAVE20',
        discountType: 'PERCENT',
        discountValue: 120,
        scopeType: 'ALL',
        allowedCategories: [],
        allowedProductIds: [],
        minSubtotal: 0,
        perUserLimit: 1,
        isActive: true,
      }).valid
    ).toBe(false);
    expect(
      validatePromoDraft({
        code: 'EARBUDS15',
        discountType: 'PERCENT',
        discountValue: 15,
        scopeType: 'CATEGORIES',
        allowedCategories: [],
        allowedProductIds: [],
        minSubtotal: 0,
        perUserLimit: 1,
        isActive: true,
      }).valid
    ).toBe(false);

    expect(
      getPromoStatus(
        { isActive: false, startsAtMillis: now - 1000, expiresAtMillis: now + 10000, usedCount: 0 },
        now
      )
    ).toBe('PAUSED');
    expect(
      getPromoStatus(
        { isActive: true, startsAtMillis: now - 10000, expiresAtMillis: now - 100, usedCount: 0 },
        now
      )
    ).toBe('EXPIRED');
    expect(
      getPromoStatus(
        { isActive: true, startsAtMillis: now - 1000, expiresAtMillis: now + 10000, usedCount: 5, usageLimitTotal: 5 },
        now
      )
    ).toBe('EXHAUSTED');
    expect(
      getPromoStatus(
        { isActive: true, startsAtMillis: now - 1000, expiresAtMillis: now + 10000, usedCount: 2, usageLimitTotal: 5 },
        now
      )
    ).toBe('ACTIVE');
  });

  it('evaluates PERCENT cap, category/product scope, min/max subtotal, limits, and EN/BN errors using selling maxPrice', () => {
    const pctPromo = mapFirestorePromoCode('EAR15', {
      code: 'ear15',
      discountType: 'PERCENT',
      discountValue: 15,
      maxDiscountCap: 500,
      scopeType: 'CATEGORIES',
      allowedCategories: ['Wireless Earbuds'],
      minSubtotal: 3000,
      maxSubtotal: 10000,
      startsAtMillis: now - 60_000,
      expiresAtMillis: now + 60_000,
      usageLimitTotal: 10,
      perUserLimit: 1,
      usedCount: 2,
      userUsage: { uid_used: 1 },
      isActive: true,
    })!;

    // Uses maxPrice (3800), NOT minPrice (2200): 15% of 3800 = 570 -> capped to 500
    const ok = evaluatePromoCode(pctPromo, [cartEarbud], [earbudProd, watchProd], 'uid_new', now);
    expect(ok.valid).toBe(true);
    expect(ok.eligibleSubtotal).toBe(3800);
    expect(ok.discountAmount).toBe(500);
    expect(ok.scopeType).toBe('CATEGORIES');

    // Wrong category -> NOT_APPLICABLE with EN & BN errors
    const wrongCat = evaluatePromoCode(pctPromo, [cartWatch], [earbudProd, watchProd], 'uid_new', now);
    expect(wrongCat.valid).toBe(false);
    expect(wrongCat.errorCode).toBe('NOT_APPLICABLE');
    expect(wrongCat.errorEn).toContain('Wireless Earbuds');
    expect(wrongCat.errorBn).toContain('Wireless Earbuds');

    // Per-user limit reached
    const usedRes = evaluatePromoCode(pctPromo, [cartEarbud], [earbudProd, watchProd], 'uid_used', now);
    expect(usedRes.valid).toBe(false);
    expect(usedRes.errorCode).toBe('USER_LIMIT_REACHED');
    expect(usedRes.errorBn).toBeTruthy();

    // Expired
    const expiredRes = evaluatePromoCode(
      { ...pctPromo, expiresAtMillis: now - 10 },
      [cartEarbud],
      [earbudProd, watchProd],
      'uid_new',
      now
    );
    expect(expiredRes.valid).toBe(false);
    expect(expiredRes.errorCode).toBe('EXPIRED');
    expect(expiredRes.errorBn).toBeTruthy();

    // Min subtotal not met
    const minFail = evaluatePromoCode(
      { ...pctPromo, minSubtotal: 5000 },
      [cartEarbud],
      [earbudProd, watchProd],
      'uid_new',
      now
    );
    expect(minFail.valid).toBe(false);
    expect(minFail.errorCode).toBe('MIN_SUBTOTAL_NOT_MET');
    expect(minFail.errorEn).toContain('5,000');

    // Product-scoped FIXED discount maps appliedPromo on orders cleanly
    const fixedProdPromo = mapFirestorePromoCode('WATCH700', {
      code: 'WATCH700',
      discountType: 'FIXED',
      discountValue: 700,
      scopeType: 'PRODUCTS',
      allowedProductIds: ['prod_watch'],
      minSubtotal: 0,
      startsAtMillis: now - 60_000,
      expiresAtMillis: now + 60_000,
      perUserLimit: 2,
      usedCount: 0,
      isActive: true,
    })!;
    const prodOk = evaluatePromoCode(fixedProdPromo, [cartEarbud, cartWatch], [earbudProd, watchProd], 'uid_new', now);
    expect(prodOk.valid).toBe(true);
    expect(prodOk.eligibleSubtotal).toBe(6000);
    expect(prodOk.discountAmount).toBe(700);

    const mappedOrder = mapFirestoreOrder('MT-20261220-1234', {
      orderId: 'MT-20261220-1234',
      userId: 'uid_new',
      subtotal: 9800,
      discountAmount: 700,
      appliedPromo: { code: 'WATCH700', discountAmount: 700, scopeType: 'PRODUCTS' },
      deliveryFee: 0,
      totalAmount: 9100,
      status: 'PENDING',
    });
    expect(mappedOrder.appliedPromo).toEqual({
      code: 'WATCH700',
      discountAmount: 700,
      scopeType: 'PRODUCTS',
    });
  });
});
