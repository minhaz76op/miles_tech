import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  Heart,
  Home,
  LayoutGrid,
  Moon,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sun,
  User,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { isAdminUser } from '../../firebase/config';
import { getStrings } from '../../i18n/strings';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import {
  MT_SPRING_HOVER,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import { OFFICIAL_FACEBOOK_URL } from '../../utils/checkoutMath';
import { HomeInstantSearchModal } from '../home/HomeInstantSearchModal';
import { CompareFloatingBar } from '../product/CompareFloatingBar';
import { GlassSnackbarHost } from '../ui/GlassSnackbar';
import { StorefrontFooter } from './StorefrontFooter';

const TOP_LEVEL_PATHS = new Set(['/', '/categories', '/cart', '/wishlist', '/profile']);

export const OPEN_INSTANT_SEARCH_EVENT = 'mt:open-instant-search';

const MtBrandMark: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
    <path
      d="M3.5 24.5L7.6 7.5H11.5L14.2 16.4L19.6 7.5H20.8L14.5 19.6L11.8 11.7L9.3 24.5H3.5Z"
      fill="#ffffff"
    />
    <path
      d="M18.6 7.5H29L27.1 11.4H24.2L21.3 24.5H17.1L20 11.4H16.6L18.6 7.5Z"
      fill="#e8262b"
    />
  </svg>
);

const FacebookNavGlyph: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    language,
    isBangla,
    setLanguage,
    isDark,
    setThemeMode,
    cartItemCount,
    wishlistCount,
    user,
    products,
    categories,
    isProductsLoading,
    addToCart,
  } = useStore();
  const s = getStrings(language);
  const showAdminNav = isAdminUser(user);
  const prefersReducedMotion = useReducedMotion();

  const switchTransition = prefersReducedMotion
    ? { duration: 0.12 }
    : MT_SPRING_SWITCH;
  const hoverTransition = prefersReducedMotion
    ? { duration: 0.1 }
    : MT_SPRING_HOVER;

  const [hoveredNavKey, setHoveredNavKey] = useState<string | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchInitialCategoryId, setSearchInitialCategoryId] = useState<string | null>(
    null
  );

  const openInstantSearch = (categoryId: string | null = null) => {
    setSearchInitialCategoryId(categoryId);
    setSearchModalOpen(true);
  };

  const isTopLevel = TOP_LEVEL_PATHS.has(location.pathname);
  const isAdminRoute =
    location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const isAuthRoute = ['/login', '/register', '/forgot-password', '/otp'].includes(
    location.pathname
  );

  // Badge bounce animation when cartItemCount increments
  const prevCountRef = useRef(cartItemCount);
  const [badgeBounce, setBadgeBounce] = useState(false);

  useEffect(() => {
    if (cartItemCount > prevCountRef.current) {
      setBadgeBounce(true);
      const t = window.setTimeout(() => setBadgeBounce(false), 420);
      prevCountRef.current = cartItemCount;
      return () => window.clearTimeout(t);
    }
    prevCountRef.current = cartItemCount;
  }, [cartItemCount]);

  // Close instant search overlay if the user navigates via browser back/forward
  useEffect(() => {
    setSearchModalOpen(false);
  }, [location.pathname, location.search]);

  // Listen for custom open-instant-search requests from child pages (e.g. Home quick search)
  useEffect(() => {
    const onOpenEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ categoryId?: string | null }>).detail;
      openInstantSearch(detail?.categoryId ?? null);
    };
    window.addEventListener(OPEN_INSTANT_SEARCH_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_INSTANT_SEARCH_EVENT, onOpenEvent);
  }, []);

  // Press "/" anywhere outside inputs to open the instant search overlay directly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isAuthRoute || isAdminRoute) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      openInstantSearch(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAuthRoute, isAdminRoute]);

  const badgeText =
    cartItemCount > 99
      ? isBangla
        ? '৯৯+'
        : '99+'
      : formatNumberLocalized(cartItemCount, isBangla);

  const mobileDockTabs = [
    { path: '/', label: s.navHome, icon: Home, badge: 0 },
    { path: '/categories', label: s.navCategories, icon: LayoutGrid, badge: 0 },
    { path: '/cart', label: s.navCart, icon: ShoppingCart, badge: cartItemCount },
    { path: '/wishlist', label: s.navWishlist, icon: Heart, badge: wishlistCount },
    { path: '/profile', label: s.navProfile, icon: User, badge: 0 },
  ];

  // Primary desktop navigation: Home, Categories, Cart, Wishlist, Profile
  // (hiding Cart & Wishlist strictly when inside /admin view)
  const primaryNavItems: {
    key: string;
    to: string;
    label: string;
    icon: React.FC<{ className?: string; strokeWidth?: number }>;
    active: boolean;
    badge?: number;
    badgeBounce?: boolean;
  }[] = isAdminRoute
    ? [
        {
          key: 'home',
          to: '/',
          label: s.navHome,
          icon: Home,
          active: false,
        },
        {
          key: 'categories',
          to: '/categories',
          label: s.navCategories,
          icon: LayoutGrid,
          active: false,
        },
        {
          key: 'profile',
          to: '/profile',
          label: s.navProfile,
          icon: User,
          active: false,
        },
        {
          key: 'admin',
          to: '/admin',
          label: isBangla ? 'অ্যাডমিন' : 'Admin',
          icon: ShieldCheck,
          active: true,
        },
      ]
    : [
        {
          key: 'home',
          to: '/',
          label: s.navHome,
          icon: Home,
          active: location.pathname === '/',
        },
        {
          key: 'categories',
          to: '/categories',
          label: s.navCategories,
          icon: LayoutGrid,
          active:
            location.pathname === '/categories' ||
            location.pathname === '/search',
        },
        {
          key: 'cart',
          to: '/cart',
          label: s.navCart,
          icon: ShoppingCart,
          active:
            location.pathname === '/cart' ||
            location.pathname === '/checkout',
          badge: cartItemCount,
          badgeBounce,
        },
        {
          key: 'wishlist',
          to: '/wishlist',
          label: s.navWishlist,
          icon: Heart,
          active: location.pathname === '/wishlist',
          badge: wishlistCount,
        },
        {
          key: 'profile',
          to: '/profile',
          label: s.navProfile,
          icon: User,
          active:
            location.pathname === '/profile' ||
            location.pathname.startsWith('/orders'),
        },
      ];

  return (
    <div className="relative min-h-[100dvh] w-full bg-white text-[#09090B] transition-colors duration-200 dark:bg-[#070709] dark:text-white">
      {/* ================= UNIFIED STICKY GLASS MOBILE HEADER (< 768px) ================= */}
      {!isAuthRoute && (isTopLevel || isAdminRoute) && (
        <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/92 px-4 pb-3 backdrop-blur-2xl safe-top md:hidden dark:border-white/[0.08] dark:bg-[#070709]/88">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
            <Link
              to="/"
              className="group flex min-w-0 items-center gap-2.5 outline-none"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-[#111216] transition-transform duration-200 group-active:scale-95 dark:border-white/15 dark:bg-[#111216]">
                <MtBrandMark className="h-5 w-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <span className="block truncate text-base font-bold tracking-[-0.025em] text-[#09090B] dark:text-white">
                  Miles{' '}
                  <span className="text-[#DC2626] dark:text-[#E8262B]">TECH</span>
                </span>
                {isAdminRoute && (
                  <span className="block text-xs font-medium text-[#64748B] dark:text-zinc-400">
                    {isBangla ? 'অ্যাডমিন কনসোল' : 'Admin Console'}
                  </span>
                )}
              </div>
            </Link>

            <div className="flex shrink-0 items-center gap-1.5">
              {!isAdminRoute && (
                <motion.button
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() => openInstantSearch(null)}
                  aria-label={s.actionSearch}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] transition-colors active:border-[#E8262B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-white"
                >
                  <Search className="h-4 w-4" strokeWidth={2} />
                </motion.button>
              )}

              {!isAdminRoute && (
                <a
                  href={OFFICIAL_FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Miles TECH Official Facebook"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:border-[#E8262B]/60 hover:text-[#E8262B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300 dark:hover:border-[#E8262B]/60 dark:hover:text-white"
                >
                  <FacebookNavGlyph className="h-3.5 w-3.5" />
                </a>
              )}

              {showAdminNav && !isAdminRoute && (
                <Link
                  to="/admin"
                  aria-label={isBangla ? 'অ্যাডমিন' : 'Admin'}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#DC2626] transition-colors dark:border-white/[0.08] dark:bg-[#111216] dark:text-[#E8262B]"
                >
                  <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                </Link>
              )}

              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                transition={MT_SPRING_SNAPPY}
                onClick={() => setLanguage(isBangla ? 'en' : 'bn')}
                className="flex h-9 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#09090B] transition-colors dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-200"
                title="Switch Language (EN / বাংলা)"
              >
                {isBangla ? 'EN' : 'বাংলা'}
              </motion.button>

              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                transition={MT_SPRING_SNAPPY}
                onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
                aria-label="Toggle Theme"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] transition-colors dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-200"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" strokeWidth={1.9} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.9} />
                )}
              </motion.button>
            </div>
          </div>
        </header>
      )}

      {/* ================= UNIFIED STICKY GLASS DESKTOP HEADER (>= 768px) ================= */}
      {!isAuthRoute && (
        <header className="sticky top-0 z-40 hidden border-b border-[#E2E8F0] bg-white/90 backdrop-blur-2xl md:block dark:border-white/[0.08] dark:bg-[#070709]/84">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6 lg:px-8">
            {/* Brand Lockup */}
            <Link to="/" className="group flex shrink-0 items-center gap-2.5">
              <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-black/10 bg-[#111216] transition-all duration-200 group-hover:scale-105 group-hover:border-[#E8262B]/60 dark:border-white/15 dark:bg-[#111216]">
                <MtBrandMark className="h-4.5 w-4.5" />
              </div>
              <span className="text-sm font-bold tracking-[-0.02em] text-[#09090B] dark:text-white">
                Miles <span className="text-[#DC2626] dark:text-[#E8262B]">TECH</span>
              </span>
            </Link>

            {/* Primary Navigation Pill Rail (Home, Categories, Cart, Wishlist, Profile) */}
            <LayoutGroup id="mt-primary-nav">
              <nav
                aria-label="Primary Navigation"
                onMouseLeave={() => setHoveredNavKey(null)}
                onPointerLeave={() => setHoveredNavKey(null)}
                className="flex items-center gap-0.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1 dark:border-white/[0.08] dark:bg-[#111216]/95"
              >
                {primaryNavItems.map((item) => {
                  const Icon = item.icon;
                  const isHovered = hoveredNavKey === item.key && !item.active;
                  const badgeValue = item.badge ?? 0;
                  const displayBadge =
                    badgeValue > 99
                      ? isBangla
                        ? '৯৯+'
                        : '99+'
                      : formatNumberLocalized(badgeValue, isBangla);

                  return (
                    <Link
                      key={item.key}
                      to={item.to}
                      aria-current={item.active ? 'page' : undefined}
                      onMouseEnter={() => setHoveredNavKey(item.key)}
                      onPointerEnter={() => setHoveredNavKey(item.key)}
                      onFocus={() => setHoveredNavKey(item.key)}
                      onBlur={() =>
                        setHoveredNavKey((prev) => (prev === item.key ? null : prev))
                      }
                      className="group relative flex shrink-0 items-center outline-none"
                    >
                      <motion.span
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: 0.96 }
                        }
                        transition={hoverTransition}
                        className={`relative flex h-9 items-center gap-1.5 rounded-full px-3 text-xs transition-colors lg:px-3.5 ${
                          item.active
                            ? 'font-semibold text-white'
                            : 'font-medium text-[#475569] group-hover:text-[#09090B] dark:text-zinc-400 dark:group-hover:text-white'
                        }`}
                      >
                        <AnimatePresence>
                          {isHovered && (
                            <motion.span
                              key="nav-hover-pill"
                              layoutId="mt-top-nav-hover"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={hoverTransition}
                              className="pointer-events-none absolute inset-0 rounded-full bg-white shadow-xs dark:bg-white/[0.07]"
                            />
                          )}
                        </AnimatePresence>

                        {item.active && (
                          <motion.span
                            layoutId="mt-top-nav-active"
                            transition={switchTransition}
                            className="pointer-events-none absolute inset-0 rounded-full bg-[#DC2626] shadow-[0_0_20px_-4px_rgba(232,38,43,0.55)] dark:bg-[#E8262B]"
                          />
                        )}

                        <Icon
                          className="relative z-10 h-3.5 w-3.5 shrink-0"
                          strokeWidth={item.active ? 2.2 : 1.9}
                        />
                        <span className="relative z-10">{item.label}</span>
                        {badgeValue > 0 && (
                          <span
                            className={`font-mono-tech relative z-10 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-bold leading-none ${
                              item.active
                                ? 'bg-white/22 text-white'
                                : 'bg-[#09090B] text-white dark:bg-white dark:text-[#09090B]'
                            } ${item.badgeBounce ? 'animate-badge-bounce' : ''}`}
                          >
                            {displayBadge}
                          </span>
                        )}
                      </motion.span>
                    </Link>
                  );
                })}
              </nav>
            </LayoutGroup>

            {/* Right Utility Controls: Search, Facebook, Admin (strict gate), EN/বাংলা, Theme */}
            <div className="flex shrink-0 items-center gap-1.5">
              {!isAdminRoute && (
                <motion.button
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() => openInstantSearch(null)}
                  aria-label={s.actionSearch}
                  title={`${s.actionSearch} (/)`}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#475569] transition-colors hover:border-[#09090B]/30 hover:text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
                >
                  <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span className="hidden lg:inline">{s.actionSearch}</span>
                  <kbd className="font-mono-tech hidden rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs text-[#64748B] lg:inline dark:border-white/[0.08] dark:bg-[#070709] dark:text-zinc-500">
                    /
                  </kbd>
                </motion.button>
              )}

              {!isAdminRoute && (
                <a
                  href={OFFICIAL_FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Miles TECH Official Facebook"
                  title="Miles TECH on Facebook"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:border-[#DC2626]/60 hover:text-[#DC2626] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300 dark:hover:border-[#E8262B]/60 dark:hover:text-white"
                >
                  <FacebookNavGlyph className="h-3.5 w-3.5" />
                </a>
              )}

              {showAdminNav && !isAdminRoute && (
                <Link
                  to="/admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/[0.08] dark:bg-[#111216] dark:text-white dark:hover:border-[#E8262B]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#DC2626] dark:text-[#E8262B]" />
                  <span>{isBangla ? 'অ্যাডমিন' : 'Admin'}</span>
                </Link>
              )}

              <div className="mx-0.5 h-4 w-px bg-[#E2E8F0] dark:bg-white/[0.08]" />

              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                transition={MT_SPRING_SNAPPY}
                onClick={() => setLanguage(isBangla ? 'en' : 'bn')}
                className="flex h-9 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#09090B]/30 dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-200 dark:hover:border-white/25"
                title="Switch Language (EN / বাংলা)"
              >
                {isBangla ? 'EN' : 'বাংলা'}
              </motion.button>

              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                transition={MT_SPRING_SNAPPY}
                onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
                aria-label="Toggle Theme"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:border-[#09090B]/30 hover:text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" strokeWidth={1.9} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.9} />
                )}
              </motion.button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="relative z-10 w-full">{children}</main>

      {/* Customer-Facing Storefront Footer (hidden on auth & /admin routes) */}
      {!isAuthRoute && !isAdminRoute && <StorefrontFooter />}

      {/* Detached Floating Glass Bottom Dock (Mobile / WebView — Expanding Active Capsule) */}
      {isTopLevel && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3.5 safe-bottom md:hidden">
          <LayoutGroup id="mt-mobile-dock-switch">
            <nav
              aria-label="Primary Navigation"
              className="glass-dock pointer-events-auto mx-auto flex h-[62px] max-w-md items-center justify-between gap-1 rounded-full px-2"
            >
              {mobileDockTabs.map((tab) => {
                const active = location.pathname === tab.path;
                const Icon = tab.icon;
                return (
                  <Link
                    key={tab.path}
                    to={tab.path}
                    aria-label={tab.label}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex h-11 items-center justify-center rounded-full outline-none transition-[flex-grow] duration-200 ${
                      active ? 'flex-[1.55] px-3.5' : 'flex-1 px-2'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mt-dock-active-capsule"
                        transition={switchTransition}
                        className="pointer-events-none absolute inset-0 rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                      />
                    )}
                    <motion.div
                      layout={!prefersReducedMotion ? 'position' : undefined}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                      transition={switchTransition}
                      className="relative z-10 flex items-center justify-center gap-1.5"
                    >
                      <span className="relative flex items-center justify-center">
                        <Icon
                          className={`h-[19px] w-[19px] shrink-0 transition-colors duration-150 ${
                            active
                              ? 'text-white'
                              : 'text-[#64748B] dark:text-zinc-400'
                          }`}
                          strokeWidth={active ? 2.2 : 1.85}
                        />
                        {tab.badge && tab.badge > 0 ? (
                          <span
                            className={`font-mono-tech absolute -top-2 -right-2.5 flex min-w-[18px] items-center justify-center rounded-full px-1 py-0.5 text-xs font-bold leading-none ${
                              active
                                ? 'bg-white text-[#DC2626]'
                                : 'bg-[#DC2626] text-white'
                            } ${tab.path === '/cart' && badgeBounce ? 'animate-badge-bounce' : ''}`}
                          >
                            {tab.path === '/cart'
                              ? badgeText
                              : formatNumberLocalized(tab.badge, isBangla)}
                          </span>
                        ) : null}
                      </span>

                      {active && (
                        <motion.span
                          initial={prefersReducedMotion ? false : { opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.16 }}
                          className="truncate text-xs font-semibold text-white"
                        >
                          {tab.label}
                        </motion.span>
                      )}
                    </motion.div>
                  </Link>
                );
              })}
            </nav>
          </LayoutGroup>
        </div>
      )}

      <CompareFloatingBar />

      <HomeInstantSearchModal
        open={searchModalOpen}
        products={products}
        categories={categories}
        isLoading={isProductsLoading}
        isBangla={isBangla}
        isAdmin={showAdminNav}
        initialCategoryId={searchInitialCategoryId}
        onClose={() => setSearchModalOpen(false)}
        onSelectProduct={(id) => navigate(`/product/${id}`)}
        onAddToCart={(product) => addToCart(product)}
        onOpenFullSearch={(q, catId) => {
          const params = new URLSearchParams();
          if (q) params.set('q', q);
          if (catId) params.set('category', catId);
          const qs = params.toString();
          navigate(qs ? `/search?${qs}` : '/search');
        }}
        onExploreCatalog={() => {
          if (location.pathname === '/') {
            document
              .getElementById('discover-tech')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            navigate('/search');
          }
        }}
        onBrowseCategories={() => navigate('/categories')}
        onOpenAdmin={() => {
          if (showAdminNav) {
            navigate('/admin');
          }
        }}
      />

      <GlassSnackbarHost />
    </div>
  );
};
