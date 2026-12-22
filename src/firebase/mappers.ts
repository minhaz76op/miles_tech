import type { DocumentData } from 'firebase/firestore';
import {
  getCanonicalCategoryName,
  resolveCanonicalCategoryId,
} from '../utils/checkoutMath';
import { sanitizeProductVariants } from '../utils/variantUtils';
import { normalizeVariantType } from '../utils/productEditorUtils';
import type {
  Address,
  AppliedPromo,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductSpecItem,
  ProductVariant,
  PromoCode,
  PromoDiscountType,
  PromoScopeType,
  TimelineEntry,
} from '../types/models';

export function normalizeOrderStatus(raw: unknown): OrderStatus {
  const val = String(raw ?? 'PENDING').trim().toUpperCase();
  if (val === 'CONFIRMED' || val === 'PROCESSING') return 'CONFIRMED';
  if (val === 'SHIPPED') return 'SHIPPED';
  if (val === 'DELIVERED') return 'DELIVERED';
  if (val === 'CANCELLED' || val === 'CANCELED') return 'CANCELLED';
  return 'PENDING';
}

function toMillis(ts: unknown, fallback = Date.now()): number {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts && typeof ts === 'object') {
    const maybeTs = ts as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
    if (typeof maybeTs.seconds === 'number') return maybeTs.seconds * 1000;
  }
  return fallback;
}

export function mapFirestoreProduct(id: string, data: DocumentData): Product | null {
  const basePrice = Number(data.basePrice ?? data.price ?? 0);
  if (!Number.isFinite(basePrice) || basePrice <= 0) return null;

  const minPriceRaw =
    data.minPrice != null ? Number(data.minPrice) : undefined;
  const minPrice =
    minPriceRaw != null && Number.isFinite(minPriceRaw) && minPriceRaw > 0
      ? Math.round(minPriceRaw)
      : undefined;

  const mainPriceRaw =
    data.mainPrice != null ? Number(data.mainPrice) : undefined;
  const mainPrice =
    mainPriceRaw != null && Number.isFinite(mainPriceRaw) && mainPriceRaw > 0
      ? Math.round(mainPriceRaw)
      : undefined;

  const maxPriceRaw =
    data.maxPrice != null ? Number(data.maxPrice) : undefined;
  const maxPrice =
    maxPriceRaw != null && Number.isFinite(maxPriceRaw) && maxPriceRaw > 0
      ? Math.round(maxPriceRaw)
      : undefined;

  const profitAmountRaw =
    data.profitAmount != null ? Number(data.profitAmount) : undefined;
  const profitAmount =
    profitAmountRaw != null && Number.isFinite(profitAmountRaw)
      ? Math.round(profitAmountRaw)
      : minPrice != null
        ? Math.round((mainPrice ?? basePrice) - minPrice)
        : undefined;

  const profitPercentRaw =
    data.profitPercent != null ? Number(data.profitPercent) : undefined;
  const profitPercent =
    profitPercentRaw != null && Number.isFinite(profitPercentRaw)
      ? Math.round(profitPercentRaw)
      : minPrice != null && minPrice > 0 && profitAmount != null
        ? Math.round((profitAmount / minPrice) * 100)
        : undefined;

  const sourceKey =
    typeof data.sourceKey === 'string' && data.sourceKey.trim()
      ? data.sourceKey.trim()
      : undefined;

  const displaySellingPrice = Math.max(
    basePrice,
    mainPrice ?? 0,
    maxPrice ?? 0
  );

  const originalPriceRaw =
    data.originalPrice != null ? Number(data.originalPrice) : undefined;
  const originalPrice =
    originalPriceRaw && originalPriceRaw > displaySellingPrice
      ? originalPriceRaw
      : undefined;

  const discountPercent =
    typeof data.discountPercent === 'number'
      ? data.discountPercent
      : originalPrice
        ? Math.round(((originalPrice - displaySellingPrice) / originalPrice) * 100)
        : 0;

  const rawVariants = Array.isArray(data.variants) ? data.variants : [];
  const rawMappedVariants: ProductVariant[] = rawVariants.map(
    (v: Record<string, unknown>, idx: number) => ({
      variantId: String(v.variantId || `v_${idx + 1}`),
      name: String(v.name || 'Standard'),
      variantType: normalizeVariantType(v.variantType ?? v.type),
      colorHex: typeof v.colorHex === 'string' ? v.colorHex : undefined,
      edition: typeof v.edition === 'string' ? v.edition : undefined,
      specs: typeof v.specs === 'string' ? v.specs : undefined,
      price: Number(v.price ?? basePrice) || basePrice,
      priceOffset:
        typeof v.priceOffset === 'number' && Number.isFinite(v.priceOffset)
          ? v.priceOffset
          : undefined,
      stockQuantity: Math.max(
        0,
        Number(v.stockQuantity ?? v.stock ?? 0) || 0
      ),
      sku: String(v.sku || `MT-${id.slice(0, 4).toUpperCase()}-${idx + 1}`),
      imageUrl:
        typeof v.imageUrl === 'string' && v.imageUrl.trim()
          ? v.imageUrl.trim()
          : undefined,
    })
  );

  const rawImages: string[] = Array.isArray(data.images)
    ? data.images.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const rawGalleryUrls: string[] = Array.isArray(data.galleryUrls)
    ? data.galleryUrls.filter(
        (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
      )
    : [];
  const mergedExtras = Array.from(new Set([...rawImages, ...rawGalleryUrls]));
  const primaryImage =
    (typeof data.imageUrl === 'string' && data.imageUrl.trim()) ||
    mergedExtras[0] ||
    '/assets/placeholder.png';
  const images = [
    primaryImage,
    ...mergedExtras.filter((u) => u !== primaryImage),
  ];
  const galleryUrls = mergedExtras.filter((u) => u !== primaryImage);

  const title = String(data.title || 'Untitled Product');
  const variants = sanitizeProductVariants(
    title,
    rawMappedVariants,
    primaryImage,
    images
  );

  // Merge any verified per-color variant images into the product gallery without duplicates
  const variantExtraImages = variants
    .map((v) => v.imageUrl?.trim())
    .filter((u): u is string => Boolean(u) && u !== primaryImage);
  const enrichedGalleryUrls = Array.from(
    new Set([...galleryUrls, ...variantExtraImages])
  );
  const enrichedImages = Array.from(
    new Set([primaryImage, ...images.filter((u) => u !== primaryImage), ...variantExtraImages])
  );

  const variantTotalStock = variants.reduce((s, v) => s + v.stockQuantity, 0);
  const inStock =
    typeof data.inStock === 'boolean'
      ? data.inStock
      : variants.length > 0
        ? variantTotalStock > 0
        : true;

  const specifications: Record<string, string> = {};
  const specs: ProductSpecItem[] = [];
  const seenSpecKeys = new Set<string>();

  if (Array.isArray(data.specs)) {
    for (const raw of data.specs as Record<string, unknown>[]) {
      const k = typeof raw?.key === 'string' ? raw.key.trim() : '';
      const v = raw?.value != null ? String(raw.value).trim() : '';
      if (!k || !v) continue;
      const norm = k.toLowerCase();
      if (seenSpecKeys.has(norm)) continue;
      seenSpecKeys.add(norm);
      const valueBn =
        typeof raw?.valueBn === 'string' && raw.valueBn.trim()
          ? raw.valueBn.trim()
          : undefined;
      const isHighlight = Boolean(raw?.isHighlight);
      specs.push({
        key: k,
        value: v,
        ...(valueBn ? { valueBn } : {}),
        ...(isHighlight ? { isHighlight: true } : {}),
      });
      specifications[k] = v;
    }
  }

  if (data.specifications && typeof data.specifications === 'object') {
    for (const [k, v] of Object.entries(data.specifications as Record<string, unknown>)) {
      const cleanK = k.trim();
      const cleanV = v != null ? String(v).trim() : '';
      if (!cleanK || !cleanV) continue;
      specifications[cleanK] = cleanV;
      const norm = cleanK.toLowerCase();
      if (!seenSpecKeys.has(norm)) {
        seenSpecKeys.add(norm);
        specs.push({ key: cleanK, value: cleanV });
      }
    }
  }

  const searchKeywords = Array.isArray(data.searchKeywords)
    ? data.searchKeywords.filter(
        (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
      )
    : undefined;

  const rawCategoryId =
    typeof data.categoryId === 'string' ? data.categoryId.trim() : '';
  const rawCategoryName =
    typeof data.categoryName === 'string' ? data.categoryName.trim() : '';
  const canonicalCategoryId =
    resolveCanonicalCategoryId(rawCategoryId) ??
    resolveCanonicalCategoryId(rawCategoryName) ??
    'audio';
  const canonicalCategoryName =
    getCanonicalCategoryName(canonicalCategoryId) ??
    (rawCategoryName || 'Wireless Earbuds');

  return {
    id,
    sku: typeof data.sku === 'string' && data.sku.trim() ? data.sku.trim() : undefined,
    title,
    titleBn: typeof data.titleBn === 'string' && data.titleBn.trim() ? data.titleBn : undefined,
    description: String(data.description || ''),
    descriptionBn:
      typeof data.descriptionBn === 'string' && data.descriptionBn.trim()
        ? data.descriptionBn
        : undefined,
    brand: String(data.brand || 'Miles TECH'),
    categoryId: canonicalCategoryId,
    categoryName: canonicalCategoryName,
    basePrice,
    originalPrice,
    discountPercent,
    minPrice,
    maxPrice,
    mainPrice,
    profitAmount,
    profitPercent,
    sourceKey,
    imageUrl: primaryImage,
    images: enrichedImages,
    galleryUrls: enrichedGalleryUrls,
    variants,
    isImportedFromChina: false,
    isPreOrder: Boolean(data.isPreOrder),
    estimatedDeliveryDays: String(data.estimatedDeliveryDays || '2-3 Days'),
    warranty: String(data.warranty || '6 Months Official Warranty'),
    specifications,
    specs: specs.length > 0 ? specs : undefined,
    searchKeywords,
    ratingAvg: Number(data.ratingAvg ?? 4.8) || 4.8,
    ratingCount: Number(data.ratingCount ?? 0) || 0,
    salesCount: Number(data.salesCount ?? 0) || 0,
    inStock,
    isFeatured: Boolean(data.isFeatured),
    isFlashSale: Boolean(data.isFlashSale),
    isBestSeller: Boolean(data.isBestSeller),
    isNewArrival: Boolean(data.isNewArrival),
    isActive: data.isActive ?? true,
    createdAtMillis: toMillis(data.createdAtMillis ?? data.createdAt),
  };
}

export function mapFirestoreOrder(id: string, data: DocumentData): Order {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: OrderItem[] = rawItems.map((it: Record<string, unknown>) => ({
    productId: String(it.productId || ''),
    variantId: String(it.variantId || 'default'),
    title: String(it.title || 'Product'),
    variantName: String(it.variantName || 'Standard'),
    unitPrice: Number(it.unitPrice ?? 0) || 0,
    quantity: Number(it.quantity ?? 1) || 1,
    imageUrl: typeof it.imageUrl === 'string' ? it.imageUrl : undefined,
  }));

  const addrRaw = (data.shippingAddress ?? {}) as Record<string, unknown>;
  const shippingAddress: Address = {
    id: String(addrRaw.id || ''),
    fullName: String(addrRaw.fullName || ''),
    phoneNumber: String(addrRaw.phoneNumber || ''),
    division: String(addrRaw.division || 'Dhaka'),
    district: String(addrRaw.district || 'Dhaka'),
    upazilaThana: String(addrRaw.upazilaThana || ''),
    streetAddress: String(addrRaw.streetAddress || ''),
    landmark: typeof addrRaw.landmark === 'string' ? addrRaw.landmark : undefined,
    label:
      addrRaw.label === 'Office' || addrRaw.label === 'Other'
        ? addrRaw.label
        : 'Home',
    isDefault: Boolean(addrRaw.isDefault),
  };

  const subtotal = Number(data.subtotal ?? 0) || 0;
  const discountAmount = Number(data.discountAmount ?? 0) || 0;
  const deliveryFee = Number(data.deliveryFee ?? 70) || 0;
  const cashoutCharge = Number(data.cashoutCharge ?? 0) || 0;
  const cashoutRate = Number(data.cashoutRate ?? 0) || 0;
  const totalAmount =
    Number(data.totalPayable ?? data.totalAmount) ||
    Math.max(0, subtotal - discountAmount + deliveryFee + cashoutCharge);

  const rawPm = String(data.paymentMethod || 'CASH_ON_DELIVERY').toUpperCase();
  const paymentMethod: PaymentMethod =
    rawPm === 'BKASH'
      ? 'BKASH'
      : rawPm === 'NAGAD'
        ? 'NAGAD'
        : rawPm === 'CARD'
          ? 'CARD'
          : 'CASH_ON_DELIVERY';

  const rawPs = String(data.paymentStatus || 'PENDING').toUpperCase();
  const paymentStatus: PaymentStatus =
    rawPs === 'PAID' ? 'PAID' : rawPs === 'REFUNDED' ? 'REFUNDED' : 'PENDING';

  const rawTimeline = Array.isArray(data.timeline) ? data.timeline : [];
  const timeline: TimelineEntry[] = rawTimeline.map((t: Record<string, unknown>) => ({
    status: normalizeOrderStatus(t.status),
    note: String(t.note || ''),
    timestampMillis: toMillis(t.timestampMillis ?? t.timestamp),
  }));

  const cashoutProvider: 'bKash' | 'Nagad' | null =
    data.cashoutProvider === 'bKash' || paymentMethod === 'BKASH'
      ? 'bKash'
      : data.cashoutProvider === 'Nagad' || paymentMethod === 'NAGAD'
        ? 'Nagad'
        : null;

  const rawAppliedPromo = data.appliedPromo as Record<string, unknown> | undefined | null;
  const appliedPromo: AppliedPromo | null =
    rawAppliedPromo &&
    typeof rawAppliedPromo.code === 'string' &&
    rawAppliedPromo.code.trim().length > 0
      ? {
          code: rawAppliedPromo.code.trim().toUpperCase(),
          discountAmount: Math.max(0, Number(rawAppliedPromo.discountAmount ?? discountAmount) || 0),
          scopeType:
            rawAppliedPromo.scopeType === 'CATEGORIES' ||
            rawAppliedPromo.scopeType === 'PRODUCTS'
              ? rawAppliedPromo.scopeType
              : 'ALL',
        }
      : null;

  return {
    orderId: String(data.orderId || id),
    userId: String(data.userId || ''),
    userEmail: typeof data.userEmail === 'string' ? data.userEmail : null,
    items,
    subtotal,
    discountAmount,
    appliedPromo,
    deliveryFee,
    cashoutCharge,
    cashoutProvider,
    cashoutRate,
    totalAmount,
    paymentMethod,
    paymentStatus,
    shippingAddress,
    senderNumber: typeof data.senderNumber === 'string' ? data.senderNumber : null,
    transactionId: typeof data.transactionId === 'string' ? data.transactionId : null,
    status: normalizeOrderStatus(data.status),
    cancellationReason:
      typeof data.cancellationReason === 'string' ? data.cancellationReason : null,
    timeline,
    createdAtMillis: toMillis(data.createdAtMillis ?? data.createdAt),
  };
}

export function mapFirestorePromoCode(id: string, data: DocumentData): PromoCode | null {
  const code = String(data.code || id || '')
    .trim()
    .toUpperCase();
  if (!code) return null;

  const rawDiscountType = String(data.discountType || 'FIXED').toUpperCase();
  const discountType: PromoDiscountType =
    rawDiscountType === 'PERCENT' ? 'PERCENT' : 'FIXED';
  const discountValue = Number(data.discountValue ?? 0);
  if (!Number.isFinite(discountValue) || discountValue <= 0) return null;

  const maxDiscountCapRaw =
    data.maxDiscountCap != null ? Number(data.maxDiscountCap) : null;
  const maxDiscountCap =
    maxDiscountCapRaw != null &&
    Number.isFinite(maxDiscountCapRaw) &&
    maxDiscountCapRaw > 0
      ? Math.round(maxDiscountCapRaw)
      : null;

  const rawScope = String(data.scopeType || 'ALL').toUpperCase();
  const scopeType: PromoScopeType =
    rawScope === 'CATEGORIES'
      ? 'CATEGORIES'
      : rawScope === 'PRODUCTS'
        ? 'PRODUCTS'
        : 'ALL';

  const allowedCategories: string[] = Array.isArray(data.allowedCategories)
    ? data.allowedCategories
        .map((c: unknown) => {
          const raw = String(c ?? '').trim();
          if (!raw) return '';
          const canonId = resolveCanonicalCategoryId(raw);
          return (canonId && getCanonicalCategoryName(canonId)) || raw;
        })
        .filter(Boolean)
    : [];

  const allowedProductIds: string[] = Array.isArray(data.allowedProductIds)
    ? Array.from(
        new Set(
          data.allowedProductIds
            .map((pid: unknown) => String(pid ?? '').trim())
            .filter(Boolean)
        )
      )
    : [];

  const minSubtotal = Math.max(0, Math.round(Number(data.minSubtotal ?? 0) || 0));
  const maxSubtotalRaw =
    data.maxSubtotal != null ? Number(data.maxSubtotal) : null;
  const maxSubtotal =
    maxSubtotalRaw != null && Number.isFinite(maxSubtotalRaw) && maxSubtotalRaw > 0
      ? Math.round(maxSubtotalRaw)
      : null;

  const usageLimitTotalRaw =
    data.usageLimitTotal != null ? Number(data.usageLimitTotal) : null;
  const usageLimitTotal =
    usageLimitTotalRaw != null &&
    Number.isFinite(usageLimitTotalRaw) &&
    usageLimitTotalRaw > 0
      ? Math.round(usageLimitTotalRaw)
      : null;

  const perUserLimitRaw = Number(data.perUserLimit ?? 1);
  const perUserLimit =
    Number.isFinite(perUserLimitRaw) && perUserLimitRaw >= 1
      ? Math.round(perUserLimitRaw)
      : 1;

  const usedCount = Math.max(0, Math.round(Number(data.usedCount ?? 0) || 0));

  const userUsage: Record<string, number> = {};
  if (data.userUsage && typeof data.userUsage === 'object') {
    for (const [uid, cnt] of Object.entries(
      data.userUsage as Record<string, unknown>
    )) {
      const n = Number(cnt);
      if (uid.trim() && Number.isFinite(n) && n > 0) {
        userUsage[uid.trim()] = Math.round(n);
      }
    }
  }

  const now = Date.now();
  const startsAtMillis = toMillis(
    data.startsAt ?? data.startsAtMillis,
    now
  );
  const expiresAtMillis = toMillis(
    data.expiresAt ?? data.expiresAtMillis,
    now + 7 * 86_400_000
  );

  return {
    id: code,
    code,
    discountType,
    discountValue,
    maxDiscountCap,
    scopeType,
    allowedCategories: Array.from(new Set(allowedCategories)),
    allowedProductIds,
    minSubtotal,
    maxSubtotal,
    startsAtMillis,
    expiresAtMillis,
    durationDays:
      typeof data.durationDays === 'number' && data.durationDays > 0
        ? Math.round(data.durationDays)
        : undefined,
    usageLimitTotal,
    perUserLimit,
    usedCount,
    userUsage,
    isActive: data.isActive !== false,
    createdAtMillis: toMillis(data.createdAt ?? data.createdAtMillis, now),
    updatedAtMillis: toMillis(data.updatedAt ?? data.updatedAtMillis, now),
  };
}
