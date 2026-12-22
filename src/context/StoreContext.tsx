import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile as fbUpdateProfile,
} from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  firebaseProjectId,
  isAdminUser,
  isFirebaseConfigured,
  missingFirebaseEnvKeys,
} from '../firebase/config';
import {
  mapFirestoreOrder,
  mapFirestoreProduct,
  mapFirestorePromoCode,
} from '../firebase/mappers';
import {
  createDefaultFlashSale,
  STORE_CATEGORIES,
} from '../data/storefrontConfig';
import type {
  Address,
  AdminStats,
  AppLanguage,
  AppliedPromo,
  BannerItem,
  CartItem,
  CartSummary,
  Category,
  FlashSale,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductSpecItem,
  ProductVariant,
  PromoCode,
  Review,
  StoreConfig,
  ThemeMode,
  User,
  UserPaymentMethod,
} from '../types/models';
import {
  calculateDeliveryFee,
  DEFAULT_STORE_CONFIG,
  getProductTotalStock,
} from '../utils/checkoutMath';
import {
  evaluatePromoCode,
  normalizePromoCode,
  validatePromoDraft,
  type PromoDraftInput,
} from '../utils/promoCodeUtils';
import { calculateDiscountPercent } from '../utils/productEditorUtils';
import {
  computeAdminPricingSummary,
  findDuplicateProduct,
  getCustomerDisplayPrice,
} from '../utils/taobaoImporterUtils';
import { formatOrderIdDate } from '../utils/priceFormatter';
import {
  DEFAULT_ACCESSORY_SUGGESTIONS,
  isLegacyDummyAddress,
  isLegacyDummyPaymentMethod,
  sanitizeAddresses,
  sanitizePaymentMethods,
  sanitizeRecentSearches,
  sanitizeWishlistIds,
} from '../utils/userStateSanitizers';
import {
  normalizeAddressForFirestore,
  sanitizeFirestoreData,
} from '../utils/firestoreSanitizer';
import { MAX_COMPARE_ITEMS } from '../utils/compareEngine';

const STORAGE_KEYS = {
  theme: 'mt_theme_mode',
  lang: 'mt_language',
  cart: 'mt_cart_items',
  coupon: 'mt_coupon_code',
  wishlist: 'mt_wishlist_ids',
  compare: 'mt_compare_ids',
  addresses: 'mt_saved_addresses',
  paymentMethods: 'mt_payment_methods',
  recentSearches: 'mt_recent_searches',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted WebViews
  }
}

export interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface PlaceOrderInput {
  shippingAddress: Address;
  paymentMethod: PaymentMethod;
  senderNumber?: string | null;
  transactionId?: string | null;
  cashoutCharge: number;
  cashoutProvider: 'bKash' | 'Nagad' | null;
  cashoutRate: number;
  deliveryFee: number;
}

export interface AdminProductPayload {
  sku: string;
  title: string;
  titleBn?: string;
  description: string;
  descriptionBn?: string;
  brand: string;
  categoryId: string;
  categoryName: string;
  basePrice: number;
  originalPrice?: number;
  discountPercent: number;
  minPrice?: number;
  maxPrice?: number;
  mainPrice?: number;
  profitAmount?: number;
  profitPercent?: number;
  sourceKey?: string;
  imageUrl: string;
  images: string[];
  galleryUrls: string[];
  variants: ProductVariant[];
  specifications: Record<string, string>;
  specs?: ProductSpecItem[];
  searchKeywords: string[];
  warranty: string;
  estimatedDeliveryDays: string;
  isImportedFromChina: boolean;
  inStock: boolean;
  isFlashSale: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isActive: boolean;
}

/**
 * Firestore rejects `undefined` anywhere inside documents or array objects.
 * Strips undefined keys cleanly while preserving Android + Web schema parity.
 */
function sanitizeVariantForFirestore(variant: ProductVariant): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    variantId: variant.variantId,
    name: variant.name,
    price: Math.max(0, Math.round(variant.price)),
    stockQuantity: Math.max(0, Math.round(variant.stockQuantity)),
    sku: variant.sku,
  };
  if (variant.variantType) clean.variantType = variant.variantType;
  if (variant.colorHex) clean.colorHex = variant.colorHex;
  if (variant.edition) clean.edition = variant.edition;
  if (variant.specs) clean.specs = variant.specs;
  if (typeof variant.priceOffset === 'number' && Number.isFinite(variant.priceOffset)) {
    clean.priceOffset = Math.round(variant.priceOffset);
  }
  if (variant.imageUrl) clean.imageUrl = variant.imageUrl;
  return clean;
}

function sanitizeSpecForFirestore(item: ProductSpecItem): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    key: item.key.trim(),
    value: item.value.trim(),
  };
  if (item.valueBn && item.valueBn.trim()) {
    clean.valueBn = item.valueBn.trim();
  }
  if (item.isHighlight) {
    clean.isHighlight = true;
  }
  return clean;
}

function formatFirestoreWriteError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMessage =
    err instanceof Error
      ? err.message.replace(/^Firebase:\s*/i, '')
      : fallback;

  if (code === 'permission-denied' || /permission/i.test(rawMessage)) {
    return `Firestore permission denied (${firebaseProjectId || 'miles-tech-123'}). Confirm you are signed in as ${ADMIN_EMAIL} and firestore.rules is deployed.`;
  }
  if (code === 'unauthenticated') {
    return `Session expired. Please sign out and sign in again as ${ADMIN_EMAIL}.`;
  }
  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return `Unable to reach Cloud Firestore (${firebaseProjectId || 'miles-tech-123'}). Check your internet connection and try again.`;
  }
  return code ? `[${code}] ${rawMessage}` : rawMessage;
}

function withWriteTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(
        Object.assign(
          new Error(
            'Firestore write timed out after 15s. Check network connectivity or Firestore database status.'
          ),
          { code: 'deadline-exceeded' }
        )
      );
    }, ms);
    promise
      .then((val) => {
        window.clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

      // Deep-sanitize before Firestore writes so nested `undefined` values never throw

interface StoreContextValue {
  // Preferences
  language: AppLanguage;
  isBangla: boolean;
  setLanguage: (lang: AppLanguage) => void;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;

  // Backend & Config
  isFirebaseLive: boolean;
  isAdmin: boolean;
  storeConfig: StoreConfig;
  updateStoreConfig: (patch: Partial<StoreConfig>) => Promise<void>;

  // Live Firestore Catalog
  banners: BannerItem[];
  categories: Category[];
  products: Product[];
  isProductsLoading: boolean;
  productsError: string | null;
  flashSale: FlashSale;
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  getProductById: (id: string) => Product | undefined;
  subscribeToProductReviews: (
    productId: string,
    onUpdate: (reviews: Review[]) => void
  ) => () => void;
  addReview: (productId: string, rating: number, comment: string) => Promise<boolean>;

  // Firebase Auth & Profile
  user: User | null;
  isAuthReady: boolean;
  signInWithEmail: (
    email: string,
    pass: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    name: string,
    email: string,
    pass: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  updateUserProfile: (patch: {
    fullName: string;
    phoneNumber?: string | null;
    gender?: string | null;
    age?: number | null;
    interests: string[];
  }) => Promise<void>;
  updateAvatar: (dataUrl: string | null) => Promise<void>;

  // Cart
  cartSummary: CartSummary;
  cartItemCount: number;
  addToCart: (product: Product, variant?: ProductVariant, quantity?: number) => void;
  updateCartQuantity: (cartItemId: string, quantity: number) => void;
  removeCartItem: (cartItemId: string) => void;
  clearCart: () => void;
  applyCoupon: (
    code: string
  ) => Promise<{ ok: boolean; discount?: number; code?: string; error?: string }>;
  removeCoupon: () => void;
  appliedPromo: AppliedPromo | null;
  promoCodes: PromoCode[];
  isPromoCodesLoading: boolean;

  // Wishlist (single source of truth derived from live products)
  wishlistedIds: Set<string>;
  wishlistedProducts: Product[];
  wishlistCount: number;
  toggleWishlist: (product: Product) => boolean;

  // Advanced Component Compare Queue (up to 4 live Firestore products)
  compareIds: Set<string>;
  compareProducts: Product[];
  compareCount: number;
  toggleCompare: (product: Product) => boolean;
  removeFromCompare: (productId: string) => void;
  clearCompare: () => void;
  setCompareProductIds: (ids: string[]) => void;

  // Addresses & Payment Methods
  savedAddresses: Address[];
  saveAddress: (address: Omit<Address, 'id'> & { id?: string }) => Address;
  setDefaultAddress: (addressId: string) => void;
  deleteAddress: (addressId: string) => void;
  savedPaymentMethods: UserPaymentMethod[];
  savePaymentMethod: (
    method: Omit<UserPaymentMethod, 'id' | 'createdAtMillis'> & { id?: string }
  ) => UserPaymentMethod;
  setDefaultPaymentMethod: (id: string) => void;
  deletePaymentMethod: (id: string) => void;

  // Live Firestore Orders
  orders: Order[];
  userOrders: Order[];
  isOrdersLoading: boolean;
  getOrderById: (orderId: string) => Order | undefined;
  placeOrder: (
    input: PlaceOrderInput
  ) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  reorder: (orderId: string) => number;

  // Protected Admin Operations (restricted to milestechofficial@gmail.com)
  adminStats: AdminStats;
  adminCreateProduct: (
    payload: AdminProductPayload
  ) => Promise<{ ok: boolean; id?: string; error?: string }>;
  adminUpdateProduct: (
    productId: string,
    payload: Partial<AdminProductPayload>
  ) => Promise<{ ok: boolean; error?: string }>;
  adminDeleteProduct: (
    productId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminToggleProductFlag: (
    productId: string,
    flag: 'inStock' | 'isFlashSale' | 'isBestSeller' | 'isNewArrival',
    value: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  adminUpdateOrderStatus: (
    orderId: string,
    newStatus: OrderStatus,
    note?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminDeleteOrder: (
    orderId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminClearCancelledOrders: () => Promise<{
    ok: boolean;
    deletedCount?: number;
    error?: string;
  }>;
  adminUpdateFlashSale: (
    title: string,
    titleBn: string,
    durationHours: number,
    discountDescription: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminCreatePromoCode: (
    draft: PromoDraftInput
  ) => Promise<{ ok: boolean; error?: string }>;
  adminUpdatePromoCode: (
    code: string,
    draft: PromoDraftInput
  ) => Promise<{ ok: boolean; error?: string }>;
  adminTogglePromoCode: (
    code: string,
    isActive: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  adminDeletePromoCode: (
    code: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Toast
  toasts: ToastItem[];
  showToast: (message: string, actionLabel?: string, onAction?: () => void) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Preferences
  const [language, setLanguageState] = useState<AppLanguage>(() =>
    readStorage<AppLanguage>(STORAGE_KEYS.lang, 'en')
  );
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() =>
    readStorage<ThemeMode>(STORAGE_KEYS.theme, 'dark')
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  // Storefront & Live Firestore State (ZERO hardcoded demo products or orders)
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [firestoreCategories, setFirestoreCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isProductsLoading, setIsProductsLoading] = useState<boolean>(
    isFirebaseConfigured
  );
  const [productsError, setProductsError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Firebase environment variables (VITE_FIREBASE_*) are not configured.'
  );
  const [flashSale, setFlashSale] = useState<FlashSale>(createDefaultFlashSale);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    sanitizeRecentSearches(
      readStorage<string[]>(
        STORAGE_KEYS.recentSearches,
        DEFAULT_ACCESSORY_SUGGESTIONS
      )
    )
  );

  // Auth
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(!isFirebaseConfigured);
  const isAdmin = useMemo(() => isAdminUser(user), [user]);

  // Cart & Wishlist
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [couponCode, setCouponCode] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.coupon, null)
  );
  const [activePromoDoc, setActivePromoDoc] = useState<PromoCode | null>(null);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [isPromoCodesLoading, setIsPromoCodesLoading] = useState(false);
  const [wishlistArr, setWishlistArr] = useState<string[]>(() =>
    sanitizeWishlistIds(readStorage<string[]>(STORAGE_KEYS.wishlist, []))
  );
  const [compareArr, setCompareArr] = useState<string[]>(() => {
    const raw = readStorage<unknown>(STORAGE_KEYS.compare, []);
    if (!Array.isArray(raw)) return [];
    return Array.from(
      new Set(
        raw
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim())
      )
    ).slice(0, MAX_COMPARE_ITEMS);
  });

  // Addresses, Payment Methods, Live Orders (strictly empty until signed-in user's real data loads)
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [savedPaymentMethods, setSavedPaymentMethods] = useState<
    UserPaymentMethod[]
  >([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isOrdersLoading, setIsOrdersLoading] = useState(false);

  // One-time cleanup of any legacy seeded dummy user data stored in localStorage
  useEffect(() => {
    try {
      const legacyPm = readStorage<unknown>(STORAGE_KEYS.paymentMethods, []);
      if (Array.isArray(legacyPm) && legacyPm.length > 0) {
        const cleanedPm = sanitizePaymentMethods(legacyPm);
        if (cleanedPm.length === 0) {
          localStorage.removeItem(STORAGE_KEYS.paymentMethods);
        } else if (cleanedPm.length !== legacyPm.length) {
          writeStorage(STORAGE_KEYS.paymentMethods, cleanedPm);
        }
      }

      const legacyAddr = readStorage<unknown>(STORAGE_KEYS.addresses, []);
      if (Array.isArray(legacyAddr) && legacyAddr.length > 0) {
        const cleanedAddr = sanitizeAddresses(legacyAddr);
        if (cleanedAddr.length === 0) {
          localStorage.removeItem(STORAGE_KEYS.addresses);
        } else if (cleanedAddr.length !== legacyAddr.length) {
          writeStorage(STORAGE_KEYS.addresses, cleanedAddr);
        }
      }
    } catch {
      // Ignore restricted WebView storage errors
    }
  }, []);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, actionLabel, onAction }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme application
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark =
    themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#08080A' : '#F9F9FB');
    }
  }, [isDark]);

  // Local persistence for preferences & guest wishlist (payment methods & addresses stay user-scoped in Firestore)
  useEffect(() => writeStorage(STORAGE_KEYS.lang, language), [language]);
  useEffect(() => writeStorage(STORAGE_KEYS.theme, themeMode), [themeMode]);
  useEffect(() => writeStorage(STORAGE_KEYS.cart, cartItems), [cartItems]);
  useEffect(() => writeStorage(STORAGE_KEYS.coupon, couponCode), [couponCode]);
  useEffect(() => writeStorage(STORAGE_KEYS.compare, compareArr), [compareArr]);
  useEffect(() => {
    if (!user) {
      writeStorage(STORAGE_KEYS.wishlist, wishlistArr);
    }
  }, [wishlistArr, user]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.recentSearches, recentSearches),
    [recentSearches]
  );

  // 1. Real-time Firebase Auth State Listener
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setIsAuthReady(true);
      return;
    }

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setOrders([]);
        setSavedAddresses([]);
        setSavedPaymentMethods([]);
        setWishlistArr([]);
        try {
          localStorage.removeItem(STORAGE_KEYS.wishlist);
          localStorage.removeItem(STORAGE_KEYS.paymentMethods);
          localStorage.removeItem(STORAGE_KEYS.addresses);
        } catch {
          // Ignore storage errors
        }
        setIsAuthReady(true);
        return;
      }

      const adminMatch = isAdminUser(fbUser);
      // Clear previous user's state cleanly before hydrating the newly signed-in user
      setSavedAddresses([]);
      setSavedPaymentMethods([]);
      setWishlistArr([]);

      try {
        const snap = await getDoc(doc(db!, 'users', fbUser.uid));
        const data = snap.exists() ? snap.data() : {};
        setWishlistArr(sanitizeWishlistIds(data.wishlistIds));
        setUser({
          userId: fbUser.uid,
          fullName:
            data.fullName ||
            fbUser.displayName ||
            (adminMatch ? 'Miles TECH Admin' : 'Miles Customer'),
          email: fbUser.email || '',
          phoneNumber: data.phoneNumber || fbUser.phoneNumber || null,
          profileImageUrl: data.profileImageUrl || fbUser.photoURL || null,
          role: adminMatch ? 'ADMIN' : 'CUSTOMER',
          defaultAddressId: data.defaultAddressId || null,
          gender: data.gender || null,
          age: typeof data.age === 'number' ? data.age : null,
          interests: Array.isArray(data.interests) ? data.interests : [],
        });
      } catch {
        setWishlistArr([]);
        setUser({
          userId: fbUser.uid,
          fullName:
            fbUser.displayName ||
            (adminMatch ? 'Miles TECH Admin' : 'Miles Customer'),
          email: fbUser.email || '',
          phoneNumber: fbUser.phoneNumber || null,
          profileImageUrl: fbUser.photoURL || null,
          role: adminMatch ? 'ADMIN' : 'CUSTOMER',
          interests: [],
        });
      }
      setIsAuthReady(true);
    });

    return () => unsubAuth();
  }, []);

  // 2. Real-time Firestore `products` onSnapshot listener (drives Home, Flash Sales, Best Sellers, New Arrivals, Search, Daraz Sort)
  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setIsProductsLoading(false);
      return;
    }

    setIsProductsLoading(true);
    const productsRef = collection(db, 'products');
    const unsubProducts = onSnapshot(
      productsRef,
      (snapshot) => {
        const liveProducts = snapshot.docs
          .map((d) => mapFirestoreProduct(d.id, d.data()))
          .filter((p): p is Product => p !== null)
          .sort((a, b) => b.createdAtMillis - a.createdAtMillis);

        setProducts(liveProducts);
        setProductsError(null);
        setIsProductsLoading(false);
      },
      (err) => {
        setProductsError(err.message || 'Unable to load products from Firestore.');
        setIsProductsLoading(false);
      }
    );

    // Live Flash Sale timer config
    const unsubFlash = onSnapshot(
      doc(db, 'flash_sales', 'current'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setFlashSale({
          id: 'flash_sale_current',
          title: String(d.title || 'Flash Sale Deals'),
          titleBn: String(d.titleBn || 'ফ্ল্যাশ সেল অফার'),
          endTimestamp:
            typeof d.endTimestamp === 'number' && d.endTimestamp > Date.now()
              ? d.endTimestamp
              : Date.now() + 86_400_000,
          discountDescription: String(d.discountDescription || 'Up to 50% OFF'),
        });
      },
      () => {}
    );

    // Live Payment & Cashout Config (appConfig/payment)
    const unsubPayment = onSnapshot(
      doc(db, 'appConfig', 'payment'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setStoreConfig((prev) => ({
          ...prev,
          bkashCashoutRate:
            typeof d.bkashCashoutRate === 'number'
              ? d.bkashCashoutRate
              : prev.bkashCashoutRate,
          nagadCashoutRate:
            typeof d.nagadCashoutRate === 'number'
              ? d.nagadCashoutRate
              : prev.nagadCashoutRate,
          bkashReceiverNumber:
            typeof d.bkashReceiverNumber === 'string' && d.bkashReceiverNumber
              ? d.bkashReceiverNumber
              : prev.bkashReceiverNumber,
          nagadReceiverNumber:
            typeof d.nagadReceiverNumber === 'string' && d.nagadReceiverNumber
              ? d.nagadReceiverNumber
              : prev.nagadReceiverNumber,
        }));
      },
      () => {}
    );

    // Live Firestore Banners (optional collection — falls back cleanly to live product hero)
    const unsubBanners = onSnapshot(
      collection(db, 'banners'),
      (snap) => {
        if (snap.empty) {
          setBanners([]);
          return;
        }
        const liveBanners: BannerItem[] = snap.docs
          .map((d, idx) => {
            const v = d.data();
            return {
              id: d.id,
              title: String(v.title || ''),
              titleBn: typeof v.titleBn === 'string' ? v.titleBn : undefined,
              subtitle: typeof v.subtitle === 'string' ? v.subtitle : undefined,
              subtitleBn:
                typeof v.subtitleBn === 'string' ? v.subtitleBn : undefined,
              imageUrl: String(v.imageUrl || ''),
              categoryId:
                typeof v.categoryId === 'string' ? v.categoryId : undefined,
              deepLink: typeof v.deepLink === 'string' ? v.deepLink : undefined,
              displayOrder: Number(v.displayOrder ?? idx + 1) || idx + 1,
            };
          })
          .filter((b) => b.title.trim().length > 0)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setBanners(liveBanners);
      },
      () => {
        setBanners([]);
      }
    );

    // Live Firestore Categories (optional collection — merged with live product categories)
    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        if (snap.empty) {
          setFirestoreCategories([]);
          return;
        }
        const liveCats: Category[] = snap.docs
          .map((d, idx) => {
            const v = d.data();
            return {
              id: d.id,
              nameEn: String(v.nameEn || v.name || d.id),
              nameBn: String(v.nameBn || v.nameEn || v.name || d.id),
              iconUrl: String(v.iconUrl || '/assets/ic_mt_monogram.png'),
              displayOrder: Number(v.displayOrder ?? idx + 1) || idx + 1,
            };
          })
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setFirestoreCategories(liveCats);
      },
      () => {
        setFirestoreCategories([]);
      }
    );

    return () => {
      unsubProducts();
      unsubFlash();
      unsubPayment();
      unsubBanners();
      unsubCategories();
    };
  }, []);

  // Strict 4-category compact gadget focus (Wireless Earbuds, Smart Glasses, Smartwatches, Power Banks)
  // Enforces zero smartphone/laptop or unrelated categories across Home, Search, and Admin forms,
  // while `isCategoryEquivalent` still maps legacy Firestore IDs seamlessly.
  const categories = useMemo<Category[]>(() => {
    const byId = new Map<string, Category>();
    STORE_CATEGORIES.forEach((c) => byId.set(c.id, c));
    firestoreCategories.forEach((fc) => {
      if (byId.has(fc.id)) {
        const base = byId.get(fc.id)!;
        byId.set(fc.id, {
          ...base,
          nameEn: fc.nameEn || base.nameEn,
          nameBn: fc.nameBn || base.nameBn,
          iconUrl: fc.iconUrl || base.iconUrl,
        });
      }
    });
    return Array.from(byId.values()).sort(
      (a, b) => a.displayOrder - b.displayOrder
    );
  }, [firestoreCategories]);

  // 3. Real-time Firestore `orders` listener (All orders for milestechofficial@gmail.com, own orders for customers)
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      setOrders([]);
      setIsOrdersLoading(false);
      return;
    }

    setIsOrdersLoading(true);
    const ordersQuery = isAdmin
      ? collection(db, 'orders')
      : query(collection(db, 'orders'), where('userId', '==', user.userId));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const mapped = snap.docs
          .map((d) => mapFirestoreOrder(d.id, d.data()))
          .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
        setOrders(mapped);
        setIsOrdersLoading(false);
      },
      () => {
        setIsOrdersLoading(false);
      }
    );

    return () => unsubOrders();
  }, [user, isAdmin]);

  // 3b. Real-time Firestore `promoCodes` listener (Admin management console only)
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !isAdmin) {
      setPromoCodes([]);
      setIsPromoCodesLoading(false);
      return;
    }

    setIsPromoCodesLoading(true);
    const unsubPromos = onSnapshot(
      collection(db, 'promoCodes'),
      (snap) => {
        const list = snap.docs
          .map((d) => mapFirestorePromoCode(d.id, d.data()))
          .filter((p): p is PromoCode => p !== null)
          .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
        setPromoCodes(list);
        setIsPromoCodesLoading(false);
      },
      () => {
        setIsPromoCodesLoading(false);
      }
    );

    return () => unsubPromos();
  }, [isAdmin]);

  // 3c. Re-hydrate persisted couponCode from Firestore on page reload
  useEffect(() => {
    if (!couponCode || !isFirebaseConfigured || !db) {
      if (!couponCode) setActivePromoDoc(null);
      return;
    }
    if (activePromoDoc && activePromoDoc.code === couponCode) return;
    let cancelled = false;
    getDoc(doc(db, 'promoCodes', normalizePromoCode(couponCode)))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setCouponCode(null);
          setActivePromoDoc(null);
          return;
        }
        const mapped = mapFirestorePromoCode(snap.id, snap.data());
        if (!mapped) {
          setCouponCode(null);
          setActivePromoDoc(null);
          return;
        }
        setActivePromoDoc(mapped);
      })
      .catch(() => {
        // Keep silent if offline
      });
    return () => {
      cancelled = true;
    };
  }, [couponCode, activePromoDoc]);

  // 4. Real-time user addresses, payment methods & wishlist from Firestore when signed in
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      setSavedAddresses([]);
      setSavedPaymentMethods([]);
      return;
    }

    const unsubAddr = onSnapshot(
      collection(db, 'users', user.userId, 'addresses'),
      (snap) => {
        if (snap.empty) {
          setSavedAddresses([]);
          return;
        }
        const rawList: Address[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            fullName: String(v.fullName || ''),
            phoneNumber: String(v.phoneNumber || ''),
            division: String(v.division || 'Dhaka'),
            district: String(v.district || 'Dhaka'),
            upazilaThana: String(v.upazilaThana || ''),
            streetAddress: String(v.streetAddress || ''),
            ...(typeof v.landmark === 'string' && v.landmark.trim()
              ? { landmark: v.landmark.trim() }
              : {}),
            label:
              v.label === 'Office' || v.label === 'Other' ? v.label : 'Home',
            isDefault: Boolean(v.isDefault),
            ...(v.userAdded === true ? { userAdded: true } : {}),
          };
        });

        // Automatically purge any legacy dummy seeded addresses ("Rahim Ahmed" / "01712345678")
        rawList.forEach((item) => {
          if (isLegacyDummyAddress(item)) {
            deleteDoc(
              doc(db!, 'users', user.userId, 'addresses', item.id)
            ).catch(() => {});
          }
        });

        setSavedAddresses(sanitizeAddresses(rawList));
      },
      () => {
        setSavedAddresses([]);
      }
    );

    const unsubPm = onSnapshot(
      collection(db, 'users', user.userId, 'paymentMethods'),
      (snap) => {
        if (snap.empty) {
          setSavedPaymentMethods([]);
          return;
        }
        const rawList: UserPaymentMethod[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            provider: v.provider === 'NAGAD' ? 'NAGAD' : 'BKASH',
            accountNumber: String(v.accountNumber || ''),
            accountType: v.accountType === 'AGENT' ? 'AGENT' : 'PERSONAL',
            isDefault: Boolean(v.isDefault),
            createdAtMillis: Number(v.createdAtMillis ?? Date.now()),
            ...(v.userAdded === true ? { userAdded: true } : {}),
          };
        });

        // Automatically remove any legacy dummy seeded entries (01712-345678 / 01812-345678)
        rawList.forEach((item) => {
          if (isLegacyDummyPaymentMethod(item)) {
            deleteDoc(
              doc(db!, 'users', user.userId, 'paymentMethods', item.id)
            ).catch(() => {});
          }
        });

        setSavedPaymentMethods(sanitizePaymentMethods(rawList));
      },
      () => {
        setSavedPaymentMethods([]);
      }
    );

    const unsubUserDoc = onSnapshot(
      doc(db, 'users', user.userId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (Array.isArray(data.wishlistIds)) {
          setWishlistArr(sanitizeWishlistIds(data.wishlistIds));
        }
      },
      () => {}
    );

    return () => {
      unsubAddr();
      unsubPm();
      unsubUserDoc();
    };
  }, [user]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) =>
      [clean, ...prev.filter((i) => i.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        8
      )
    );
  }, []);

  // Strict Admin Assertion Helper
  const assertAdminWrite = useCallback((): string | null => {
    if (!isFirebaseConfigured || !auth || !db) {
      const missing =
        missingFirebaseEnvKeys.length > 0
          ? ` Missing: ${missingFirebaseEnvKeys.join(', ')}.`
          : '';
      return `Firebase is not configured in this deployment.${missing}`;
    }
    if (!isAdminUser(auth.currentUser)) {
      return `Unauthorized: Sign in as ${ADMIN_EMAIL} to publish or modify Firestore products.`;
    }
    return null;
  }, []);

  // Auth Methods (Firebase Auth Only)
  const signInWithEmail = useCallback(async (email: string, pass: string) => {
    if (!isFirebaseConfigured || !auth) {
      return {
        ok: false,
        error: 'Firebase Auth is not configured. Check VITE_FIREBASE_* env vars.',
      };
    }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), pass);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid email or password';
      return { ok: false, error: msg.replace(/^Firebase:\s*/i, '') };
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, pass: string) => {
      if (!isFirebaseConfigured || !auth || !db) {
        return {
          ok: false,
          error: 'Firebase Auth is not configured. Check VITE_FIREBASE_* env vars.',
        };
      }
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (cleanName.length < 2) {
        return { ok: false, error: 'Please enter your full name.' };
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
        await fbUpdateProfile(cred.user, { displayName: cleanName });
        await setDoc(
          doc(db, 'users', cred.user.uid),
          {
            userId: cred.user.uid,
            fullName: cleanName,
            email: cleanEmail,
            role: 'customer',
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        return { ok: false, error: msg.replace(/^Firebase:\s*/i, '') };
      }
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth || !db) {
      return {
        ok: false,
        error: 'Firebase Auth is not configured. Check VITE_FIREBASE_* env vars.',
      };
    }
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          userId: cred.user.uid,
          fullName: cred.user.displayName || 'Miles Customer',
          email: cred.user.email || '',
          profileImageUrl: cred.user.photoURL || null,
          role: 'customer',
        },
        { merge: true }
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed';
      return { ok: false, error: msg.replace(/^Firebase:\s*/i, '') };
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!isFirebaseConfigured || !auth) {
      return { ok: false, error: 'Firebase Auth is not configured.' };
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send reset email';
      return { ok: false, error: msg.replace(/^Firebase:\s*/i, '') };
    }
  }, []);

  const signOut = useCallback(async () => {
    if (isFirebaseConfigured && auth) {
      await fbSignOut(auth);
    }
    setUser(null);
    setOrders([]);
    setSavedAddresses([]);
    setSavedPaymentMethods([]);
    setWishlistArr([]);
    setCouponCode(null);
    setActivePromoDoc(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.wishlist);
      localStorage.removeItem(STORAGE_KEYS.paymentMethods);
      localStorage.removeItem(STORAGE_KEYS.addresses);
    } catch {
      // Ignore storage errors
    }
    showToast(language === 'bn' ? 'সাইন আউট সম্পন্ন হয়েছে' : 'Signed out successfully');
  }, [language, showToast]);

  const updateUserProfile = useCallback(
    async (patch: {
      fullName: string;
      phoneNumber?: string | null;
      gender?: string | null;
      age?: number | null;
      interests: string[];
    }) => {
      if (!user) return;
      setUser((prev) => (prev ? { ...prev, ...patch } : prev));
      if (isFirebaseConfigured && db) {
        try {
          await setDoc(
            doc(db, 'users', user.userId),
            sanitizeFirestoreData(patch),
            { merge: true }
          );
        } catch {
          // Non-fatal
        }
      }
      showToast(
        language === 'bn' ? 'প্রোফাইল আপডেট হয়েছে!' : 'Profile updated successfully!'
      );
    },
    [language, showToast, user]
  );

  const updateAvatar = useCallback(
    async (dataUrl: string | null) => {
      if (!user) return;
      setUser((prev) => (prev ? { ...prev, profileImageUrl: dataUrl } : prev));
      if (isFirebaseConfigured && db) {
        try {
          await setDoc(
            doc(db, 'users', user.userId),
            { profileImageUrl: dataUrl },
            { merge: true }
          );
        } catch {
          // Non-fatal
        }
      }
      showToast(
        dataUrl
          ? language === 'bn'
            ? 'প্রোফাইল ছবি আপডেট হয়েছে'
            : 'Profile picture updated'
          : language === 'bn'
            ? 'প্রোফাইল ছবি সরানো হয়েছে'
            : 'Profile picture removed'
      );
    },
    [language, showToast, user]
  );

  // Cart Summary (strictly evaluates live Firestore promo against customer selling prices)
  const appliedPromoEval = useMemo(() => {
    if (!activePromoDoc || cartItems.length === 0) return null;
    return evaluatePromoCode(activePromoDoc, cartItems, products, user?.userId);
  }, [activePromoDoc, cartItems, products, user?.userId]);

  const appliedPromo = useMemo<AppliedPromo | null>(() => {
    if (appliedPromoEval?.valid && appliedPromoEval.code && appliedPromoEval.scopeType) {
      return {
        code: appliedPromoEval.code,
        discountAmount: appliedPromoEval.discountAmount,
        scopeType: appliedPromoEval.scopeType,
      };
    }
    return null;
  }, [appliedPromoEval]);

  const cartSummary = useMemo<CartSummary>(() => {
    const subtotal = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const discount = appliedPromo?.discountAmount ?? 0;
    const deliveryFee = calculateDeliveryFee(true, subtotal, storeConfig);
    const totalItemCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
    const total = Math.max(0, subtotal - discount + deliveryFee);
    return {
      items: cartItems,
      subtotal,
      discount,
      deliveryFee,
      couponCode: appliedPromo?.code ?? null,
      appliedPromo,
      totalItemCount,
      total,
    };
  }, [cartItems, appliedPromo, storeConfig]);

  const addToCart = useCallback(
    (product: Product, variant?: ProductVariant, quantity = 1) => {
      const selected = variant ?? product.variants[0];
      const variantId = selected?.variantId ?? 'default';
      const variantName = selected?.name ?? 'Standard';
      const customerMax = getCustomerDisplayPrice(product);
      const price = variant
        ? Math.max(selected?.price ?? 0, customerMax > 0 && product.variants.length <= 1 ? customerMax : selected?.price ?? customerMax)
        : customerMax;
      const stockAvailable = selected?.stockQuantity ?? getProductTotalStock(product);
      if (!product.inStock || stockAvailable <= 0) {
        showToast(language === 'bn' ? 'পণ্যটির স্টক শেষ' : 'Selected item is out of stock');
        return;
      }
      const id = `${product.id}_${variantId}`;

      setCartItems((prev) => {
        const existing = prev.find((i) => i.id === id);
        if (existing) {
          return prev.map((i) =>
            i.id === id
              ? {
                  ...i,
                  quantity: Math.min(i.quantity + quantity, Math.max(1, stockAvailable)),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            id,
            productId: product.id,
            variantId,
            title: product.title,
            titleBn: product.titleBn,
            variantName,
            price,
            quantity,
            imageUrl:
              selected?.imageUrl?.trim() ||
              product.imageUrl ||
              product.images[0] ||
              '/assets/placeholder.png',
            stockAvailable: Math.max(1, stockAvailable),
          },
        ];
      });

      const title = language === 'bn' && product.titleBn ? product.titleBn : product.title;
      showToast(
        language === 'bn'
          ? `${title} কার্টে যোগ করা হয়েছে`
          : `Added ${title} to cart`
      );
    },
    [language, showToast]
  );

  const updateCartQuantity = useCallback((cartItemId: string, quantity: number) => {
    setCartItems((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.id !== cartItemId);
      return prev.map((i) =>
        i.id === cartItemId
          ? { ...i, quantity: Math.min(quantity, Math.max(1, i.stockAvailable)) }
          : i
      );
    });
  }, []);

  const removeCartItem = useCallback(
    (cartItemId: string) => {
      setCartItems((prev) => prev.filter((i) => i.id !== cartItemId));
      showToast(
        language === 'bn' ? 'পণ্যটি কার্ট থেকে সরানো হয়েছে' : 'Item removed from cart'
      );
    },
    [language, showToast]
  );

  const clearCart = useCallback(() => {
    setCartItems([]);
    setCouponCode(null);
    setActivePromoDoc(null);
  }, []);

  const applyCoupon = useCallback(
    async (
      rawCode: string
    ): Promise<{ ok: boolean; discount?: number; code?: string; error?: string }> => {
      const normalized = normalizePromoCode(rawCode);
      if (!normalized) {
        return {
          ok: false,
          error:
            language === 'bn'
              ? 'অনুগ্রহ করে একটি প্রোমো কোড লিখুন।'
              : 'Please enter a promo code.',
        };
      }
      if (!isFirebaseConfigured || !db) {
        return {
          ok: false,
          error:
            language === 'bn'
              ? 'প্রোমো কোড যাচাই করার জন্য ইন্টারনেট সংযোগ প্রয়োজন।'
              : 'Database connection is required to validate promo codes.',
        };
      }
      try {
        const snap = await getDoc(doc(db, 'promoCodes', normalized));
        const promo = snap.exists()
          ? mapFirestorePromoCode(snap.id, snap.data())
          : null;
        const result = evaluatePromoCode(
          promo,
          cartItems,
          products,
          user?.userId
        );
        if (!result.valid || !promo) {
          return {
            ok: false,
            error:
              language === 'bn'
                ? (result.errorBn ?? 'অবৈধ প্রোমো কোড।')
                : (result.errorEn ?? 'Invalid promo code.'),
          };
        }
        setCouponCode(promo.code);
        setActivePromoDoc(promo);
        return {
          ok: true,
          discount: result.discountAmount,
          code: promo.code,
        };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message.replace(/^Firebase:\s*/i, '')
              : language === 'bn'
                ? 'প্রোমো কোড যাচাই করা যায়নি।'
                : 'Unable to validate promo code.',
        };
      }
    },
    [cartItems, language, products, user?.userId]
  );

  const removeCoupon = useCallback(() => {
    setCouponCode(null);
    setActivePromoDoc(null);
  }, []);

  // Wishlist (Single Source of Truth: only active live Firestore products count)
  const rawWishlistSet = useMemo(() => new Set(wishlistArr), [wishlistArr]);
  const wishlistedProducts = useMemo(
    () => products.filter((p) => p.isActive && rawWishlistSet.has(p.id)),
    [products, rawWishlistSet]
  );
  const wishlistedIds = useMemo(
    () => new Set(wishlistedProducts.map((p) => p.id)),
    [wishlistedProducts]
  );
  const wishlistCount = wishlistedProducts.length;

  // Prune stale/deleted product IDs once live Firestore products finish loading
  useEffect(() => {
    if (isProductsLoading || productsError) return;
    const activeIds = new Set(products.filter((p) => p.isActive).map((p) => p.id));
    setWishlistArr((prev) => {
      const cleaned = sanitizeWishlistIds(prev, activeIds);
      if (
        cleaned.length === prev.length &&
        cleaned.every((id, idx) => id === prev[idx])
      ) {
        return prev;
      }
      if (isFirebaseConfigured && db && user) {
        setDoc(
          doc(db, 'users', user.userId),
          { wishlistIds: cleaned },
          { merge: true }
        ).catch(() => {});
      }
      return cleaned;
    });
    setCompareArr((prev) => {
      const cleaned = prev.filter((id) => activeIds.has(id)).slice(0, MAX_COMPARE_ITEMS);
      if (
        cleaned.length === prev.length &&
        cleaned.every((id, idx) => id === prev[idx])
      ) {
        return prev;
      }
      return cleaned;
    });
  }, [isProductsLoading, productsError, products, user]);

  // Advanced Compare Queue (strictly derived from live active Firestore products)
  const compareProducts = useMemo(() => {
    const activeById = new Map(
      products.filter((p) => p.isActive).map((p) => [p.id, p])
    );
    return compareArr
      .map((id) => activeById.get(id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, MAX_COMPARE_ITEMS);
  }, [products, compareArr]);

  const compareIds = useMemo(
    () => new Set(compareProducts.map((p) => p.id)),
    [compareProducts]
  );
  const compareCount = compareProducts.length;

  const toggleCompare = useCallback(
    (product: Product) => {
      const exists = compareIds.has(product.id);
      if (exists) {
        setCompareArr((prev) => prev.filter((id) => id !== product.id));
        showToast(
          language === 'bn'
            ? 'তুলনা তালিকা থেকে সরানো হয়েছে'
            : 'Removed from compare'
        );
        return false;
      }
      if (compareProducts.length >= MAX_COMPARE_ITEMS) {
        showToast(
          language === 'bn'
            ? `সর্বোচ্চ ৪টি গ্যাজেট তুলনা করা যাবে — প্রথমটি পরিবর্তন করা হয়েছে`
            : `Compare limit (${MAX_COMPARE_ITEMS}) reached — swapped oldest item`
        );
        setCompareArr((prev) => [...prev.slice(1, MAX_COMPARE_ITEMS), product.id]);
        return true;
      }
      setCompareArr((prev) =>
        Array.from(new Set([...prev, product.id])).slice(0, MAX_COMPARE_ITEMS)
      );
      showToast(
        language === 'bn'
          ? 'স্পেক তুলনায় যোগ করা হয়েছে'
          : 'Added to component compare'
      );
      return true;
    },
    [compareIds, compareProducts.length, language, showToast]
  );

  const removeFromCompare = useCallback((productId: string) => {
    setCompareArr((prev) => prev.filter((id) => id !== productId));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareArr([]);
  }, []);

  const setCompareProductIds = useCallback((ids: string[]) => {
    const unique = Array.from(
      new Set(ids.map((x) => x.trim()).filter(Boolean))
    ).slice(0, MAX_COMPARE_ITEMS);
    setCompareArr(unique);
  }, []);

  const toggleWishlist = useCallback(
    (product: Product) => {
      const exists = wishlistedIds.has(product.id);
      const added = !exists;
      setWishlistArr((prev) => {
        const next = added
          ? sanitizeWishlistIds([...prev, product.id])
          : prev.filter((id) => id !== product.id);
        if (isFirebaseConfigured && db && user) {
          setDoc(
            doc(db, 'users', user.userId),
            { wishlistIds: next },
            { merge: true }
          ).catch(() => {});
        }
        return next;
      });
      showToast(
        added
          ? language === 'bn'
            ? 'পছন্দের তালিকায় যোগ করা হয়েছে'
            : 'Added to wishlist'
          : language === 'bn'
            ? 'পছন্দের তালিকা থেকে সরানো হয়েছে'
            : 'Removed from wishlist'
      );
      return added;
    },
    [language, showToast, user, wishlistedIds]
  );

  // Addresses (synced with Firestore subcollection when authenticated)
  const saveAddress = useCallback(
    (addr: Omit<Address, 'id'> & { id?: string }): Address => {
      const id = addr.id || `addr_${Date.now()}`;
      const newAddr: Address = normalizeAddressForFirestore({
        ...addr,
        id,
        userAdded: true,
      });
      setSavedAddresses((prev) => {
        const shouldBeDefault = addr.isDefault || prev.length === 0;
        const normalized = prev.map((a) =>
          shouldBeDefault ? { ...a, isDefault: false } : a
        );
        const exists = normalized.some((a) => a.id === id);
        const finalAddr: Address = normalizeAddressForFirestore({
          ...newAddr,
          isDefault: shouldBeDefault,
        });
        if (isFirebaseConfigured && db && user) {
          setDoc(
            doc(db, 'users', user.userId, 'addresses', id),
            sanitizeFirestoreData({ ...finalAddr }),
            { merge: true }
          ).catch(() => {});
        }
        return exists
          ? normalized.map((a) => (a.id === id ? finalAddr : a))
          : [finalAddr, ...normalized];
      });
      return newAddr;
    },
    [user]
  );

  const setDefaultAddress = useCallback(
    (addressId: string) => {
      setSavedAddresses((prev) =>
        prev.map((a) => {
          const isDef = a.id === addressId;
          if (isFirebaseConfigured && db && user) {
            setDoc(
              doc(db, 'users', user.userId, 'addresses', a.id),
              { isDefault: isDef },
              { merge: true }
            ).catch(() => {});
          }
          return { ...a, isDefault: isDef };
        })
      );
    },
    [user]
  );

  const deleteAddress = useCallback(
    (addressId: string) => {
      setSavedAddresses((prev) => {
        const next = prev.filter((a) => a.id !== addressId);
        if (next.length > 0 && !next.some((a) => a.isDefault)) {
          next[0] = { ...next[0], isDefault: true };
        }
        return next;
      });
      if (isFirebaseConfigured && db && user) {
        deleteDoc(doc(db, 'users', user.userId, 'addresses', addressId)).catch(
          () => {}
        );
      }
    },
    [user]
  );

  // Payment Methods (synced with Firestore subcollection when authenticated)
  const savePaymentMethod = useCallback(
    (
      method: Omit<UserPaymentMethod, 'id' | 'createdAtMillis'> & { id?: string }
    ): UserPaymentMethod => {
      const id = method.id || `pm_${Date.now()}`;
      const created: UserPaymentMethod = {
        ...method,
        id,
        createdAtMillis: Date.now(),
        userAdded: true,
      };
      setSavedPaymentMethods((prev) => {
        const shouldDefault = method.isDefault || prev.length === 0;
        const list = prev.map((m) =>
          shouldDefault && m.provider === method.provider
            ? { ...m, isDefault: false }
            : m
        );
        const exists = list.some((m) => m.id === id);
        const finalItem = { ...created, isDefault: shouldDefault };
        if (isFirebaseConfigured && db && user) {
          setDoc(
            doc(db, 'users', user.userId, 'paymentMethods', id),
            sanitizeFirestoreData(finalItem),
            { merge: true }
          ).catch(() => {});
        }
        return exists
          ? list.map((m) => (m.id === id ? finalItem : m))
          : [finalItem, ...list];
      });
      return created;
    },
    [user]
  );

  const setDefaultPaymentMethod = useCallback(
    (id: string) => {
      setSavedPaymentMethods((prev) => {
        const target = prev.find((m) => m.id === id);
        if (!target) return prev;
        return prev.map((m) => {
          if (m.provider !== target.provider) return m;
          const isDef = m.id === id;
          if (isFirebaseConfigured && db && user) {
            setDoc(
              doc(db, 'users', user.userId, 'paymentMethods', m.id),
              { isDefault: isDef },
              { merge: true }
            ).catch(() => {});
          }
          return { ...m, isDefault: isDef };
        });
      });
    },
    [user]
  );

  const deletePaymentMethod = useCallback(
    (id: string) => {
      setSavedPaymentMethods((prev) => prev.filter((m) => m.id !== id));
      if (isFirebaseConfigured && db && user) {
        deleteDoc(doc(db, 'users', user.userId, 'paymentMethods', id)).catch(
          () => {}
        );
      }
    },
    [user]
  );

  // Product helpers & Real-time Reviews
  const getProductById = useCallback(
    (id: string) => products.find((p) => p.id === id),
    [products]
  );

  const subscribeToProductReviews = useCallback(
    (productId: string, onUpdate: (reviews: Review[]) => void) => {
      if (!isFirebaseConfigured || !db) {
        onUpdate([]);
        return () => {};
      }
      const ref = collection(db, 'products', productId, 'reviews');
      return onSnapshot(
        ref,
        (snap) => {
          const list: Review[] = snap.docs
            .map((d) => {
              const v = d.data();
              return {
                reviewId: d.id,
                productId,
                userId: String(v.userId || ''),
                userName: String(v.userName || 'Verified Buyer'),
                rating: Number(v.rating ?? 5) || 5,
                comment: String(v.comment || ''),
                isVerifiedPurchase: v.isVerifiedPurchase ?? true,
                createdAtMillis:
                  typeof v.createdAtMillis === 'number'
                    ? v.createdAtMillis
                    : v.createdAt?.toMillis?.() ?? Date.now(),
              };
            })
            .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
          onUpdate(list);
        },
        () => onUpdate([])
      );
    },
    []
  );

  const addReview = useCallback(
    async (productId: string, rating: number, comment: string) => {
      if (!user) {
        showToast(
          language === 'bn'
            ? 'রিভিউ লিখতে অনুগ্রহ করে সাইন ইন করুন'
            : 'Please sign in to write a review'
        );
        return false;
      }
      if (!isFirebaseConfigured || !db) {
        showToast('Firebase is not configured.');
        return false;
      }
      try {
        await addDoc(collection(db, 'products', productId, 'reviews'), {
          userId: user.userId,
          userName: user.fullName || 'Verified Buyer',
          rating,
          comment: comment.trim(),
          isVerifiedPurchase: true,
          createdAtMillis: Date.now(),
          createdAt: serverTimestamp(),
        });
        showToast(
          language === 'bn'
            ? 'রিভিউ সফলভাবে জমা হয়েছে!'
            : 'Review posted successfully!'
        );
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to post review'
        );
        return false;
      }
    },
    [language, showToast, user]
  );

  // Orders
  const userOrders = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return orders;
    return orders.filter((o) => o.userId === user.userId);
  }, [orders, user, isAdmin]);

  const getOrderById = useCallback(
    (orderId: string) => orders.find((o) => o.orderId === orderId),
    [orders]
  );

  const placeOrder = useCallback(
    async (input: PlaceOrderInput) => {
      if (!user) return { ok: false, error: 'AUTH_REQUIRED' };
      if (!isFirebaseConfigured || !db) {
        return { ok: false, error: 'Firebase Firestore is not configured.' };
      }
      if (cartSummary.items.length === 0) return { ok: false, error: 'EMPTY_CART' };

      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderId = `MT-${formatOrderIdDate()}-${randomSuffix}`;
      const subtotal = cartSummary.subtotal;
      const pendingPromoCode = appliedPromo?.code ?? null;
      const normalizedShippingAddress = normalizeAddressForFirestore(
        input.shippingAddress
      );
      const now = Date.now();

      const buildOrderDoc = (
        effectiveDiscount: number,
        effectiveAppliedPromo: AppliedPromo | null
      ): Order => {
        const baseAmount = Math.max(
          0,
          subtotal - effectiveDiscount + input.deliveryFee
        );
        const totalAmount = Math.max(0, baseAmount + input.cashoutCharge);
        const promoNote = effectiveAppliedPromo
          ? ` • Promo: ${effectiveAppliedPromo.code} (-৳${effectiveAppliedPromo.discountAmount})`
          : '';
        const note =
          input.paymentMethod === 'CASH_ON_DELIVERY'
            ? `Order placed successfully via Cash on Delivery${promoNote}`
            : input.paymentMethod === 'BKASH'
              ? `Order placed via bKash Send Money (Sender: ${input.senderNumber}, TrxID: ${input.transactionId}, Cashout Fee: ৳ ${input.cashoutCharge})${promoNote}`
              : `Order placed via Nagad Send Money (Sender: ${input.senderNumber}, TrxID: ${input.transactionId}, Cashout Fee: ৳ ${input.cashoutCharge})${promoNote}`;

        return {
          orderId,
          userId: user.userId,
          userEmail: user.email,
          items: cartSummary.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            title: item.title,
            variantName: item.variantName,
            unitPrice: item.price,
            quantity: item.quantity,
            imageUrl: item.imageUrl || '',
          })),
          subtotal,
          discountAmount: effectiveDiscount,
          appliedPromo: effectiveAppliedPromo,
          deliveryFee: input.deliveryFee,
          cashoutCharge: input.cashoutCharge,
          cashoutProvider: input.cashoutProvider ?? null,
          cashoutRate: input.cashoutRate,
          totalAmount,
          paymentMethod: input.paymentMethod,
          paymentStatus: 'PENDING',
          shippingAddress: normalizedShippingAddress,
          senderNumber:
            input.paymentMethod === 'CASH_ON_DELIVERY'
              ? null
              : (input.senderNumber ?? null),
          transactionId:
            input.paymentMethod === 'CASH_ON_DELIVERY'
              ? null
              : (input.transactionId ?? null),
          status: 'PENDING',
          timeline: [
            {
              status: 'PENDING',
              note,
              timestampMillis: now,
            },
          ],
          createdAtMillis: now,
        };
      };

      try {
        let finalOrder: Order;
        if (pendingPromoCode) {
          finalOrder = await runTransaction(db, async (tx) => {
            const promoRef = doc(db!, 'promoCodes', pendingPromoCode);
            const promoSnap = await tx.get(promoRef);
            const livePromo = promoSnap.exists()
              ? mapFirestorePromoCode(promoSnap.id, promoSnap.data())
              : null;

            const check = evaluatePromoCode(
              livePromo,
              cartSummary.items,
              products,
              user.userId
            );
            if (!check.valid || !livePromo || !check.scopeType) {
              throw new Error(
                language === 'bn'
                  ? (check.errorBn ?? 'প্রোমো কোডটি আর বৈধ নয়।')
                  : (check.errorEn ?? 'Applied promo code is no longer valid.')
              );
            }

            const txAppliedPromo: AppliedPromo = {
              code: livePromo.code,
              discountAmount: check.discountAmount,
              scopeType: check.scopeType,
            };
            const createdOrder = buildOrderDoc(
              check.discountAmount,
              txAppliedPromo
            );

            const orderRef = doc(db!, 'orders', createdOrder.orderId);
            tx.set(
              orderRef,
              sanitizeFirestoreData({
                ...createdOrder,
                totalPayable: createdOrder.totalAmount,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              })
            );

            const prevUserUsage = livePromo.userUsage ?? {};
            const nextUserUsage = {
              ...prevUserUsage,
              [user.userId]: (Number(prevUserUsage[user.userId]) || 0) + 1,
            };
            tx.update(promoRef, {
              usedCount: livePromo.usedCount + 1,
              userUsage: nextUserUsage,
              updatedAt: serverTimestamp(),
            });

            return createdOrder;
          });
        } else {
          finalOrder = buildOrderDoc(0, null);
          await setDoc(
            doc(db, 'orders', finalOrder.orderId),
            sanitizeFirestoreData({
              ...finalOrder,
              totalPayable: finalOrder.totalAmount,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        }

        clearCart();
        return { ok: true, order: finalOrder };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message.replace(/^Firebase:\s*/i, '')
              : 'Failed to place order in Firestore',
        };
      }
    },
    [appliedPromo, cartSummary, clearCart, language, products, user]
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason = 'Customer requested cancellation') => {
      if (!isFirebaseConfigured || !db) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'CANCELLED',
          cancellationReason: reason,
          timeline: arrayUnion({
            status: 'CANCELLED',
            note: reason,
            timestampMillis: Date.now(),
          }),
          updatedAt: serverTimestamp(),
        });
        showToast(
          language === 'bn'
            ? `অর্ডার #${orderId} বাতিল করা হয়েছে`
            : `Order #${orderId} cancelled`
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to cancel order'
        );
      }
    },
    [language, showToast]
  );

  const reorder = useCallback(
    (orderId: string) => {
      const order = orders.find((o) => o.orderId === orderId);
      if (!order) return 0;
      let count = 0;
      order.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (prod) {
          const variant = prod.variants.find((v) => v.variantId === item.variantId);
          addToCart(prod, variant, item.quantity);
          count += item.quantity;
        }
      });
      return count;
    },
    [addToCart, orders, products]
  );

  // Admin Stats (derived live from Firestore orders & products — strictly gated to admin)
  const adminStats = useMemo<AdminStats>(() => {
    if (!isAdmin) {
      return {
        totalOrders: 0,
        pendingOrders: 0,
        totalRevenueBDT: 0,
        lowStockCount: 0,
      };
    }
    const totalOrders = orders.length;
    const pendingOrders = orders.filter(
      (o) => o.status === 'PENDING' || o.status === 'CONFIRMED'
    ).length;
    const totalRevenueBDT = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const lowStockCount = products.filter(
      (p) => !p.inStock || p.variants.some((v) => v.stockQuantity <= 5)
    ).length;
    return {
      totalOrders,
      pendingOrders,
      totalRevenueBDT,
      lowStockCount,
    };
  }, [isAdmin, orders, products]);

  // Protected Admin CRUD on Firestore `products` (with Strict Anti-Duplicate Protection)
  const adminCreateProduct = useCallback(
    async (payload: AdminProductPayload) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }

      const cleanTitle = payload.title.trim().slice(0, 200);
      if (cleanTitle.length < 1) {
        const err = 'Product title is required (1–200 characters).';
        showToast(err);
        return { ok: false, error: err };
      }

      const duplicate = findDuplicateProduct(
        {
          title: cleanTitle,
          sku: payload.sku,
          sourceKey: payload.sourceKey,
          categoryId: payload.categoryId,
        },
        products
      );
      if (duplicate.isDuplicate) {
        const reasonLabel =
          duplicate.matchReason === 'sourceKey'
            ? 'source ID'
            : duplicate.matchReason === 'sku'
              ? 'SKU / model'
              : 'title';
        const error = `Duplicate blocked (${reasonLabel}): "${duplicate.matchedTitle}" already exists in Firestore.`;
        showToast(error);
        return { ok: false, error };
      }

      const cleanVariants = payload.variants.map(sanitizeVariantForFirestore);
      const totalStock = payload.variants.reduce(
        (sum, v) => sum + Math.max(0, Math.round(v.stockQuantity)),
        0
      );
      const pricing = computeAdminPricingSummary({
        basePrice: payload.basePrice,
        minPrice: payload.minPrice,
        mainPrice: payload.mainPrice,
        maxPrice: payload.maxPrice,
        variants: payload.variants,
      });
      // Sync `basePrice` with the highest/final customer selling price (`maxPrice`) for 100% Web + Android parity
      const customerFinalPrice = Math.round(
        Math.max(pricing.maxPrice, pricing.mainPrice, Number(payload.basePrice) || 0)
      );
      if (!Number.isFinite(customerFinalPrice) || customerFinalPrice <= 0) {
        const err = 'Product selling price must be greater than ৳ 0.';
        showToast(err);
        return { ok: false, error: err };
      }
      const discountPercent = calculateDiscountPercent(
        customerFinalPrice,
        payload.originalPrice
      );
      const now = Date.now();
      const docBody = sanitizeFirestoreData({
        ...payload,
        title: cleanTitle,
        basePrice: customerFinalPrice,
        minPrice: pricing.minPrice,
        mainPrice: pricing.mainPrice,
        maxPrice: pricing.maxPrice,
        profitAmount: pricing.profitAmount,
        profitPercent: pricing.profitPercent,
        sourceKey: payload.sourceKey?.trim() || undefined,
        titleBn: payload.titleBn?.trim() || null,
        descriptionBn: payload.descriptionBn?.trim() || null,
        originalPrice:
          payload.originalPrice && payload.originalPrice > customerFinalPrice
            ? Math.round(payload.originalPrice)
            : null,
        discountPercent,
        variants: cleanVariants,
        specs: Array.isArray(payload.specs)
          ? payload.specs
              .filter((s) => s.key.trim() && s.value.trim())
              .map(sanitizeSpecForFirestore)
          : [],
        totalStock,
        inStock: totalStock > 0 && payload.inStock,
        searchKeywords: Array.isArray(payload.searchKeywords)
          ? payload.searchKeywords
          : [],
        ratingAvg: 5.0,
        ratingCount: 0,
        salesCount: 0,
        isPreOrder: false,
        isFeatured: payload.isBestSeller || payload.isFlashSale,
        createdAtMillis: now,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        const docRef = await withWriteTimeout(
          addDoc(collection(db, 'products'), docBody)
        );
        showToast(`Product published live to Firestore: ${cleanTitle}`);
        return { ok: true, id: docRef.id };
      } catch (err) {
        console.error('[Miles TECH Firestore] adminCreateProduct failed:', err);
        const error = formatFirestoreWriteError(
          err,
          'Failed to create product in Cloud Firestore'
        );
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, products, showToast]
  );

  const adminUpdateProduct = useCallback(
    async (productId: string, payload: Partial<AdminProductPayload>) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const updates: Record<string, unknown> = sanitizeFirestoreData({
        ...payload,
        updatedAt: serverTimestamp(),
      });
      if ('titleBn' in payload) {
        updates.titleBn = payload.titleBn?.trim() || null;
      }
      if ('descriptionBn' in payload) {
        updates.descriptionBn = payload.descriptionBn?.trim() || null;
      }
      if ('sourceKey' in payload) {
        updates.sourceKey = payload.sourceKey?.trim() || null;
      }
      if (payload.variants) {
        updates.variants = payload.variants.map(sanitizeVariantForFirestore);
        const totalStock = payload.variants.reduce(
          (sum, v) => sum + Math.max(0, Math.round(v.stockQuantity)),
          0
        );
        updates.totalStock = totalStock;
        if (typeof payload.inStock === 'boolean') {
          updates.inStock = totalStock > 0 && payload.inStock;
        }
      }
      if (payload.specs) {
        updates.specs = payload.specs
          .filter((s) => s.key.trim() && s.value.trim())
          .map(sanitizeSpecForFirestore);
      }
      if (
        typeof payload.basePrice === 'number' ||
        typeof payload.minPrice === 'number' ||
        typeof payload.mainPrice === 'number' ||
        typeof payload.maxPrice === 'number'
      ) {
        const existing = products.find((p) => p.id === productId);
        const pricing = computeAdminPricingSummary({
          basePrice: payload.basePrice ?? existing?.basePrice ?? 0,
          minPrice:
            'minPrice' in payload ? payload.minPrice : existing?.minPrice,
          mainPrice:
            'mainPrice' in payload ? payload.mainPrice : existing?.mainPrice,
          maxPrice:
            'maxPrice' in payload ? payload.maxPrice : existing?.maxPrice,
          variants: payload.variants ?? existing?.variants,
        });
        const customerFinalPrice = Math.max(
          pricing.maxPrice,
          pricing.mainPrice,
          payload.basePrice ?? existing?.basePrice ?? 0
        );
        updates.basePrice = Math.round(customerFinalPrice);
        updates.mainPrice = pricing.mainPrice;
        updates.maxPrice = pricing.maxPrice;
        updates.minPrice = pricing.minPrice ?? null;
        updates.profitAmount = pricing.profitAmount ?? null;
        updates.profitPercent = pricing.profitPercent ?? null;

        const orig = payload.originalPrice;
        if ('originalPrice' in payload) {
          updates.originalPrice =
            orig && orig > customerFinalPrice ? Math.round(orig) : null;
          updates.discountPercent = calculateDiscountPercent(
            customerFinalPrice,
            orig
          );
        }
      }
      if (
        typeof payload.isBestSeller === 'boolean' ||
        typeof payload.isFlashSale === 'boolean'
      ) {
        updates.isFeatured = Boolean(
          payload.isBestSeller || payload.isFlashSale
        );
      }
      try {
        await withWriteTimeout(
          updateDoc(
            doc(db, 'products', productId),
            sanitizeFirestoreData(updates)
          )
        );
        showToast('Product updated in Cloud Firestore');
        return { ok: true };
      } catch (err) {
        console.error('[Miles TECH Firestore] adminUpdateProduct failed:', err);
        const error = formatFirestoreWriteError(
          err,
          'Failed to update product in Cloud Firestore'
        );
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, products, showToast]
  );

  const adminDeleteProduct = useCallback(
    async (productId: string) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      try {
        await deleteDoc(doc(db, 'products', productId));
        showToast('Product deleted from Firestore');
        return { ok: true };
      } catch (err) {
        const error =
          err instanceof Error ? err.message : 'Failed to delete product';
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, showToast]
  );

  const adminToggleProductFlag = useCallback(
    async (
      productId: string,
      flag: 'inStock' | 'isFlashSale' | 'isBestSeller' | 'isNewArrival',
      value: boolean
    ) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      try {
        await updateDoc(doc(db, 'products', productId), {
          [flag]: value,
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        const error =
          err instanceof Error ? err.message : 'Failed to update toggle';
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, showToast]
  );

  const adminUpdateOrderStatus = useCallback(
    async (orderId: string, newStatus: OrderStatus, note = '') => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const effectiveNote =
        note.trim() || `Status updated to ${newStatus} by Admin`;
      const updatePayload: Record<string, unknown> = {
        status: newStatus,
        timeline: arrayUnion({
          status: newStatus,
          note: effectiveNote,
          timestampMillis: Date.now(),
        }),
        updatedAt: serverTimestamp(),
      };
      if (newStatus === 'DELIVERED') {
        updatePayload.paymentStatus = 'PAID';
      }
      try {
        await updateDoc(doc(db, 'orders', orderId), updatePayload);
        showToast(`Order #${orderId} updated to ${newStatus}`);
        return { ok: true };
      } catch (err) {
        const error =
          err instanceof Error ? err.message : 'Failed to update order status';
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, showToast]
  );

  const adminDeleteOrder = useCallback(
    async (orderId: string) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      try {
        await deleteDoc(doc(db, 'orders', orderId));
        showToast(`Order #${orderId} permanently removed`);
        return { ok: true };
      } catch (err) {
        const error =
          err instanceof Error
            ? err.message.replace(/^Firebase:\s*/i, '')
            : 'Failed to delete order';
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, showToast]
  );

  const adminClearCancelledOrders = useCallback(async () => {
    const authErr = assertAdminWrite();
    if (authErr || !db) {
      showToast(authErr ?? 'Unauthorized');
      return { ok: false, error: authErr ?? 'Unauthorized' };
    }
    const cancelled = orders.filter((o) => o.status === 'CANCELLED');
    if (cancelled.length === 0) {
      showToast('No cancelled orders to clear');
      return { ok: true, deletedCount: 0 };
    }
    try {
      await Promise.all(
        cancelled.map((o) => deleteDoc(doc(db!, 'orders', o.orderId)))
      );
      showToast(`Cleared ${cancelled.length} cancelled order(s)`);
      return { ok: true, deletedCount: cancelled.length };
    } catch (err) {
      const error =
        err instanceof Error
          ? err.message.replace(/^Firebase:\s*/i, '')
          : 'Failed to clear cancelled orders';
      showToast(error);
      return { ok: false, error };
    }
  }, [assertAdminWrite, orders, showToast]);

  const adminUpdateFlashSale = useCallback(
    async (
      title: string,
      titleBn: string,
      durationHours: number,
      discountDescription: string
    ) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const endTimestamp = Date.now() + Math.max(1, durationHours) * 3_600_000;
      try {
        await setDoc(
          doc(db, 'flash_sales', 'current'),
          {
            title: title.trim() || 'Flash Sale Deals',
            titleBn: titleBn.trim() || 'ফ্ল্যাশ সেল অফার',
            endTimestamp,
            discountDescription: discountDescription.trim() || 'Up to 50% OFF',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        showToast(`Flash sale updated! Ends in ${durationHours} hrs`);
        return { ok: true };
      } catch (err) {
        const error =
          err instanceof Error ? err.message : 'Failed to update flash sale';
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, showToast]
  );

  const adminCreatePromoCode = useCallback(
    async (draft: PromoDraftInput) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const check = validatePromoDraft(draft);
      if (!check.valid) {
        const msg = language === 'bn' ? check.errorBn! : check.errorEn!;
        return { ok: false, error: msg };
      }
      const code = normalizePromoCode(draft.code);
      const promoRef = doc(db, 'promoCodes', code);
      try {
        const existing = await getDoc(promoRef);
        if (existing.exists()) {
          return {
            ok: false,
            error:
              language === 'bn'
                ? `"${code}" কোডটি ইতিমধ্যে রয়েছে।`
                : `Promo code "${code}" already exists.`,
          };
        }
        const now = Date.now();
        const startsAtMillis = draft.startsAtMillis ?? now;
        const expiresAtMillis =
          draft.expiresAtMillis ??
          startsAtMillis + Math.max(1, draft.durationDays ?? 7) * 86_400_000;

        await setDoc(
          promoRef,
          sanitizeFirestoreData({
            code,
            discountType: draft.discountType,
            discountValue: Math.round(draft.discountValue * 100) / 100,
            maxDiscountCap:
              draft.discountType === 'PERCENT' &&
              draft.maxDiscountCap != null &&
              draft.maxDiscountCap > 0
                ? Math.round(draft.maxDiscountCap)
                : null,
            scopeType: draft.scopeType,
            allowedCategories:
              draft.scopeType === 'CATEGORIES' ? draft.allowedCategories : [],
            allowedProductIds:
              draft.scopeType === 'PRODUCTS' ? draft.allowedProductIds : [],
            minSubtotal: Math.max(0, Math.round(draft.minSubtotal || 0)),
            maxSubtotal:
              draft.maxSubtotal != null && draft.maxSubtotal > 0
                ? Math.round(draft.maxSubtotal)
                : null,
            durationDays: draft.durationDays ?? undefined,
            startsAtMillis,
            expiresAtMillis,
            startsAt: Timestamp.fromMillis(startsAtMillis),
            expiresAt: Timestamp.fromMillis(expiresAtMillis),
            usageLimitTotal:
              draft.usageLimitTotal != null && draft.usageLimitTotal > 0
                ? Math.round(draft.usageLimitTotal)
                : null,
            perUserLimit: Math.max(1, Math.round(draft.perUserLimit || 1)),
            usedCount: 0,
            userUsage: {},
            isActive: draft.isActive,
            createdAtMillis: now,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        showToast(
          language === 'bn'
            ? `প্রোমো কোড "${code}" তৈরি হয়েছে`
            : `Promo code "${code}" created`
        );
        return { ok: true };
      } catch (err) {
        const error = formatFirestoreWriteError(
          err,
          'Failed to create promo code'
        );
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, language, showToast]
  );

  const adminUpdatePromoCode = useCallback(
    async (code: string, draft: PromoDraftInput) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const cleanCode = normalizePromoCode(code);
      const check = validatePromoDraft({ ...draft, code: cleanCode });
      if (!check.valid) {
        const msg = language === 'bn' ? check.errorBn! : check.errorEn!;
        return { ok: false, error: msg };
      }
      const now = Date.now();
      const startsAtMillis = draft.startsAtMillis ?? now;
      const expiresAtMillis =
        draft.expiresAtMillis ??
        startsAtMillis + Math.max(1, draft.durationDays ?? 7) * 86_400_000;

      try {
        await updateDoc(
          doc(db, 'promoCodes', cleanCode),
          sanitizeFirestoreData({
            discountType: draft.discountType,
            discountValue: Math.round(draft.discountValue * 100) / 100,
            maxDiscountCap:
              draft.discountType === 'PERCENT' &&
              draft.maxDiscountCap != null &&
              draft.maxDiscountCap > 0
                ? Math.round(draft.maxDiscountCap)
                : null,
            scopeType: draft.scopeType,
            allowedCategories:
              draft.scopeType === 'CATEGORIES' ? draft.allowedCategories : [],
            allowedProductIds:
              draft.scopeType === 'PRODUCTS' ? draft.allowedProductIds : [],
            minSubtotal: Math.max(0, Math.round(draft.minSubtotal || 0)),
            maxSubtotal:
              draft.maxSubtotal != null && draft.maxSubtotal > 0
                ? Math.round(draft.maxSubtotal)
                : null,
            durationDays: draft.durationDays ?? undefined,
            startsAtMillis,
            expiresAtMillis,
            startsAt: Timestamp.fromMillis(startsAtMillis),
            expiresAt: Timestamp.fromMillis(expiresAtMillis),
            usageLimitTotal:
              draft.usageLimitTotal != null && draft.usageLimitTotal > 0
                ? Math.round(draft.usageLimitTotal)
                : null,
            perUserLimit: Math.max(1, Math.round(draft.perUserLimit || 1)),
            isActive: draft.isActive,
            updatedAt: serverTimestamp(),
          })
        );
        showToast(
          language === 'bn'
            ? `প্রোমো কোড "${cleanCode}" আপডেট হয়েছে`
            : `Promo code "${cleanCode}" updated`
        );
        return { ok: true };
      } catch (err) {
        const error = formatFirestoreWriteError(
          err,
          'Failed to update promo code'
        );
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, language, showToast]
  );

  const adminTogglePromoCode = useCallback(
    async (code: string, isActive: boolean) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const cleanCode = normalizePromoCode(code);
      try {
        await updateDoc(doc(db, 'promoCodes', cleanCode), {
          isActive,
          updatedAt: serverTimestamp(),
        });
        showToast(
          isActive
            ? `"${cleanCode}" activated`
            : `"${cleanCode}" paused`
        );
        return { ok: true };
      } catch (err) {
        const error = formatFirestoreWriteError(
          err,
          'Failed to toggle promo code'
        );
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, showToast]
  );

  const adminDeletePromoCode = useCallback(
    async (code: string) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return { ok: false, error: authErr ?? 'Unauthorized' };
      }
      const cleanCode = normalizePromoCode(code);
      try {
        await deleteDoc(doc(db, 'promoCodes', cleanCode));
        showToast(
          language === 'bn'
            ? `প্রোমো কোড "${cleanCode}" মুছে ফেলা হয়েছে`
            : `Promo code "${cleanCode}" deleted`
        );
        return { ok: true };
      } catch (err) {
        const error = formatFirestoreWriteError(
          err,
          'Failed to delete promo code'
        );
        showToast(error);
        return { ok: false, error };
      }
    },
    [assertAdminWrite, language, showToast]
  );

  const updateStoreConfig = useCallback(
    async (patch: Partial<StoreConfig>) => {
      const authErr = assertAdminWrite();
      if (authErr || !db) {
        showToast(authErr ?? 'Unauthorized');
        return;
      }
      try {
        await setDoc(
          doc(db, 'appConfig', 'payment'),
          sanitizeFirestoreData({
            ...patch,
            updatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
        showToast('bKash & Nagad checkout config saved to Firestore!');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to update payment config'
        );
      }
    },
    [assertAdminWrite, showToast]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      language,
      isBangla: language === 'bn',
      setLanguage,
      themeMode,
      isDark,
      setThemeMode,
      isFirebaseLive: isFirebaseConfigured,
      isAdmin,
      storeConfig,
      updateStoreConfig,
      banners,
      categories,
      products,
      isProductsLoading,
      productsError,
      flashSale,
      recentSearches,
      addRecentSearch,
      getProductById,
      subscribeToProductReviews,
      addReview,
      user,
      isAuthReady,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      signOut,
      updateUserProfile,
      updateAvatar,
      cartSummary,
      cartItemCount: cartSummary.totalItemCount,
      addToCart,
      updateCartQuantity,
      removeCartItem,
      clearCart,
      applyCoupon,
      removeCoupon,
      appliedPromo,
      promoCodes,
      isPromoCodesLoading,
      wishlistedIds,
      wishlistedProducts,
      wishlistCount,
      toggleWishlist,
      compareIds,
      compareProducts,
      compareCount,
      toggleCompare,
      removeFromCompare,
      clearCompare,
      setCompareProductIds,
      savedAddresses,
      saveAddress,
      setDefaultAddress,
      deleteAddress,
      savedPaymentMethods,
      savePaymentMethod,
      setDefaultPaymentMethod,
      deletePaymentMethod,
      orders,
      userOrders,
      isOrdersLoading,
      getOrderById,
      placeOrder,
      cancelOrder,
      reorder,
      adminStats,
      adminCreateProduct,
      adminUpdateProduct,
      adminDeleteProduct,
      adminToggleProductFlag,
      adminUpdateOrderStatus,
      adminDeleteOrder,
      adminClearCancelledOrders,
      adminUpdateFlashSale,
      adminCreatePromoCode,
      adminUpdatePromoCode,
      adminTogglePromoCode,
      adminDeletePromoCode,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      language,
      setLanguage,
      themeMode,
      isDark,
      setThemeMode,
      isAdmin,
      storeConfig,
      updateStoreConfig,
      banners,
      categories,
      products,
      isProductsLoading,
      productsError,
      flashSale,
      recentSearches,
      addRecentSearch,
      getProductById,
      subscribeToProductReviews,
      addReview,
      user,
      isAuthReady,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      signOut,
      updateUserProfile,
      updateAvatar,
      cartSummary,
      addToCart,
      updateCartQuantity,
      removeCartItem,
      clearCart,
      applyCoupon,
      removeCoupon,
      appliedPromo,
      promoCodes,
      isPromoCodesLoading,
      wishlistedIds,
      wishlistedProducts,
      wishlistCount,
      toggleWishlist,
      compareIds,
      compareProducts,
      compareCount,
      toggleCompare,
      removeFromCompare,
      clearCompare,
      setCompareProductIds,
      savedAddresses,
      saveAddress,
      setDefaultAddress,
      deleteAddress,
      savedPaymentMethods,
      savePaymentMethod,
      setDefaultPaymentMethod,
      deletePaymentMethod,
      orders,
      userOrders,
      isOrdersLoading,
      getOrderById,
      placeOrder,
      cancelOrder,
      reorder,
      adminStats,
      adminCreateProduct,
      adminUpdateProduct,
      adminDeleteProduct,
      adminToggleProductFlag,
      adminUpdateOrderStatus,
      adminDeleteOrder,
      adminClearCancelledOrders,
      adminUpdateFlashSale,
      adminCreatePromoCode,
      adminUpdatePromoCode,
      adminTogglePromoCode,
      adminDeletePromoCode,
      toasts,
      showToast,
      dismissToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
