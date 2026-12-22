import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Headphones,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Package,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  MT_EASE_OUT,
  MT_SPRING_HOVER,
  MT_SPRING_SWITCH,
} from '../components/motion/MotionPrimitives';
import { TransparentProductImage } from '../components/product/TransparentProductImage';
import {
  ADMIN_EMAIL,
  firebaseProjectId,
  isAdminUser,
  missingFirebaseEnvKeys,
} from '../firebase/config';
import { useStore } from '../context/StoreContext';
import type { Order, OrderStatus, Product } from '../types/models';
import {
  formatCashoutRatePercent,
  getProductTotalStock,
} from '../utils/checkoutMath';
import { computeAdminPricingSummary } from '../utils/taobaoImporterUtils';
import {
  formatDateTime,
  formatNumberLocalized,
  formatPrice,
} from '../utils/priceFormatter';
import { OrderStatusBadge } from './OrderHistoryPage';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { GoogleLogoIcon } from '../components/ui/GoogleLogoIcon';
import { GlassModal } from '../components/ui/GlassDialog';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { TaobaoSmartImporterModal } from '../components/admin/TaobaoSmartImporterModal';
import { BdStoreImporterModal } from '../components/admin/BdStoreImporterModal';
import { QcyOfficialSyncModal } from '../components/admin/QcyOfficialSyncModal';
import { PromoCodesPanel } from '../components/admin/PromoCodesPanel';
import type { MultiBrandPresetType } from '../utils/multiBrandCatalogUtils';

type AdminTab = 'PRODUCTS' | 'ORDERS' | 'PROMO_CODES' | 'OVERVIEW' | 'FLASH_SALE';

const ORDER_STATUSES: { value: OrderStatus; label: string; labelBn: string }[] = [
  { value: 'PENDING', label: 'Pending', labelBn: 'পেন্ডিং' },
  { value: 'CONFIRMED', label: 'Confirmed', labelBn: 'নিশ্চিত' },
  { value: 'SHIPPED', label: 'Shipped', labelBn: 'শিপড' },
  { value: 'DELIVERED', label: 'Delivered', labelBn: 'ডেলিভার্ড' },
  { value: 'CANCELLED', label: 'Cancelled', labelBn: 'বাতিল' },
];

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    isBangla,
    user,
    isAuthReady,
    isFirebaseLive,
    signInWithEmail,
    signInWithGoogle,
    signOut,
    adminStats,
    orders,
    isOrdersLoading,
    products,
    isProductsLoading,
    productsError,
    categories,
    flashSale,
    storeConfig,
    updateStoreConfig,
    adminCreateProduct,
    adminUpdateProduct,
    adminDeleteProduct,
    adminToggleProductFlag,
    adminUpdateOrderStatus,
    adminDeleteOrder,
    adminClearCancelledOrders,
    adminUpdateFlashSale,
    showToast,
  } = useStore();

  const hasAdminAccess = isAdminUser(user);

  // Inline Admin Sign-in form state
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard tabs & filters
  const prefersReducedMotion = useReducedMotion();
  const [tab, setTab] = useState<AdminTab>('PRODUCTS');
  const [hoveredAdminTab, setHoveredAdminTab] = useState<AdminTab | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');

  // Product Modals & Smart Importers (QCY Official + BD Store + Taobao)
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [taobaoImporterOpen, setTaobaoImporterOpen] = useState(false);
  const [bdImporterOpen, setBdImporterOpen] = useState(false);
  const [qcySyncOpen, setQcySyncOpen] = useState(false);
  const [syncInitialPreset, setSyncInitialPreset] =
    useState<MultiBrandPresetType | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [productSaveError, setProductSaveError] = useState<string | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  // Order Status & Cancelled Order Removal Modals
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('CONFIRMED');
  const [statusNote, setStatusNote] = useState('');
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [confirmClearCancelled, setConfirmClearCancelled] = useState(false);
  const [isDeletingOrders, setIsDeletingOrders] = useState(false);

  const cancelledOrderCount = useMemo(
    () => orders.filter((o) => o.status === 'CANCELLED').length,
    [orders]
  );

  // Flash Sale & MFS Settings
  const [saleTitle, setSaleTitle] = useState(flashSale.title);
  const [saleTitleBn, setSaleTitleBn] = useState(flashSale.titleBn);
  const [saleHours, setSaleHours] = useState('24');
  const [saleDesc, setSaleDesc] = useState(flashSale.discountDescription);

  const [bkashNum, setBkashNum] = useState(storeConfig.bkashReceiverNumber);
  const [nagadNum, setNagadNum] = useState(storeConfig.nagadReceiverNumber);
  const [bkashPct, setBkashPct] = useState(
    String((storeConfig.bkashCashoutRate * 100).toFixed(2))
  );
  const [nagadPct, setNagadPct] = useState(
    String((storeConfig.nagadCashoutRate * 100).toFixed(2))
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.sku?.toLowerCase().includes(q) ?? false) ||
        (p.searchKeywords?.some((kw) => kw.toLowerCase().includes(q)) ?? false)
    );
  }, [products, productQuery]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = !statusFilter || o.status === statusFilter;
      const matchQuery =
        !q ||
        o.orderId.toLowerCase().includes(q) ||
        o.shippingAddress.fullName.toLowerCase().includes(q) ||
        o.shippingAddress.phoneNumber.includes(q) ||
        (o.transactionId?.toLowerCase().includes(q) ?? false);
      return matchStatus && matchQuery;
    });
  }, [orders, statusFilter, orderQuery]);

  // 1. Auth Initializing State
  if (!isAuthReady) {
    return (
      <div className="flex min-h-[80dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#E8262B]" />
      </div>
    );
  }

  // 2. Unauthenticated -> Dark Glassmorphism Firebase Admin Sign-In Gate (Email/Password + Google)
  if (!user) {
    const handleAdminLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthLoading(true);
      setAuthError(null);
      const res = await signInWithEmail(adminEmailInput, adminPasswordInput);
      setAuthLoading(false);
      if (!res.ok) {
        setAuthError(res.error ?? 'Authentication failed');
      }
    };

    const handleGoogleAdminLogin = async () => {
      setGoogleLoading(true);
      setAuthError(null);
      const res = await signInWithGoogle();
      setGoogleLoading(false);
      if (!res.ok) {
        setAuthError(res.error ?? 'Google sign-in failed');
      }
    };

    return (
      <div className="relative flex min-h-[calc(100dvh-4rem)] items-center justify-center bg-white px-4 py-10 dark:bg-[#000000]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:block"
          style={{
            background:
              'radial-gradient(circle at 15% 90%, rgba(153,27,27,0.32), transparent 55%), radial-gradient(circle at 85% 15%, rgba(220,38,38,0.12), transparent 50%)',
          }}
        />
        <div className="glass-panel relative z-10 w-full max-w-md rounded-3xl p-6 sm:p-7">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-[#08080A] p-3 shadow-md">
            <img
              src="/assets/ic_mt_monogram.png"
              alt="Miles TECH"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="mt-4 text-center">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-bold text-[#B91C1C] dark:border-[#DC2626]/45 dark:bg-[#DC2626]/14 dark:text-zinc-100">
              <ShieldCheck className="h-3.5 w-3.5 text-[#DC2626]" />
              {isBangla ? 'সুরক্ষিত অ্যাডমিন কনসোল' : 'Protected Admin Console'}
            </span>
            <h1 className="mt-2.5 text-xl font-extrabold text-[var(--on-surface)]">
              {isBangla ? 'অ্যাডমিন সাইন ইন' : 'Admin Sign In'}
            </h1>
            <p className="mt-1 text-xs text-[var(--on-surface-variant)]">
              {isBangla
                ? 'শুধুমাত্র অনুমোদিত মাইলস টেক অ্যাডমিনের জন্য।'
                : 'Authorized Miles TECH administrator access only.'}
            </p>
          </div>

          {!isFirebaseLive && (
            <div className="mt-4 rounded-xl border border-[#DC2626]/35 bg-[#FEF2F2] p-3 text-xs text-[#991B1B] dark:border-[#DC2626]/40 dark:bg-[#DC2626]/12 dark:text-zinc-200">
              Missing <code>VITE_FIREBASE_*</code> environment variables. Add
              them in <code>.env</code> or Vercel Project Settings to connect
              Firebase Auth &amp; Firestore.
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-variant)]" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="Enter authorized admin email"
                  className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-variant)]" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] pr-11 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[var(--on-surface-variant)] hover:text-[#dc2626]"
                >
                  {showPass ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-center text-xs font-semibold text-[#FF5252]">
                {authError}
              </p>
            )}

            <MilesTechButton
              type="submit"
              fullWidth
              pill
              size="lg"
              isLoading={authLoading}
              disabled={!isFirebaseLive || googleLoading}
            >
              Sign In with Email
            </MilesTechButton>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-[var(--on-surface-variant)]">
            <span className="h-px flex-1 bg-[var(--border)]" />
            <span>or</span>
            <span className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <MilesTechButton
            type="button"
            variant="outlined"
            fullWidth
            pill
            isLoading={googleLoading}
            disabled={!isFirebaseLive || authLoading}
            onClick={handleGoogleAdminLogin}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <GoogleLogoIcon className="h-3.5 w-3.5" />
            </span>
            <span>Continue with Google</span>
          </MilesTechButton>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 w-full cursor-pointer text-center text-xs font-medium text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
          >
            ← Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  // 3. Authenticated as Non-Admin -> Strict Unauthorized Access Gate (never renders admin controls or data)
  if (!hasAdminAccess) {
    return (
      <div className="flex min-h-[75dvh] items-center justify-center px-4">
        <div className="glass-panel max-w-md rounded-3xl p-7 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#dc2626]/40 bg-[#dc2626]/15 text-[#dc2626]">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-[var(--on-surface)]">
            {isBangla ? 'অনুমতি নেই' : 'Unauthorized Access'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--on-surface-variant)]">
            {isBangla ? (
              <>
                আপনি{' '}
                <strong className="text-[var(--on-surface)]">{user.email}</strong>{' '}
                দিয়ে সাইন ইন করেছেন, যার মাইলস টেক অ্যাডমিন অনুমতি নেই।
              </>
            ) : (
              <>
                You are signed in as{' '}
                <strong className="text-[var(--on-surface)]">{user.email}</strong>,
                which does not have administrator permissions for Miles TECH.
              </>
            )}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <MilesTechButton
              variant="outlined"
              fullWidth
              onClick={() => navigate('/')}
            >
              {isBangla ? 'স্টোরে ফিরে যান' : 'Return to Store'}
            </MilesTechButton>
            <MilesTechButton
              fullWidth
              onClick={async () => {
                await signOut();
              }}
            >
              <LogOut className="h-4 w-4" />
              <span>{isBangla ? 'সাইন আউট' : 'Sign Out'}</span>
            </MilesTechButton>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authorized Admin Console (`milestechofficial@gmail.com`)
  return (
    <div className="min-h-[100dvh] pb-16">
      {/* Studio Admin Console Header (scrolls naturally under Mobile Brand Header; sticky on Desktop) */}
      <header className="z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-xl md:sticky md:top-16 dark:border-white/10 dark:bg-[#000000]/92">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Back"
                onClick={() => navigate('/')}
                className="h-9 w-9 rounded-full border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#CBD5E1] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-black tracking-tight text-[#09090B] dark:text-white">
                    {isBangla ? 'মাইলস টেক অ্যাডমিন' : 'Miles TECH Admin'}
                  </h1>
                  <Badge className="h-6 gap-1.5 rounded-full bg-[#DC2626] px-2.5 text-xs font-bold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    {isBangla ? 'লাইভ ফায়ারস্টোর' : 'Live Sync'}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-zinc-400">
                  {user.email} •{' '}
                  {formatNumberLocalized(products.length, isBangla)}{' '}
                  {isBangla ? 'পণ্য' : 'products'} •{' '}
                  {formatNumberLocalized(orders.length, isBangla)}{' '}
                  {isBangla ? 'অর্ডার' : 'orders'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <MilesTechButton
                variant="outlined"
                size="sm"
                pill
                onClick={() => {
                  setSyncInitialPreset('earbuds_16plus');
                  setQcySyncOpen(true);
                }}
              >
                <Layers className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <span>
                  {isBangla
                    ? 'মাল্টি-ব্র্যান্ড ইয়ারবাড (১৭)'
                    : 'Multi-Brand Earbuds (17)'}
                </span>
              </MilesTechButton>
              <MilesTechButton
                variant="outlined"
                size="sm"
                pill
                onClick={() => {
                  setSyncInitialPreset(null);
                  setQcySyncOpen(true);
                }}
              >
                <Headphones className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <span>
                  {isBangla ? 'QCY ইয়ারবাড সিঙ্ক' : 'Sync All QCY Earbuds'}
                </span>
              </MilesTechButton>
              <MilesTechButton
                variant="outlined"
                size="sm"
                pill
                onClick={() => setBdImporterOpen(true)}
              >
                <Globe className="h-4 w-4" />
                <span>{isBangla ? 'BD স্টোর ইমপোর্ট' : 'BD Store Import'}</span>
              </MilesTechButton>
              <MilesTechButton
                variant="outlined"
                size="sm"
                pill
                onClick={() => setTaobaoImporterOpen(true)}
              >
                <ArrowDownToLine className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <span>
                  {isBangla
                    ? 'তাওবাও ক্যাটালগ (৩৮+)'
                    : 'Taobao Catalog (38+)'}
                </span>
              </MilesTechButton>
              <MilesTechButton
                size="sm"
                pill
                onClick={() => {
                  setEditingProduct(null);
                  setProductSaveError(null);
                  setProductModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>{isBangla ? 'পণ্য যোগ করুন' : 'Add Product'}</span>
              </MilesTechButton>
              <Button
                type="button"
                variant="outline"
                size="icon"
                title={isBangla ? 'সাইন আউট' : 'Sign Out'}
                onClick={() => signOut()}
                className="h-9 w-9 rounded-full border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:text-[#E8262B]"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Admin Tabs with Cursor-Hover Pill + Gliding Crimson Underline */}
          <LayoutGroup id="mt-admin-tabs">
            <Tabs
              value={tab}
              onValueChange={(v) => setTab(v as AdminTab)}
              className="gap-0"
            >
              <TabsList
                variant="line"
                onMouseLeave={() => setHoveredAdminTab(null)}
                onPointerLeave={() => setHoveredAdminTab(null)}
                className="no-scrollbar h-auto w-full justify-start gap-1 overflow-x-auto bg-transparent p-0"
              >
                {(
                  [
                    {
                      id: 'PRODUCTS',
                      label: isBangla
                        ? `পণ্যসমূহ (${formatNumberLocalized(products.length, true)})`
                        : `Products (${products.length})`,
                    },
                    {
                      id: 'ORDERS',
                      label: isBangla
                        ? `অর্ডারসমূহ (${formatNumberLocalized(orders.length, true)})`
                        : `Orders (${orders.length})`,
                    },
                    {
                      id: 'PROMO_CODES',
                      label: isBangla ? 'প্রোমো কোড' : 'Promo Codes',
                    },
                    {
                      id: 'OVERVIEW',
                      label: isBangla ? 'ওভারভিউ' : 'Overview',
                    },
                    {
                      id: 'FLASH_SALE',
                      label: isBangla ? 'ফ্ল্যাশ সেল ও MFS' : 'Flash Sale & MFS',
                    },
                  ] as { id: AdminTab; label: string }[]
                ).map((t) => {
                  const isActive = tab === t.id;
                  const isHovered = hoveredAdminTab === t.id && !isActive;
                  return (
                    <TabsTrigger
                      key={t.id}
                      value={t.id}
                      onMouseEnter={() => setHoveredAdminTab(t.id)}
                      onPointerEnter={() => setHoveredAdminTab(t.id)}
                      className={`relative h-auto flex-none shrink-0 cursor-pointer rounded-none border-0 bg-transparent px-4 py-2.5 text-xs font-bold shadow-none after:hidden ${
                        isActive
                          ? 'text-[#DC2626] dark:text-[#E8262B]'
                          : 'text-[#64748B] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white'
                      }`}
                    >
                      {isHovered && !prefersReducedMotion && (
                        <motion.span
                          layoutId="mt-admin-tab-hover"
                          transition={MT_SPRING_HOVER}
                          className="pointer-events-none absolute inset-x-1 inset-y-1 rounded-lg bg-[#F8FAFC] dark:bg-[#141419]"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="mt-admin-tab-underline"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.01 }
                              : MT_SPRING_SWITCH
                          }
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                        />
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          </LayoutGroup>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-5 md:px-6">
        <AnimatePresence mode="wait">
        {/* ================= PRODUCTS MANAGER TAB ================= */}
        {tab === 'PRODUCTS' && (
          <motion.div
            key="admin-tab-products"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: MT_EASE_OUT }}
            className="space-y-4"
          >
            {(!isFirebaseLive || productsError) && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#DC2626]/50 bg-[#FEF2F2] p-4 text-xs text-[#991B1B] dark:border-[#E8262B]/55 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <div>
                  <p className="font-bold text-[#09090B] dark:text-white">
                    {!isFirebaseLive
                      ? 'Cloud Firestore Not Configured in This Build'
                      : `Firestore Sync Issue (${firebaseProjectId || 'miles-tech-123'})`}
                  </p>
                  <p className="mt-0.5">
                    {!isFirebaseLive
                      ? `Missing environment variables: ${missingFirebaseEnvKeys.join(', ')}. Add them in Vercel / .env and redeploy.`
                      : productsError}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-variant)]" />
                <Input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder={
                    isBangla
                      ? 'নাম, ব্র্যান্ড বা ক্যাটাগরি দিয়ে ফায়ারস্টোর পণ্য খুঁজুন...'
                      : 'Search Firestore products by title, brand, or category...'
                  }
                  className="h-11 w-full rounded-xl border-[var(--border)] bg-[var(--surface)] pr-4 pl-10 text-sm text-[var(--on-surface)] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20"
                />
              </div>
              <span className="text-xs text-[var(--on-surface-variant)]">
                {isBangla
                  ? `রিয়েল-টাইম সিঙ্ক সক্রিয় • ${formatNumberLocalized(filteredProducts.length, true)}টি পণ্য`
                  : `Real-time sync active • ${filteredProducts.length} product(s)`}
              </span>
            </div>

            {isProductsLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-7 w-7 animate-spin text-[#E8262B]" />
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="glass-panel flex flex-col items-center rounded-3xl p-10 text-center">
                <Package className="h-12 w-12 text-[#E8262B]" />
                <h2 className="mt-3 text-base font-bold text-[var(--on-surface)]">
                  {isBangla
                    ? 'ক্লাউড ফায়ারস্টোরে এখনো কোনো পণ্য নেই'
                    : 'No products in Cloud Firestore yet'}
                </h2>
                <p className="mt-1 max-w-sm text-xs text-[var(--on-surface-variant)]">
                  {isBangla
                    ? 'আপনার প্রথম মাইলস টেক পণ্য এখনই প্রকাশ করুন। এটি সাথে সাথে স্টোরফ্রন্ট, সার্চ এবং দারাজ-স্টাইল সর্টে দেখা যাবে।'
                    : 'Publish your first Miles TECH product now. It will instantly appear across the storefront, search, and Daraz-style sort.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <MilesTechButton
                    variant="outlined"
                    onClick={() => {
                      setSyncInitialPreset('earbuds_16plus');
                      setQcySyncOpen(true);
                    }}
                  >
                    <Layers className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                    <span>
                      {isBangla
                        ? 'মাল্টি-ব্র্যান্ড ইয়ারবাড (১৭)'
                        : 'Load Multi-Brand Earbuds (17)'}
                    </span>
                  </MilesTechButton>
                  <MilesTechButton
                    variant="outlined"
                    onClick={() => {
                      setSyncInitialPreset(null);
                      setQcySyncOpen(true);
                    }}
                  >
                    <Headphones className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                    <span>
                      {isBangla ? 'QCY অফিসিয়াল সিঙ্ক' : 'Sync All QCY Earbuds'}
                    </span>
                  </MilesTechButton>
                  <MilesTechButton
                    variant="outlined"
                    onClick={() => setBdImporterOpen(true)}
                  >
                    <Globe className="h-4 w-4" />
                    <span>
                      {isBangla ? 'BD স্টোর ইমপোর্টার' : 'BD Store Import'}
                    </span>
                  </MilesTechButton>
                  <MilesTechButton
                    variant="outlined"
                    onClick={() => setTaobaoImporterOpen(true)}
                  >
                    <ArrowDownToLine className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                    <span>
                      {isBangla
                        ? 'তাওবাও ক্যাটালগ লোডার (৩৮+)'
                        : 'Taobao Catalog Loader (38+)'}
                    </span>
                  </MilesTechButton>
                  <MilesTechButton
                    onClick={() => {
                      setEditingProduct(null);
                      setProductSaveError(null);
                      setProductModalOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {isBangla ? 'প্রথম পণ্য যোগ করুন' : 'Add First Product'}
                    </span>
                  </MilesTechButton>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {filteredProducts.map((product) => {
                  const totalStock = getProductTotalStock(product);
                  const adminPricing = computeAdminPricingSummary({
                    basePrice: product.basePrice,
                    minPrice: product.minPrice,
                    mainPrice: product.mainPrice,
                    maxPrice: product.maxPrice,
                    variants: product.variants,
                  });
                  return (
                    <div
                      key={product.id}
                      className="glass-panel rounded-2xl p-4 transition hover:border-[#E8262B]/40"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="product-image-well flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl p-2">
                          <TransparentProductImage
                            src={
                              product.imageUrl ||
                              product.images[0] ||
                              '/assets/placeholder.png'
                            }
                            alt={product.title}
                            className="h-full w-full rounded-lg object-contain"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-bold text-[var(--on-surface)]">
                                {product.title}
                              </h3>
                              <p className="text-xs text-[var(--on-surface-variant)]">
                                {product.brand} • {product.categoryName} •{' '}
                                {product.variants.length} variant(s)
                                {product.sku ? (
                                  <span className="font-mono-tech ml-1.5 rounded border border-[var(--border)] bg-[var(--surface-variant)] px-1.5 py-0.5 text-xs text-[var(--on-surface-variant)]">
                                    {product.sku}
                                  </span>
                                ) : null}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                aria-label="Edit Product"
                                onClick={() => {
                                  setEditingProduct(product);
                                  setProductSaveError(null);
                                  setProductModalOpen(true);
                                }}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface)] hover:border-[#E8262B] hover:text-[#E8262B]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete Product"
                                onClick={() => setDeletingProduct(product)}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface-variant)] hover:border-[#E8262B] hover:bg-[#E8262B]/15 hover:text-[#E8262B]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-2 flex flex-wrap items-baseline gap-2">
                            <span className="font-mono-tech text-base font-extrabold text-[#DC2626] dark:text-[#E8262B]">
                              {formatPrice(adminPricing.maxPrice, isBangla)}
                            </span>
                            {product.originalPrice &&
                              product.originalPrice > adminPricing.maxPrice && (
                                <span className="font-mono-tech text-xs text-[var(--on-surface-variant)] line-through">
                                  {formatPrice(product.originalPrice, isBangla)}
                                </span>
                              )}
                            {product.discountPercent > 0 && (
                              <span className="rounded-md bg-[#dc2626] px-1.5 py-0.5 text-xs font-bold text-white">
                                -{formatNumberLocalized(product.discountPercent, isBangla)}%
                              </span>
                            )}
                            <span className="text-xs font-medium text-[var(--on-surface-variant)]">
                              • {isBangla ? 'স্টক:' : 'Stock:'}{' '}
                              {formatNumberLocalized(totalStock, isBangla)}
                            </span>
                          </div>

                          {/* Admin-Only Pricing & Exact Profit Transparency Row */}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                              {isBangla ? 'সর্বনিম্ন:' : 'Min:'}{' '}
                              <strong className="font-mono-tech text-[#09090B] dark:text-white">
                                {adminPricing.minPrice != null
                                  ? formatPrice(adminPricing.minPrice, isBangla)
                                  : '—'}
                              </strong>
                            </span>
                            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                              {isBangla ? 'মূল:' : 'Main:'}{' '}
                              <strong className="font-mono-tech text-[#09090B] dark:text-white">
                                {formatPrice(adminPricing.mainPrice, isBangla)}
                              </strong>
                            </span>
                            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                              {isBangla ? 'সর্বোচ্চ:' : 'Max:'}{' '}
                              <strong className="font-mono-tech text-[#09090B] dark:text-white">
                                {formatPrice(adminPricing.maxPrice, isBangla)}
                              </strong>
                            </span>
                            {adminPricing.hasCostData &&
                              adminPricing.profitAmount != null && (
                                <span className="rounded-md border border-[#DC2626]/35 bg-[#FEF2F2] px-2 py-0.5 font-bold text-[#991B1B] dark:border-[#E8262B]/45 dark:bg-[#DC2626]/14 dark:text-white">
                                  {isBangla ? 'লাভ:' : 'Profit:'}{' '}
                                  <span className="font-mono-tech">
                                    {adminPricing.profitAmount >= 0 ? '+' : ''}
                                    {formatPrice(
                                      adminPricing.profitAmount,
                                      isBangla
                                    )}{' '}
                                    (
                                    {formatNumberLocalized(
                                      adminPricing.profitPercent ?? 0,
                                      isBangla
                                    )}
                                    %)
                                  </span>
                                </span>
                              )}
                          </div>
                        </div>
                      </div>

                      {/* Instant Real-time Firestore Flag Toggles */}
                      <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-[var(--glass-item-border)] pt-3 sm:grid-cols-4">
                        {[
                          {
                            flag: 'inStock' as const,
                            label: isBangla ? 'স্টকে আছে' : 'In Stock',
                            active: product.inStock,
                            icon: CheckCircle2,
                          },
                          {
                            flag: 'isFlashSale' as const,
                            label: isBangla ? 'ফ্ল্যাশ সেল' : 'Flash Sale',
                            active: product.isFlashSale,
                            icon: Zap,
                          },
                          {
                            flag: 'isBestSeller' as const,
                            label: isBangla ? 'বেস্ট সেলার' : 'Best Seller',
                            active: product.isBestSeller,
                            icon: Flame,
                          },
                          {
                            flag: 'isNewArrival' as const,
                            label: isBangla ? 'নতুন সংযোজন' : 'New Arrival',
                            active: product.isNewArrival,
                            icon: Sparkles,
                          },
                        ].map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.flag}
                              type="button"
                              onClick={() =>
                                adminToggleProductFlag(
                                  product.id,
                                  item.flag,
                                  !item.active
                                )
                              }
                              className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-bold transition active:scale-95 ${
                                item.active
                                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B]/75 dark:bg-[#DC2626]/18 dark:text-white'
                                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:border-white/25 dark:hover:text-zinc-200'
                              }`}
                            >
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  item.active
                                    ? 'text-white dark:text-[#dc2626]'
                                    : ''
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {/* ================= ORDERS MANAGER TAB ================= */}
        {tab === 'ORDERS' && (
          <motion.div
            key="admin-tab-orders"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: MT_EASE_OUT }}
            className="space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-variant)]" />
                <Input
                  type="search"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder={
                    isBangla
                      ? 'অর্ডার আইডি, গ্রাহকের নাম, ফোন বা TrxID দিয়ে খুঁজুন...'
                      : 'Search by Order ID, customer name, phone, or TrxID...'
                  }
                  className="h-11 w-full rounded-xl border-[var(--border)] bg-[var(--surface)] pr-4 pl-10 text-sm text-[var(--on-surface)] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20"
                />
              </div>

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setStatusFilter(null)}
                  className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                    statusFilter === null
                      ? 'border-[#DC2626] bg-[#DC2626] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:bg-[#141419]'
                  }`}
                >
                  {isBangla
                    ? `সব (${formatNumberLocalized(orders.length, true)})`
                    : `All (${orders.length})`}
                </button>
                {ORDER_STATUSES.map((st) => {
                  const count = orders.filter((o) => o.status === st.value).length;
                  return (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => setStatusFilter(st.value)}
                      className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                        statusFilter === st.value
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:bg-[#141419]'
                      }`}
                    >
                      {isBangla ? st.labelBn : st.label}
                      {count > 0
                        ? ` (${formatNumberLocalized(count, isBangla)})`
                        : ''}
                    </button>
                  );
                })}
                {cancelledOrderCount > 0 && statusFilter !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearCancelled(true)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#b91c1c]/50 bg-[#b91c1c]/10 px-3 py-1.5 text-xs font-bold text-[#b91c1c] transition-colors hover:bg-[#b91c1c] hover:text-white dark:border-[#dc2626]/55 dark:bg-[#dc2626]/14 dark:text-[#fca5a5] dark:hover:bg-[#dc2626] dark:hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {isBangla
                        ? `বাতিল মুছুন (${formatNumberLocalized(cancelledOrderCount, true)})`
                        : `Clear Cancelled (${cancelledOrderCount})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Dedicated Bulk Clear Banner when Cancelled Filter is Active */}
            {statusFilter === 'CANCELLED' && cancelledOrderCount > 0 && (
              <div className="bento-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[#dc2626]/35 px-4 py-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#b91c1c]/15 text-[#b91c1c] dark:text-[#f87171]">
                    <Trash2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-bold text-[var(--on-surface)]">
                      {isBangla
                        ? `${formatNumberLocalized(cancelledOrderCount, true)}টি বাতিল অর্ডার`
                        : `${cancelledOrderCount} Cancelled Order${cancelledOrderCount === 1 ? '' : 's'}`}
                    </p>
                    <p className="text-xs text-[var(--on-surface-variant)]">
                      {isBangla
                        ? 'নিচ থেকে আলাদাভাবে বাতিল অর্ডার মুছুন অথবা সব বাতিল অর্ডার একসাথে ক্লাউড ফায়ারস্টোর থেকে মুছুন।'
                        : 'Remove individual cancelled orders below or clear all of them from Cloud Firestore.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmClearCancelled(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#991b1b] bg-[#b91c1c] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#991b1b] dark:border-[#dc2626] dark:bg-[#dc2626] dark:hover:bg-[#b91c1c]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {isBangla
                      ? `সব বাতিল অর্ডার মুছুন (${formatNumberLocalized(cancelledOrderCount, true)})`
                      : `Clear Cancelled Orders (${cancelledOrderCount})`}
                  </span>
                </button>
              </div>
            )}

            {isOrdersLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-7 w-7 animate-spin text-[#E8262B]" />
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="glass-panel rounded-3xl p-10 text-center text-sm text-[var(--on-surface-variant)]">
                {isBangla
                  ? 'নির্বাচিত ফিল্টারে ফায়ারস্টোরে কোনো অর্ডার পাওয়া যায়নি।'
                  : 'No orders found in Firestore matching the selected filter.'}
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredOrders.map((order) => {
                  const isBkash = order.paymentMethod === 'BKASH';
                  const isNagad = order.paymentMethod === 'NAGAD';
                  const mfsColor = isBkash ? '#E2136E' : '#F7941D';

                  return (
                    <div
                      key={order.orderId}
                      className="glass-panel rounded-2xl p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech text-sm font-bold text-[var(--on-surface)]">
                            {order.orderId}
                          </span>
                          <span className="text-xs text-[var(--on-surface-variant)]">
                            • {formatDateTime(order.createdAtMillis)}
                          </span>
                        </div>
                        <OrderStatusBadge
                          status={order.status}
                          isBangla={isBangla}
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                        <div className="space-y-1 text-[var(--on-surface-variant)]">
                          <p>
                            Customer:{' '}
                            <strong className="text-[var(--on-surface)]">
                              {order.shippingAddress.fullName}
                            </strong>{' '}
                            ({order.shippingAddress.phoneNumber})
                          </p>
                          <p>
                            Address: {order.shippingAddress.streetAddress}
                            {order.shippingAddress.upazilaThana
                              ? `, ${order.shippingAddress.upazilaThana}`
                              : ''}
                            , {order.shippingAddress.district},{' '}
                            {order.shippingAddress.division}
                          </p>
                          <p>
                            Items:{' '}
                            <span className="text-[var(--on-surface)]">
                              {order.items
                                .map(
                                  (i) =>
                                    `${i.title} (${i.variantName}) ×${i.quantity}`
                                )
                                .join(', ')}
                            </span>
                          </p>
                        </div>

                        {/* Payment & bKash/Nagad Cashout Verification Card */}
                        <div
                          style={{
                            borderColor:
                              isBkash || isNagad
                                ? `${mfsColor}55`
                                : 'var(--glass-item-border)',
                            backgroundColor:
                              isBkash || isNagad
                                ? `${mfsColor}12`
                                : 'var(--glass-item-bg)',
                          }}
                          className="rounded-xl border p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {(isBkash || isNagad) && (
                                <img
                                  src={
                                    isBkash
                                      ? '/assets/ic_bkash.png'
                                      : '/assets/ic_nagad.png'
                                  }
                                  alt={order.paymentMethod}
                                  className="h-5 w-5 rounded-full bg-white object-contain p-0.5"
                                />
                              )}
                              <span
                                style={{
                                  color:
                                    isBkash || isNagad
                                      ? mfsColor
                                      : '#00C853',
                                }}
                                className="font-bold"
                              >
                                {isBkash
                                  ? 'bKash Manual Send Money'
                                  : isNagad
                                    ? 'Nagad Manual Send Money'
                                    : 'Cash on Delivery (COD)'}
                              </span>
                            </div>
                            <span className="font-bold text-[#E8262B]">
                              {formatPrice(order.totalAmount)}
                            </span>
                          </div>

                          {(isBkash || isNagad) && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                              <span>
                                Sender:{' '}
                                <strong className="font-mono-tech text-[var(--on-surface)]">
                                  {order.senderNumber || 'N/A'}
                                </strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!order.transactionId) return;
                                  navigator.clipboard?.writeText(
                                    order.transactionId
                                  );
                                  showToast(`Copied TrxID: ${order.transactionId}`);
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 font-mono-tech font-bold text-[#E8262B]"
                              >
                                <span>TrxID: {order.transactionId || 'N/A'}</span>
                                <Copy className="h-3 w-3" />
                              </button>
                              <span>
                                Cashout Fee:{' '}
                                <strong style={{ color: mfsColor }}>
                                  {formatPrice(order.cashoutCharge)}
                                  {order.cashoutRate > 0
                                    ? ` (${formatCashoutRatePercent(order.cashoutRate)})`
                                    : ''}
                                </strong>
                              </span>
                            </div>
                          )}

                          <div className="mt-1.5 text-xs text-[var(--on-surface-variant)]">
                            Subtotal {formatPrice(order.subtotal)}
                            {order.discountAmount > 0
                              ? ` • Discount -${formatPrice(order.discountAmount)}`
                              : ''}{' '}
                            • Delivery{' '}
                            {order.deliveryFee === 0
                              ? 'FREE'
                              : formatPrice(order.deliveryFee)}
                          </div>
                        </div>
                      </div>

                      {/* Quick Inline Status Controls + Detailed Modal */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--glass-item-border)] pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ORDER_STATUSES.map((st) => {
                            const active = order.status === st.value;
                            return (
                              <button
                                key={st.value}
                                type="button"
                                disabled={active}
                                onClick={() =>
                                  adminUpdateOrderStatus(
                                    order.orderId,
                                    st.value
                                  )
                                }
                                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition disabled:cursor-default ${
                                  active
                                    ? 'border-[#E8262B] bg-[#E8262B] text-white'
                                    : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface-variant)] hover:border-[#E8262B]/60 hover:text-[var(--on-surface)]'
                                }`}
                              >
                                {isBangla ? st.labelBn : st.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2">
                          {order.status === 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => setDeletingOrder(order)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[#b91c1c]/50 bg-[#b91c1c]/10 px-3 text-xs font-bold text-[#b91c1c] transition-colors hover:bg-[#b91c1c] hover:text-white dark:border-[#dc2626]/55 dark:bg-[#dc2626]/15 dark:text-[#fca5a5] dark:hover:bg-[#dc2626] dark:hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>
                                {isBangla ? 'অর্ডার মুছুন' : 'Delete Order'}
                              </span>
                            </button>
                          )}
                          <MilesTechButton
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSelectedOrder(order);
                              setNextStatus(order.status);
                              setStatusNote('');
                            }}
                          >
                            {isBangla ? 'স্ট্যাটাস + নোট' : 'Status + Note'}
                          </MilesTechButton>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {/* ================= OVERVIEW TAB ================= */}
        {tab === 'OVERVIEW' && (
          <motion.div
            key="admin-tab-overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: MT_EASE_OUT }}
            className="space-y-5"
          >
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {[
                {
                  title: isBangla ? 'মোট আয়' : 'Total Revenue',
                  value: formatPrice(adminStats.totalRevenueBDT, isBangla),
                  icon: CreditCard,
                  accent: true,
                },
                {
                  title: isBangla ? 'মোট অর্ডার' : 'Total Orders',
                  value: formatNumberLocalized(adminStats.totalOrders, isBangla),
                  icon: ShoppingBag,
                  accent: false,
                },
                {
                  title: isBangla ? 'পেন্ডিং / নিশ্চিত' : 'Pending / Confirmed',
                  value: formatNumberLocalized(adminStats.pendingOrders, isBangla),
                  icon: AlertTriangle,
                  accent: false,
                },
                {
                  title: isBangla ? 'স্টক কম / শেষ' : 'Low / Out of Stock',
                  value: formatNumberLocalized(adminStats.lowStockCount, isBangla),
                  icon: Package,
                  accent: true,
                },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <Card
                    key={kpi.title}
                    className="glass-panel gap-0 rounded-2xl p-4 ring-0"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--on-surface-variant)]">
                        {kpi.title}
                      </span>
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                          kpi.accent
                            ? 'border-[#dc2626]/40 bg-[#dc2626]/12 text-[#dc2626]'
                            : 'border-[var(--border)] bg-[var(--surface-variant)] text-[var(--on-surface)]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="mt-3 text-xl font-extrabold text-[var(--on-surface)]">
                      {kpi.value}
                    </div>
                  </Card>
                );
              })}
            </div>

            <Card className="glass-panel gap-0 rounded-2xl p-5 ring-0">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--on-surface)]">
                <CheckCircle2 className="h-5 w-5 text-[#dc2626]" />
                <span>
                  {isBangla
                    ? 'লাইভ ফায়ারবেস আর্কিটেকচার স্ট্যাটাস'
                    : 'Live Firebase Architecture Status'}
                </span>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs text-[var(--on-surface-variant)]">
                <li>
                  • Firebase Auth Guard: Strictly restricted to{' '}
                  <strong className="text-[var(--on-surface)]">
                    {ADMIN_EMAIL}
                  </strong>
                </li>
                <li>
                  • Cloud Firestore Live Listeners: <code>products</code> (
                  {products.length} docs), <code>orders</code> ({orders.length}{' '}
                  docs), <code>flash_sales/current</code>,{' '}
                  <code>appConfig/payment</code>
                </li>
                <li>
                  • Manual MFS Cashout Math: bKash{' '}
                  {formatCashoutRatePercent(storeConfig.bkashCashoutRate)} (
                  {storeConfig.bkashReceiverNumber}) • Nagad{' '}
                  {formatCashoutRatePercent(storeConfig.nagadCashoutRate)} (
                  {storeConfig.nagadReceiverNumber})
                </li>
              </ul>
            </Card>
          </motion.div>
        )}

        {/* ================= FLASH SALE & MFS TAB ================= */}
        {tab === 'FLASH_SALE' && (
          <motion.div
            key="admin-tab-flash"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: MT_EASE_OUT }}
            className="grid grid-cols-1 gap-5 lg:grid-cols-2"
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminUpdateFlashSale(
                  saleTitle,
                  saleTitleBn,
                  Number(saleHours) || 24,
                  saleDesc
                );
              }}
              className="glass-panel space-y-4 rounded-2xl p-5"
            >
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-[#E8262B]" />
                <h2 className="text-base font-bold text-[var(--on-surface)]">
                  {isBangla
                    ? 'ফ্ল্যাশ সেল কাউন্টডাউন (ফায়ারস্টোর)'
                    : 'Flash Sale Countdown (Firestore)'}
                </h2>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                  Sale Title (English)
                </label>
                <input
                  type="text"
                  value={saleTitle}
                  onChange={(e) => setSaleTitle(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                  Sale Title (Bangla)
                </label>
                <input
                  type="text"
                  value={saleTitleBn}
                  onChange={(e) => setSaleTitleBn(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                    Duration (Hours)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={saleHours}
                    onChange={(e) => setSaleHours(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                    Promo Badge
                  </label>
                  <input
                    type="text"
                    value={saleDesc}
                    onChange={(e) => setSaleDesc(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
                  />
                </div>
              </div>
              <MilesTechButton type="submit" fullWidth>
                {isBangla
                  ? 'ফ্ল্যাশ সেল ফায়ারস্টোরে সংরক্ষণ করুন'
                  : 'Save Flash Sale to Firestore'}
              </MilesTechButton>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updateStoreConfig({
                  bkashReceiverNumber: bkashNum.trim() || '01757415576',
                  nagadReceiverNumber: nagadNum.trim() || '01757415576',
                  bkashCashoutRate: Math.max(
                    0,
                    (Number(bkashPct) || 1.85) / 100
                  ),
                  nagadCashoutRate: Math.max(
                    0,
                    (Number(nagadPct) || 1.45) / 100
                  ),
                });
              }}
              className="glass-panel space-y-4 rounded-2xl p-5"
            >
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#E2136E]" />
                <h2 className="text-base font-bold text-[var(--on-surface)]">
                  {isBangla
                    ? 'বিকাশ ও নগদ কনফিগ (appConfig/payment)'
                    : 'bKash & Nagad Config (appConfig/payment)'}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                    bKash Personal Number
                  </label>
                  <input
                    type="tel"
                    value={bkashNum}
                    onChange={(e) => setBkashNum(e.target.value)}
                    className="font-mono-tech h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E2136E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                    bKash Cashout Fee (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={bkashPct}
                    onChange={(e) => setBkashPct(e.target.value)}
                    className="font-mono-tech h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E2136E]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                    Nagad Personal Number
                  </label>
                  <input
                    type="tel"
                    value={nagadNum}
                    onChange={(e) => setNagadNum(e.target.value)}
                    className="font-mono-tech h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#F7941D]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                    Nagad Cashout Fee (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={nagadPct}
                    onChange={(e) => setNagadPct(e.target.value)}
                    className="font-mono-tech h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#F7941D]"
                  />
                </div>
              </div>
              <MilesTechButton type="submit" variant="secondary" fullWidth>
                {isBangla
                  ? 'পেমেন্ট কনফিগ ফায়ারস্টোরে সংরক্ষণ করুন'
                  : 'Save Payment Config to Firestore'}
              </MilesTechButton>
            </form>
          </motion.div>
        )}

        {/* ================= PROMO CODES MANAGER TAB ================= */}
        {tab === 'PROMO_CODES' && (
          <motion.div
            key="admin-tab-promo-codes"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: MT_EASE_OUT }}
          >
            <PromoCodesPanel />
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* Add / Edit Product Glass Sheet */}
      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        categories={categories}
        isSaving={isSavingProduct}
        saveError={productSaveError}
        onSave={async (payload) => {
          setIsSavingProduct(true);
          setProductSaveError(null);
          const res = editingProduct
            ? await adminUpdateProduct(editingProduct.id, payload)
            : await adminCreateProduct(payload);
          setIsSavingProduct(false);
          if (res.ok) {
            setProductQuery('');
            setProductModalOpen(false);
            setEditingProduct(null);
            setProductSaveError(null);
          } else {
            setProductSaveError(
              res.error ?? 'Failed to save product to Cloud Firestore.'
            );
          }
        }}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
          setProductSaveError(null);
        }}
      />

      {/* Delete Product Confirmation Dialog */}
      <GlassModal
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        variant="dialog"
        title="Delete Product?"
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          Permanently delete{' '}
          <strong className="text-[var(--on-surface)]">
            {deletingProduct?.title}
          </strong>{' '}
          from Cloud Firestore? It will disappear from the storefront
          immediately.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <MilesTechButton
            variant="ghost"
            onClick={() => setDeletingProduct(null)}
          >
            Cancel
          </MilesTechButton>
          <MilesTechButton
            onClick={async () => {
              if (deletingProduct) {
                await adminDeleteProduct(deletingProduct.id);
              }
              setDeletingProduct(null);
            }}
          >
            Delete Permanently
          </MilesTechButton>
        </div>
      </GlassModal>

      {/* Delete Single Cancelled Order Confirmation */}
      <GlassModal
        open={Boolean(deletingOrder)}
        onClose={() => !isDeletingOrders && setDeletingOrder(null)}
        variant="dialog"
        title="Remove Cancelled Order?"
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          Permanently remove cancelled order{' '}
          <strong className="font-mono-tech text-[var(--on-surface)]">
            {deletingOrder?.orderId}
          </strong>{' '}
          from Cloud Firestore?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <MilesTechButton
            variant="ghost"
            disabled={isDeletingOrders}
            onClick={() => setDeletingOrder(null)}
          >
            Cancel
          </MilesTechButton>
          <MilesTechButton
            isLoading={isDeletingOrders}
            onClick={async () => {
              if (!deletingOrder) return;
              setIsDeletingOrders(true);
              await adminDeleteOrder(deletingOrder.orderId);
              setIsDeletingOrders(false);
              setDeletingOrder(null);
            }}
          >
            Remove Order
          </MilesTechButton>
        </div>
      </GlassModal>

      {/* Bulk Clear All Cancelled Orders Confirmation */}
      <GlassModal
        open={confirmClearCancelled}
        onClose={() => !isDeletingOrders && setConfirmClearCancelled(false)}
        variant="dialog"
        title={`Clear ${cancelledOrderCount} Cancelled Order(s)?`}
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          Permanently delete all{' '}
          <strong className="text-[var(--on-surface)]">
            {cancelledOrderCount} cancelled order(s)
          </strong>{' '}
          from Cloud Firestore? Active, confirmed, shipped, and delivered orders
          will not be affected.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <MilesTechButton
            variant="ghost"
            disabled={isDeletingOrders}
            onClick={() => setConfirmClearCancelled(false)}
          >
            Cancel
          </MilesTechButton>
          <MilesTechButton
            isLoading={isDeletingOrders}
            onClick={async () => {
              setIsDeletingOrders(true);
              await adminClearCancelledOrders();
              setIsDeletingOrders(false);
              setConfirmClearCancelled(false);
            }}
          >
            Clear All Cancelled
          </MilesTechButton>
        </div>
      </GlassModal>

      {/* Order Status + Timeline Note Glass Sheet */}
      <GlassModal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        variant="sheet"
        title={`Update Order ${selectedOrder?.orderId ?? ''}`}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {ORDER_STATUSES.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setNextStatus(st.value)}
                className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold ${
                  nextStatus === st.value
                    ? 'border-[#E8262B] bg-[#E8262B] text-white'
                    : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface)]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              Courier / Verification Note (Optional)
            </label>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="e.g. bKash TrxID verified; dispatched via Steadfast #SF-1092"
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
            />
          </div>

          <MilesTechButton
            fullWidth
            isLoading={isUpdatingOrder}
            onClick={async () => {
              if (!selectedOrder) return;
              setIsUpdatingOrder(true);
              await adminUpdateOrderStatus(
                selectedOrder.orderId,
                nextStatus,
                statusNote
              );
              setIsUpdatingOrder(false);
              setSelectedOrder(null);
            }}
          >
            Confirm Status Update
          </MilesTechButton>
        </div>
      </GlassModal>
      {/* Official QCY & Multi-Brand Catalog Sync Modal (Admin Only) */}
      <QcyOfficialSyncModal
        open={qcySyncOpen}
        existingProducts={products}
        initialPreset={syncInitialPreset}
        onCreateProduct={adminCreateProduct}
        onUpdateProduct={adminUpdateProduct}
        onSavedSuccess={() => setProductQuery('')}
        onClose={() => {
          setQcySyncOpen(false);
          setSyncInitialPreset(null);
        }}
      />

      {/* Zero-Cost BD Store URL & Quick Batch Importer Modal (Admin Only) */}
      <BdStoreImporterModal
        open={bdImporterOpen}
        categories={categories}
        existingProducts={products}
        onCreateProduct={adminCreateProduct}
        onUpdateProduct={adminUpdateProduct}
        onSavedSuccess={() => setProductQuery('')}
        onClose={() => setBdImporterOpen(false)}
      />

      {/* Zero-Cost Taobao-to-BDT Smart Importer Modal (Admin Only) */}
      <TaobaoSmartImporterModal
        open={taobaoImporterOpen}
        categories={categories}
        existingProducts={products}
        onCreateProduct={adminCreateProduct}
        onUpdateProduct={adminUpdateProduct}
        onSavedSuccess={() => setProductQuery('')}
        onClose={() => setTaobaoImporterOpen(false)}
      />
    </div>
  );
};
