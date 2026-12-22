import type {
  CartItem,
  Product,
  PromoCode,
  PromoDiscountType,
  PromoScopeType,
} from '../types/models';
import {
  getCanonicalCategoryName,
  resolveCanonicalCategoryId,
} from './checkoutMath';
import { formatPrice } from './priceFormatter';
import { getCustomerDisplayPrice } from './taobaoImporterUtils';

export const ALLOWED_PROMO_CATEGORIES = [
  'Wireless Earbuds',
  'Smart Glasses',
  'Smartwatches',
  'Power Banks',
] as const;

export const PROMO_DURATION_PRESETS = [
  { days: 1, labelEn: '1 Day', labelBn: '১ দিন' },
  { days: 3, labelEn: '3 Days', labelBn: '৩ দিন' },
  { days: 7, labelEn: '7 Days', labelBn: '৭ দিন' },
  { days: 14, labelEn: '14 Days', labelBn: '১৪ দিন' },
  { days: 30, labelEn: '30 Days', labelBn: '৩০ দিন' },
  { days: 90, labelEn: '90 Days', labelBn: '৯০ দিন' },
] as const;

export type PromoStatus = 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'SCHEDULED' | 'EXHAUSTED';

export type PromoValidationErrorCode =
  | 'EMPTY_CODE'
  | 'NOT_FOUND'
  | 'INACTIVE'
  | 'NOT_STARTED'
  | 'EXPIRED'
  | 'TOTAL_LIMIT_REACHED'
  | 'USER_LIMIT_REACHED'
  | 'EMPTY_CART'
  | 'NOT_APPLICABLE'
  | 'MIN_SUBTOTAL_NOT_MET'
  | 'MAX_SUBTOTAL_EXCEEDED';

export interface PromoValidationResult {
  valid: boolean;
  code?: string;
  discountAmount: number;
  eligibleSubtotal: number;
  cartSubtotal: number;
  scopeType?: PromoScopeType;
  errorCode?: PromoValidationErrorCode;
  errorEn?: string;
  errorBn?: string;
}

export function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function getPromoStatus(
  promo: Pick<PromoCode, 'isActive' | 'startsAtMillis' | 'expiresAtMillis' | 'usedCount' | 'usageLimitTotal'>,
  nowMillis = Date.now()
): PromoStatus {
  if (!promo.isActive) return 'PAUSED';
  if (promo.expiresAtMillis <= nowMillis) return 'EXPIRED';
  if (promo.startsAtMillis > nowMillis) return 'SCHEDULED';
  if (
    promo.usageLimitTotal != null &&
    promo.usageLimitTotal > 0 &&
    promo.usedCount >= promo.usageLimitTotal
  ) {
    return 'EXHAUSTED';
  }
  return 'ACTIVE';
}

export interface PromoDraftInput {
  code: string;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscountCap?: number | null;
  scopeType: PromoScopeType;
  allowedCategories: string[];
  allowedProductIds: string[];
  minSubtotal: number;
  maxSubtotal?: number | null;
  durationDays?: number;
  startsAtMillis?: number;
  expiresAtMillis?: number;
  usageLimitTotal?: number | null;
  perUserLimit: number;
  isActive: boolean;
}

export function validatePromoDraft(
  draft: PromoDraftInput
): { valid: boolean; errorEn?: string; errorBn?: string } {
  const cleanCode = normalizePromoCode(draft.code);
  if (cleanCode.length < 3 || cleanCode.length > 32) {
    return {
      valid: false,
      errorEn: 'Promo code must be 3–32 characters (letters, numbers, - or _).',
      errorBn: 'প্রোমো কোড ৩–৩২ অক্ষরের হতে হবে (ইংরেজি অক্ষর, সংখ্যা, - বা _)।',
    };
  }
  if (!Number.isFinite(draft.discountValue) || draft.discountValue <= 0) {
    return {
      valid: false,
      errorEn: 'Discount value must be greater than 0.',
      errorBn: 'ডিসকাউন্টের মান ০ এর বেশি হতে হবে।',
    };
  }
  if (draft.discountType === 'PERCENT' && draft.discountValue > 100) {
    return {
      valid: false,
      errorEn: 'Percentage discount cannot exceed 100%.',
      errorBn: 'শতকরা ডিসকাউন্ট ১০০% এর বেশি হতে পারবে না।',
    };
  }
  if (draft.scopeType === 'CATEGORIES' && draft.allowedCategories.length === 0) {
    return {
      valid: false,
      errorEn: 'Select at least one allowed category.',
      errorBn: 'কমপক্ষে একটি অনুমোদিত ক্যাটাগরি নির্বাচন করুন।',
    };
  }
  if (draft.scopeType === 'PRODUCTS' && draft.allowedProductIds.length === 0) {
    return {
      valid: false,
      errorEn: 'Select at least one eligible product.',
      errorBn: 'কমপক্ষে একটি অনুমোদিত পণ্য নির্বাচন করুন।',
    };
  }
  if (
    draft.maxSubtotal != null &&
    draft.maxSubtotal > 0 &&
    draft.maxSubtotal < draft.minSubtotal
  ) {
    return {
      valid: false,
      errorEn: 'Maximum subtotal must be greater than or equal to minimum subtotal.',
      errorBn: 'সর্বোচ্চ সাবটোটাল সর্বনিম্ন সাবটোটালের সমান বা বেশি হতে হবে।',
    };
  }
  if (
    draft.expiresAtMillis != null &&
    draft.startsAtMillis != null &&
    draft.expiresAtMillis <= draft.startsAtMillis
  ) {
    return {
      valid: false,
      errorEn: 'Expiry date must be later than start date.',
      errorBn: 'মেয়াদ শেষের তারিখ শুরুর তারিখের পরে হতে হবে।',
    };
  }
  if (!Number.isFinite(draft.perUserLimit) || draft.perUserLimit < 1) {
    return {
      valid: false,
      errorEn: 'Per-user limit must be at least 1.',
      errorBn: 'প্রতি ব্যবহারকারীর সীমা কমপক্ষে ১ হতে হবে।',
    };
  }
  return { valid: true };
}

/**
 * Resolves customer-only selling price (`maxPrice` in BDT) for a cart item.
 * Never reads or exposes `minPrice` landed cost or profit margin fields.
 */
function resolveItemSellingUnitPrice(
  item: CartItem,
  productById: Map<string, Product>
): number {
  const prod = productById.get(item.productId);
  if (prod) {
    const customerTop = getCustomerDisplayPrice(prod);
    if (prod.variants.length > 1) {
      const matched = prod.variants.find((v) => v.variantId === item.variantId);
      if (matched && matched.price > 0) return Math.round(matched.price);
    }
    if (customerTop > 0) return Math.round(customerTop);
  }
  return Math.max(0, Math.round(item.price));
}

function isCartItemEligibleForPromo(
  item: CartItem,
  promo: PromoCode,
  productById: Map<string, Product>
): boolean {
  if (promo.scopeType === 'ALL') return true;
  if (promo.scopeType === 'PRODUCTS') {
    return promo.allowedProductIds.includes(item.productId);
  }
  if (promo.scopeType === 'CATEGORIES') {
    const prod = productById.get(item.productId);
    if (!prod) return false;
    const itemCatId = resolveCanonicalCategoryId(prod.categoryId) ?? resolveCanonicalCategoryId(prod.categoryName);
    const itemCatName = itemCatId ? getCanonicalCategoryName(itemCatId) : prod.categoryName;
    const normalizedAllowed = new Set(
      promo.allowedCategories.map((c) => {
        const cid = resolveCanonicalCategoryId(c);
        const mappedName = cid ? getCanonicalCategoryName(cid) : c;
        return (mappedName || c).toLowerCase();
      })
    );
    return (
      (itemCatName && normalizedAllowed.has(itemCatName.toLowerCase())) ||
      normalizedAllowed.has(prod.categoryId.toLowerCase()) ||
      normalizedAllowed.has(prod.categoryName.toLowerCase())
    );
  }
  return false;
}

/**
 * Validates a Firestore `PromoCode` against the customer's cart items strictly using
 * customer-facing selling prices (`maxPrice` in ৳) and returns bilingual EN/BN errors.
 */
export function evaluatePromoCode(
  promo: PromoCode | null | undefined,
  cartItems: CartItem[],
  products: Product[],
  userId?: string | null,
  nowMillis = Date.now()
): PromoValidationResult {
  if (!promo) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal: 0,
      errorCode: 'NOT_FOUND',
      errorEn: 'Promo code not found. Please check the spelling and try again.',
      errorBn: 'প্রোমো কোডটি খুঁজে পাওয়া যায়নি। অনুগ্রহ করে বানান যাচাই করুন।',
    };
  }

  if (cartItems.length === 0) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal: 0,
      errorCode: 'EMPTY_CART',
      errorEn: 'Add items to your cart before applying a promo code.',
      errorBn: 'প্রোমো কোড ব্যবহার করার আগে কার্টে পণ্য যোগ করুন।',
    };
  }

  if (!promo.isActive) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal: 0,
      errorCode: 'INACTIVE',
      errorEn: 'This promo code is currently paused.',
      errorBn: 'এই প্রোমো কোডটি বর্তমানে বন্ধ রয়েছে।',
    };
  }

  if (promo.startsAtMillis > nowMillis) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal: 0,
      errorCode: 'NOT_STARTED',
      errorEn: 'This promo code is not active yet.',
      errorBn: 'এই প্রোমো কোডটি এখনো চালু হয়নি।',
    };
  }

  if (promo.expiresAtMillis <= nowMillis) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal: 0,
      errorCode: 'EXPIRED',
      errorEn: 'This promo code has expired.',
      errorBn: 'এই প্রোমো কোডটির মেয়াদ শেষ হয়ে গেছে।',
    };
  }

  if (
    promo.usageLimitTotal != null &&
    promo.usageLimitTotal > 0 &&
    promo.usedCount >= promo.usageLimitTotal
  ) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal: 0,
      errorCode: 'TOTAL_LIMIT_REACHED',
      errorEn: 'This promo code has reached its total usage limit.',
      errorBn: 'এই প্রোমো কোডটির মোট ব্যবহারের সীমা শেষ হয়ে গেছে।',
    };
  }

  if (userId && promo.userUsage) {
    const usedByUser = Number(promo.userUsage[userId] ?? 0);
    if (usedByUser >= promo.perUserLimit) {
      return {
        valid: false,
        discountAmount: 0,
        eligibleSubtotal: 0,
        cartSubtotal: 0,
        errorCode: 'USER_LIMIT_REACHED',
        errorEn: `You have already used this promo code (${promo.perUserLimit}x per user limit).`,
        errorBn: `আপনি ইতিমধ্যে এই প্রোমো কোডটি সর্বোচ্চ ${promo.perUserLimit} বার ব্যবহার করেছেন।`,
      };
    }
  }

  const productById = new Map(products.map((p) => [p.id, p]));
  let cartSubtotal = 0;
  let eligibleSubtotal = 0;

  for (const item of cartItems) {
    const unitSelling = resolveItemSellingUnitPrice(item, productById);
    const lineTotal = unitSelling * Math.max(0, item.quantity);
    cartSubtotal += lineTotal;
    if (isCartItemEligibleForPromo(item, promo, productById)) {
      eligibleSubtotal += lineTotal;
    }
  }

  if (eligibleSubtotal <= 0) {
    const scopeHintEn =
      promo.scopeType === 'CATEGORIES'
        ? `Valid only for: ${promo.allowedCategories.join(', ')}.`
        : 'Not applicable to the selected items in your cart.';
    const scopeHintBn =
      promo.scopeType === 'CATEGORIES'
        ? `শুধুমাত্র এই ক্যাটাগরিতে প্রযোজ্য: ${promo.allowedCategories.join(', ')}।`
        : 'আপনার কার্টে থাকা পণ্যের জন্য এই কোডটি প্রযোজ্য নয়।';
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      cartSubtotal,
      errorCode: 'NOT_APPLICABLE',
      errorEn: scopeHintEn,
      errorBn: scopeHintBn,
    };
  }

  if (promo.minSubtotal > 0 && cartSubtotal < promo.minSubtotal) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal,
      cartSubtotal,
      errorCode: 'MIN_SUBTOTAL_NOT_MET',
      errorEn: `Minimum order of ${formatPrice(promo.minSubtotal, false)} required.`,
      errorBn: `ন্যূনতম ${formatPrice(promo.minSubtotal, true)} টাকার অর্ডার প্রয়োজন।`,
    };
  }

  if (
    promo.maxSubtotal != null &&
    promo.maxSubtotal > 0 &&
    cartSubtotal > promo.maxSubtotal
  ) {
    return {
      valid: false,
      discountAmount: 0,
      eligibleSubtotal,
      cartSubtotal,
      errorCode: 'MAX_SUBTOTAL_EXCEEDED',
      errorEn: `This code is valid only on orders up to ${formatPrice(promo.maxSubtotal, false)}.`,
      errorBn: `এই কোডটি সর্বোচ্চ ${formatPrice(promo.maxSubtotal, true)} টাকার অর্ডারের জন্য প্রযোজ্য।`,
    };
  }

  let discountAmount = 0;
  if (promo.discountType === 'PERCENT') {
    discountAmount = Math.round((eligibleSubtotal * promo.discountValue) / 100);
    if (promo.maxDiscountCap != null && promo.maxDiscountCap > 0) {
      discountAmount = Math.min(discountAmount, promo.maxDiscountCap);
    }
  } else {
    discountAmount = Math.round(promo.discountValue);
  }

  // Never exceed the eligible subtotal or total cart subtotal
  discountAmount = Math.max(0, Math.min(discountAmount, eligibleSubtotal, cartSubtotal));

  return {
    valid: true,
    code: promo.code,
    discountAmount,
    eligibleSubtotal,
    cartSubtotal,
    scopeType: promo.scopeType,
  };
}
