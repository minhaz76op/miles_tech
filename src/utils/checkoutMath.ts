import type {
  FilterCriteria,
  PaymentMethod,
  Product,
  StoreConfig,
} from '../types/models';
import { productMatchesSpecFacets } from './facetUtils';
import { getCustomerDisplayPrice } from './taobaoImporterUtils';

export const OFFICIAL_FACEBOOK_URL = 'https://www.facebook.com/milestech.bd';

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  freeDeliveryThreshold: 3000,
  deliveryFeeInsideDhaka: 70,
  deliveryFeeOutsideDhaka: 130,
  bkashCashoutRate: Number(import.meta.env?.VITE_BKASH_CASHOUT_RATE) || 0.0185,
  nagadCashoutRate: Number(import.meta.env?.VITE_NAGAD_CASHOUT_RATE) || 0.0145,
  bkashReceiverNumber:
    (import.meta.env?.VITE_BKASH_RECEIVER_NUMBER as string) || '01757415576',
  nagadReceiverNumber:
    (import.meta.env?.VITE_NAGAD_RECEIVER_NUMBER as string) || '01757415576',
  supportWhatsAppNumber:
    (import.meta.env?.VITE_WHATSAPP_SUPPORT_NUMBER as string) || '8801757415576',
};

export function calculateDeliveryFee(
  isInsideDhaka: boolean,
  subtotal: number,
  config: Pick<
    StoreConfig,
    'freeDeliveryThreshold' | 'deliveryFeeInsideDhaka' | 'deliveryFeeOutsideDhaka'
  > = DEFAULT_STORE_CONFIG
): number {
  if (subtotal <= 0 || subtotal >= config.freeDeliveryThreshold) return 0;
  return isInsideDhaka
    ? config.deliveryFeeInsideDhaka
    : config.deliveryFeeOutsideDhaka;
}

export interface CashoutCalculation {
  cashoutCharge: number;
  cashoutRate: number;
  cashoutProvider: 'bKash' | 'Nagad' | null;
}

export function calculateCashout(
  method: PaymentMethod,
  baseAmount: number,
  bkashRate = DEFAULT_STORE_CONFIG.bkashCashoutRate,
  nagadRate = DEFAULT_STORE_CONFIG.nagadCashoutRate
): CashoutCalculation {
  const safeBase = Math.max(0, baseAmount);
  if (method === 'BKASH') {
    return {
      cashoutCharge: Math.ceil(safeBase * bkashRate),
      cashoutRate: bkashRate,
      cashoutProvider: 'bKash',
    };
  }
  if (method === 'NAGAD') {
    return {
      cashoutCharge: Math.ceil(safeBase * nagadRate),
      cashoutRate: nagadRate,
      cashoutProvider: 'Nagad',
    };
  }
  return {
    cashoutCharge: 0,
    cashoutRate: 0,
    cashoutProvider: null,
  };
}

export function formatCashoutRatePercent(rate: number): string {
  const pct = (rate * 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `${pct}%`;
}

export function getProductTotalStock(product: Product): number {
  if (!product.inStock) return 0;
  if (product.variants.length === 0) return product.inStock ? 10 : 0;
  return product.variants.reduce((sum, v) => sum + v.stockQuantity, 0);
}

export function isProductInStock(product: Product): boolean {
  return product.inStock && getProductTotalStock(product) > 0;
}

const CANONICAL_CATEGORY_GROUPS: {
  id: 'audio' | 'smartglasses' | 'wearables' | 'powerbanks';
  nameEn: string;
  aliases: Set<string>;
}[] = [
  {
    id: 'audio',
    nameEn: 'Wireless Earbuds',
    aliases: new Set([
      'audio',
      'earbuds',
      'earbud',
      'wirelessearbuds',
      'wirelessearbud',
      'wirelessaudio',
      'tws',
      'earphone',
      'earphones',
      'ওয়্যারলেসইয়ারবাড',
      'ইয়ারবাড',
    ]),
  },
  {
    id: 'smartglasses',
    nameEn: 'Smart Glasses',
    aliases: new Set([
      'smartglasses',
      'smartglass',
      'glasses',
      'audioglasses',
      'eyewear',
      'sunglasses',
      'স্মার্টগ্লাস',
    ]),
  },
  {
    id: 'wearables',
    nameEn: 'Smartwatches',
    aliases: new Set([
      'wearables',
      'wearable',
      'smartwatches',
      'smartwatch',
      'watches',
      'watch',
      'স্মার্টওয়াচ',
    ]),
  },
  {
    id: 'powerbanks',
    nameEn: 'Power Banks',
    aliases: new Set([
      'powerbanks',
      'powerbank',
      'batterybank',
      'portablecharger',
      'powerandcables',
      'powercables',
      'power',
      'পাওয়ারব্যাংক',
    ]),
  },
];

function normalizeCategoryToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[\s_-]+/g, '');
}

/**
 * Resolves any category slug, alias, or display label (e.g., "audio", "wireless-earbuds",
 * "Wireless Earbuds", "smart-glasses", "smartwatches", "power-banks") to one of our 4
 * canonical Firestore category IDs (`audio`, `smartglasses`, `wearables`, `powerbanks`).
 */
export function resolveCanonicalCategoryId(
  raw: string | null | undefined
): string | null {
  if (!raw || !raw.trim()) return null;
  const norm = normalizeCategoryToken(raw);
  if (!norm || norm === 'all') return null;
  const match = CANONICAL_CATEGORY_GROUPS.find((g) => g.aliases.has(norm));
  return match ? match.id : raw.trim();
}

export function getCanonicalCategoryName(
  categoryId: string | null | undefined
): string | null {
  const canonical = resolveCanonicalCategoryId(categoryId);
  if (!canonical) return null;
  return (
    CANONICAL_CATEGORY_GROUPS.find((g) => g.id === canonical)?.nameEn ?? null
  );
}

export function isCategoryEquivalent(cat1: string, cat2: string): boolean {
  const c1 = normalizeCategoryToken(cat1);
  const c2 = normalizeCategoryToken(cat2);
  if (!c1 || !c2) return false;
  if (c1 === c2) return true;
  return CANONICAL_CATEGORY_GROUPS.some(
    (g) => g.aliases.has(c1) && g.aliases.has(c2)
  );
}

export function filterAndSortProducts(
  products: Product[],
  filter: FilterCriteria
): Product[] {
  const query = filter.query.trim().toLowerCase();

  const filtered = products.filter((prod) => {
    if (!prod.isActive) return false;

    const canonicalFilterCat = resolveCanonicalCategoryId(filter.categoryId);
    const catMatches =
      !canonicalFilterCat ||
      prod.categoryId.toLowerCase() === canonicalFilterCat.toLowerCase() ||
      isCategoryEquivalent(prod.categoryId, canonicalFilterCat) ||
      isCategoryEquivalent(prod.categoryName, canonicalFilterCat);

    const selectedBrands =
      filter.brands && filter.brands.length > 0
        ? filter.brands
        : filter.brand
          ? [filter.brand]
          : [];
    const brandMatches =
      selectedBrands.length === 0 ||
      selectedBrands.some(
        (b) => prod.brand.toLowerCase() === b.toLowerCase()
      );

    const queryMatches =
      !query ||
      prod.title.toLowerCase().includes(query) ||
      (prod.titleBn?.toLowerCase().includes(query) ?? false) ||
      prod.brand.toLowerCase().includes(query) ||
      prod.categoryName.toLowerCase().includes(query) ||
      (prod.sku?.toLowerCase().includes(query) ?? false) ||
      (prod.searchKeywords?.some((kw) => kw.toLowerCase().includes(query)) ??
        false) ||
      isCategoryEquivalent(prod.categoryId, query);

    const availabilityKeys = new Set(filter.availability ?? []);
    if (filter.inStockOnly) availabilityKeys.add('IN_STOCK');
    const availabilityMatches =
      availabilityKeys.size === 0 ||
      Array.from(availabilityKeys).every((key) => {
        if (key === 'IN_STOCK') return isProductInStock(prod);
        if (key === 'PRE_ORDER') return prod.isPreOrder;
        if (key === 'FLASH_SALE') return prod.isFlashSale;
        if (key === 'BEST_SELLER') return prod.isBestSeller;
        if (key === 'NEW_ARRIVAL') return prod.isNewArrival;
        return true;
      });

    const specMatches = productMatchesSpecFacets(prod, filter.specFacets);

    const customerPrice = getCustomerDisplayPrice(prod);
    const minMatches =
      filter.minPrice == null || customerPrice >= filter.minPrice;
    const maxMatches =
      filter.maxPrice == null || customerPrice <= filter.maxPrice;

    return (
      catMatches &&
      brandMatches &&
      queryMatches &&
      availabilityMatches &&
      specMatches &&
      minMatches &&
      maxMatches
    );
  });

  const sorted = [...filtered];
  switch (filter.sortOption) {
    case 'PRICE_LOW_TO_HIGH':
      sorted.sort(
        (a, b) => getCustomerDisplayPrice(a) - getCustomerDisplayPrice(b)
      );
      break;
    case 'PRICE_HIGH_TO_LOW':
      sorted.sort(
        (a, b) => getCustomerDisplayPrice(b) - getCustomerDisplayPrice(a)
      );
      break;
    case 'NEWEST':
      sorted.sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      break;
    case 'RATING':
      sorted.sort(
        (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount
      );
      break;
    case 'IN_STOCK_FIRST':
      sorted.sort(
        (a, b) =>
          Number(isProductInStock(b)) - Number(isProductInStock(a)) ||
          b.salesCount - a.salesCount ||
          b.createdAtMillis - a.createdAtMillis
      );
      break;
    case 'POPULARITY':
    default:
      sorted.sort((a, b) => b.salesCount - a.salesCount);
      break;
  }

  return sorted;
}

// Zero hardcoded/demo promo codes — all promo codes are managed live in Firestore `promoCodes` collection.
export const AVAILABLE_COUPONS: Record<string, number> = {};
