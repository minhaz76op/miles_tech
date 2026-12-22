export type AppLanguage = 'en' | 'bn';
export type ThemeMode = 'dark' | 'light' | 'system';

export type SortOption =
  | 'POPULARITY'
  | 'PRICE_LOW_TO_HIGH'
  | 'PRICE_HIGH_TO_LOW'
  | 'NEWEST'
  | 'RATING'
  | 'IN_STOCK_FIRST';

export type VariantType = 'Color' | 'Edition' | 'Storage' | 'Other';

export interface ProductVariant {
  variantId: string;
  name: string;
  variantType?: VariantType;
  colorHex?: string;
  edition?: string;
  specs?: string;
  price: number; // Final BDT price (computed from basePrice + offset or override)
  priceOffset?: number; // Optional delta from basePrice
  stockQuantity: number;
  sku: string;
  imageUrl?: string;
}

export interface ProductSpecItem {
  key: string;
  value: string;
  valueBn?: string;
  isHighlight?: boolean;
}

export interface Product {
  id: string;
  sku?: string;
  title: string;
  titleBn?: string;
  description: string;
  descriptionBn?: string;
  brand: string;
  categoryId: string;
  categoryName: string;
  basePrice: number; // BDT (Final Customer Selling Price — synced with maxPrice/mainPrice)
  originalPrice?: number;
  discountPercent: number;
  // Admin-only pricing & profit transparency fields (strictly hidden on customer storefront)
  minPrice?: number; // Base landed cost in BDT (৳)
  maxPrice?: number; // Highest / top selling price in BDT (৳)
  mainPrice?: number; // Primary selling price in BDT (৳)
  profitAmount?: number; // Exact profit in BDT (৳)
  profitPercent?: number; // Profit percentage (%)
  sourceKey?: string; // Normalized Taobao/1688/supplier identifier for strict anti-duplicate checks
  imageUrl: string;
  images: string[];
  galleryUrls?: string[];
  variants: ProductVariant[];
  isImportedFromChina: boolean;
  isPreOrder: boolean;
  estimatedDeliveryDays: string;
  warranty: string;
  specifications: Record<string, string>;
  specs?: ProductSpecItem[];
  searchKeywords?: string[];
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  inStock: boolean;
  isFeatured: boolean;
  isFlashSale: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  createdAtMillis: number;
}

export interface Category {
  id: string;
  nameEn: string;
  nameBn: string;
  iconUrl: string;
  displayOrder: number;
}

export interface BannerItem {
  id: string;
  title: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  imageUrl: string;
  categoryId?: string;
  deepLink?: string;
  displayOrder: number;
}

export interface FlashSale {
  id: string;
  title: string;
  titleBn: string;
  endTimestamp: number;
  discountDescription: string;
}

export interface Review {
  reviewId: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number; // 1..5
  comment: string;
  isVerifiedPurchase: boolean;
  createdAtMillis: number;
}

export type AvailabilityFilterKey =
  | 'IN_STOCK'
  | 'PRE_ORDER'
  | 'FLASH_SALE'
  | 'BEST_SELLER'
  | 'NEW_ARRIVAL';

export interface FilterCriteria {
  query: string;
  categoryId: string | null;
  brand: string | null;
  brands?: string[];
  minPrice: number | null;
  maxPrice: number | null;
  inStockOnly: boolean;
  availability?: AvailabilityFilterKey[];
  specFacets?: Record<string, string[]>;
  sortOption: SortOption;
}

export interface CartItem {
  id: string; // `${productId}_${variantId}`
  productId: string;
  variantId: string;
  title: string;
  titleBn?: string;
  variantName: string;
  price: number;
  quantity: number;
  imageUrl: string;
  stockAvailable: number;
}

export type PromoDiscountType = 'PERCENT' | 'FIXED';
export type PromoScopeType = 'ALL' | 'CATEGORIES' | 'PRODUCTS';

export interface PromoCode {
  id: string; // Uppercase promo code doc ID
  code: string; // Uppercase unique code
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscountCap?: number | null;
  scopeType: PromoScopeType;
  allowedCategories: string[]; // Canonical category names from the strict 4 categories
  allowedProductIds: string[];
  minSubtotal: number;
  maxSubtotal?: number | null;
  startsAtMillis: number;
  expiresAtMillis: number;
  durationDays?: number;
  usageLimitTotal?: number | null;
  perUserLimit: number;
  usedCount: number;
  userUsage?: Record<string, number>;
  isActive: boolean;
  createdAtMillis: number;
  updatedAtMillis?: number;
}

export interface AppliedPromo {
  code: string;
  discountAmount: number;
  scopeType: PromoScopeType;
}

export interface CartSummary {
  items: CartItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  couponCode: string | null;
  appliedPromo?: AppliedPromo | null;
  totalItemCount: number;
  total: number;
}

export interface Address {
  id: string;
  fullName: string;
  phoneNumber: string;
  division: string;
  district: string;
  upazilaThana: string;
  streetAddress: string;
  landmark?: string;
  label: 'Home' | 'Office' | 'Other';
  isDefault: boolean;
  userAdded?: boolean;
}

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'CASH_ON_DELIVERY' | 'BKASH' | 'NAGAD' | 'CARD';
export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED';
export type PaymentProvider = 'BKASH' | 'NAGAD';
export type PaymentAccountType = 'PERSONAL' | 'AGENT';

export interface UserPaymentMethod {
  id: string;
  provider: PaymentProvider;
  accountNumber: string; // 11-digit BD number
  accountType: PaymentAccountType;
  isDefault: boolean;
  createdAtMillis: number;
  userAdded?: boolean;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  title: string;
  variantName: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
}

export interface TimelineEntry {
  status: OrderStatus;
  note: string;
  timestampMillis: number;
}

export interface Order {
  orderId: string; // MT-YYYYMMDD-XXXX
  userId: string;
  userEmail?: string | null;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  appliedPromo?: AppliedPromo | null;
  deliveryFee: number;
  cashoutCharge: number;
  cashoutProvider?: 'bKash' | 'Nagad' | null;
  cashoutRate: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddress: Address;
  senderNumber?: string | null;
  transactionId?: string | null;
  status: OrderStatus;
  cancellationReason?: string | null;
  timeline: TimelineEntry[];
  createdAtMillis: number;
}

export type UserRole = 'CUSTOMER' | 'ADMIN';

export interface User {
  userId: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  profileImageUrl?: string | null;
  role: UserRole;
  defaultAddressId?: string | null;
  gender?: string | null;
  age?: number | null;
  interests: string[];
}

export interface AdminStats {
  totalOrders: number;
  pendingOrders: number;
  totalRevenueBDT: number;
  lowStockCount: number;
}

export interface StoreConfig {
  freeDeliveryThreshold: number;
  deliveryFeeInsideDhaka: number;
  deliveryFeeOutsideDhaka: number;
  bkashCashoutRate: number;
  nagadCashoutRate: number;
  bkashReceiverNumber: string;
  nagadReceiverNumber: string;
  supportWhatsAppNumber: string;
}
