import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BatteryCharging,
  Compass,
  CornerDownLeft,
  Glasses,
  Headphones,
  LayoutGrid,
  PackageOpen,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Watch,
  X,
} from 'lucide-react';
import type { Category, Product } from '../../types/models';
import {
  filterAndSortProducts,
  isCategoryEquivalent,
  isProductInStock,
} from '../../utils/checkoutMath';
import { formatNumberLocalized, formatPrice } from '../../utils/priceFormatter';
import { getCustomerDisplayPrice } from '../../utils/taobaoImporterUtils';
import {
  MT_EASE_OUT,
  MT_SPRING_HOVER,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import { Button } from '../ui/button';
import { TransparentProductImage } from '../product/TransparentProductImage';

interface HomeInstantSearchModalProps {
  open: boolean;
  products: Product[];
  categories: Category[];
  isLoading: boolean;
  isBangla: boolean;
  isAdmin?: boolean;
  initialCategoryId?: string | null;
  onClose: () => void;
  onSelectProduct: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onOpenFullSearch: (query: string, categoryId: string | null) => void;
  onExploreCatalog?: () => void;
  onBrowseCategories?: () => void;
  onOpenAdmin?: () => void;
}

const QUICK_ACCESSORY_TERMS = [
  'ANC',
  'Bluetooth 5.4',
  'AMOLED',
  '20000mAh',
  '65W',
  'Polarized',
];

function getCategoryIcon(categoryId: string | null) {
  switch ((categoryId ?? '').toLowerCase()) {
    case 'audio':
      return Headphones;
    case 'smartglasses':
      return Glasses;
    case 'wearables':
      return Watch;
    case 'powerbanks':
      return BatteryCharging;
    default:
      return LayoutGrid;
  }
}

function extractKeySpecTags(product: Product, isBangla: boolean): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();

  const pushTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    tags.push(clean);
  };

  // Prioritize highlighted specs first (ANC, AMOLED, mAh, Wattage, etc.)
  const structured = product.specs ?? [];
  for (const sp of structured) {
    if (sp.isHighlight && sp.value) {
      pushTag(isBangla && sp.valueBn ? sp.valueBn : sp.value);
    }
    if (tags.length >= 3) break;
  }

  if (tags.length < 3) {
    for (const sp of structured) {
      if (sp.value) {
        pushTag(isBangla && sp.valueBn ? sp.valueBn : sp.value);
      }
      if (tags.length >= 3) break;
    }
  }

  if (tags.length < 3 && product.specifications) {
    for (const val of Object.values(product.specifications)) {
      if (typeof val === 'string' && val.trim()) {
        pushTag(val);
      }
      if (tags.length >= 3) break;
    }
  }

  return tags.slice(0, 3);
}

export const HomeInstantSearchModal: React.FC<HomeInstantSearchModalProps> = ({
  open,
  products,
  categories,
  isLoading,
  isBangla,
  isAdmin = false,
  initialCategoryId = null,
  onClose,
  onSelectProduct,
  onAddToCart,
  onOpenFullSearch,
  onExploreCatalog,
  onBrowseCategories,
  onOpenAdmin,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    initialCategoryId
  );
  const [hoveredChipKey, setHoveredChipKey] = useState<string | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  // Strictly our 4 compact accessory categories
  const accessoryCategories = useMemo(
    () => categories.slice(0, 4),
    [categories]
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    accessoryCategories.forEach((cat) => {
      const count = activeProducts.filter(
        (p) =>
          p.categoryId.toLowerCase() === cat.id.toLowerCase() ||
          isCategoryEquivalent(p.categoryId, cat.id) ||
          isCategoryEquivalent(p.categoryName, cat.id)
      ).length;
      map.set(cat.id, count);
    });
    return map;
  }, [activeProducts, accessoryCategories]);

  const results = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        categoryId: selectedCategoryId,
        brand: null,
        minPrice: null,
        maxPrice: null,
        inStockOnly: false,
        sortOption: 'POPULARITY',
      }),
    [products, query, selectedCategoryId]
  );

  const visibleResults = useMemo(() => results.slice(0, 8), [results]);

  // Reset keyboard cursor when query/category/results change
  useEffect(() => {
    setActiveIndex(0);
  }, [query, selectedCategoryId, visibleResults.length]);

  // Scroll highlighted result row smoothly into view during ↑/↓ navigation
  useEffect(() => {
    if (!open || visibleResults.length === 0) return;
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }, [activeIndex, open, visibleResults.length, prefersReducedMotion]);

  // Sync initial category, lock body scroll, auto-focus input, and handle ESC / ↑ / ↓ / Enter
  useEffect(() => {
    if (!open) return;
    setSelectedCategoryId(initialCategoryId ?? null);
    setActiveIndex(0);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 35);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (visibleResults.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex((prev) => (prev + 1) % visibleResults.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex(
            (prev) => (prev - 1 + visibleResults.length) % visibleResults.length
          );
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          const target = visibleResults[activeIndex];
          if (target) {
            e.preventDefault();
            onClose();
            onSelectProduct(target.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, initialCategoryId, onClose, visibleResults, activeIndex, onSelectProduct]);

  const hasActiveInput = query.trim().length > 0 || selectedCategoryId !== null;

  const handleReset = () => {
    setQuery('');
    setSelectedCategoryId(null);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (visibleResults.length > 0 && visibleResults[activeIndex]) {
      onClose();
      onSelectProduct(visibleResults[activeIndex].id);
      return;
    }
    onClose();
    onOpenFullSearch(query.trim(), selectedCategoryId);
  };

  const switchTransition = prefersReducedMotion
    ? { duration: 0.1 }
    : MT_SPRING_SWITCH;
  const hoverTransition = prefersReducedMotion
    ? { duration: 0.08 }
    : MT_SPRING_HOVER;

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isBangla ? 'পণ্য খুঁজুন' : 'Search Miles TECH Gadgets'}
          className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-4 pb-4 sm:px-6 sm:pt-12"
        >
          {/* Layered Frosted Backdrop */}
          <motion.div
            key="home-search-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.08 : 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-md dark:bg-black/78"
          />

          {/* Flagship Command Palette Surface — Light (#FFFFFF) / Dark (#08080A) */}
          <motion.div
            key="home-search-panel"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -10, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -8, scale: 0.96 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : MT_SPRING_SWITCH
            }
            className="relative z-10 flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white/95 shadow-[0_24px_64px_-16px_rgba(9,9,11,0.20),0_4px_16px_-4px_rgba(9,9,11,0.08)] backdrop-blur-2xl dark:border-white/12 dark:bg-[#08080A]/95 dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.88),0_0_0_1px_rgba(255,255,255,0.06)]"
          >
            {/* Tactile Command Input Header */}
            <form
              onSubmit={handleSubmit}
              className="border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5 dark:border-white/10"
            >
              <div
                className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 transition-colors ${
                  isInputFocused
                    ? 'border-[#DC2626] bg-white dark:border-[#E8262B] dark:bg-[#0E0E12]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] dark:border-white/10 dark:bg-[#0E0E12]'
                }`}
              >
                <motion.span
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : isInputFocused || query.length > 0
                        ? { scale: 1.08, rotate: -6 }
                        : { scale: 1, rotate: 0 }
                  }
                  transition={MT_SPRING_SNAPPY}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#E8262B]/15 dark:text-[#E8262B]"
                >
                  <Search className="h-4 w-4" strokeWidth={2.2} />
                </motion.span>

                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setIsInputFocused(false)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isBangla
                      ? 'ইয়ারবাড, স্মার্ট গ্লাস, স্মার্টওয়াচ বা পাওয়ার ব্যাংক খুঁজুন...'
                      : 'Search Wireless Earbuds, Smart Glasses, Smartwatches, Power Banks...'
                  }
                  aria-label={isBangla ? 'পণ্য খুঁজুন' : 'Search products'}
                  className="min-w-0 flex-1 bg-transparent text-sm font-medium text-[#09090B] placeholder:text-[#64748B] focus:outline-none sm:text-base dark:text-white dark:placeholder:text-zinc-500 [&::-webkit-search-cancel-button]:hidden"
                />

                {/* Subtle Keyboard Shortcut Hint Badge (Desktop) */}
                {!query && (
                  <div className="hidden shrink-0 items-center gap-1 sm:flex">
                    <kbd className="font-mono-tech rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs font-medium text-[#64748B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-400">
                      /
                    </kbd>
                    <kbd className="font-mono-tech rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs font-medium text-[#64748B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-400">
                      ESC
                    </kbd>
                  </div>
                )}

                {/* Tactile Clear Pill */}
                <AnimatePresence>
                  {query.length > 0 && (
                    <motion.button
                      key="clear-query-btn"
                      type="button"
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                      whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                      transition={MT_SPRING_SNAPPY}
                      onClick={() => {
                        setQuery('');
                        inputRef.current?.focus();
                      }}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] transition-colors hover:border-[#09090B]/30 hover:text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
                    >
                      <span>{isBangla ? 'মুছুন' : 'Clear'}</span>
                    </motion.button>
                  )}
                </AnimatePresence>

                {/* Tactile Close Button */}
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.06 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={onClose}
                  aria-label={isBangla ? 'বন্ধ করুন' : 'Close search'}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-white dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>
            </form>

            {/* Unclipped Category Filter Bar with Hardware Icons + layoutId="searchCategoryActivePill" */}
            <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-5 dark:border-white/10 dark:bg-[#0E0E12]">
              <LayoutGroup id="mt-command-search-categories">
                <div
                  onMouseLeave={() => setHoveredChipKey(null)}
                  onPointerLeave={() => setHoveredChipKey(null)}
                  className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
                >
                  {[
                    {
                      id: null as string | null,
                      key: 'all',
                      label: isBangla ? 'সব গ্যাজেট' : 'All',
                      count: activeProducts.length,
                    },
                    ...accessoryCategories.map((cat) => ({
                      id: cat.id as string | null,
                      key: cat.id,
                      label: isBangla ? cat.nameBn : cat.nameEn,
                      count: categoryCounts.get(cat.id) ?? 0,
                    })),
                  ].map((chip) => {
                    const isActive = selectedCategoryId === chip.id;
                    const isHovered = hoveredChipKey === chip.key && !isActive;
                    const Icon = getCategoryIcon(chip.id);

                    return (
                      <motion.button
                        key={chip.key}
                        type="button"
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        transition={hoverTransition}
                        onMouseEnter={() => setHoveredChipKey(chip.key)}
                        onPointerEnter={() => setHoveredChipKey(chip.key)}
                        onClick={() => setSelectedCategoryId(chip.id)}
                        className={`relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs transition-colors ${
                          isActive
                            ? 'border-[#DC2626] font-semibold text-white dark:border-[#E8262B]'
                            : 'border-[#E2E8F0] bg-white font-medium text-[#475569] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:text-white'
                        }`}
                      >
                        <AnimatePresence>
                          {isHovered && (
                            <motion.span
                              key="search-cat-hover"
                              layoutId="searchCategoryHoverPill"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={hoverTransition}
                              className="pointer-events-none absolute inset-0 rounded-full bg-[#F1F5F9] dark:bg-[#1C1C24]"
                            />
                          )}
                        </AnimatePresence>

                        {isActive && (
                          <motion.span
                            layoutId="searchCategoryActivePill"
                            transition={switchTransition}
                            className="pointer-events-none absolute inset-0 rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                          />
                        )}

                        <Icon
                          className={`relative z-10 h-3.5 w-3.5 shrink-0 ${
                            isActive
                              ? 'text-white'
                              : 'text-[#64748B] dark:text-zinc-400'
                          }`}
                          strokeWidth={isActive ? 2.1 : 1.85}
                        />
                        <span className="relative z-10 whitespace-nowrap">
                          {chip.label}
                        </span>
                        <span
                          className={`font-mono-tech relative z-10 rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none ${
                            isActive
                              ? 'bg-white/22 text-white'
                              : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#0E0E12] dark:text-zinc-400'
                          }`}
                        >
                          {formatNumberLocalized(chip.count, isBangla)}
                        </span>
                      </motion.button>
                    );
                  })}
                  {/* Mobile trailing spacer so the last pill never clips against the right edge */}
                  <span className="w-2 shrink-0 sm:hidden" aria-hidden="true" />
                </div>
              </LayoutGroup>

              {/* Live Pulsing Indicator + Reset & Advanced Filters Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0]/80 pt-2.5 dark:border-white/8">
                <div className="flex items-center gap-2 text-xs font-medium text-[#475569] dark:text-zinc-400">
                  <span className="relative flex h-2 w-2 shrink-0">
                    {!prefersReducedMotion && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#DC2626] opacity-70 dark:bg-[#E8262B]" />
                    )}
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#DC2626] dark:bg-[#E8262B]" />
                  </span>
                  <span>
                    {isBangla
                      ? `লাইভ ফলাফল: ${formatNumberLocalized(results.length, true)}টি পণ্য`
                      : `Live matches: ${formatNumberLocalized(results.length, false)} product${results.length === 1 ? '' : 's'}`}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {hasActiveInput && (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline dark:text-[#E8262B]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isBangla ? 'রিসেট' : 'Reset'}</span>
                    </button>
                  )}

                  <motion.button
                    type="button"
                    whileHover={prefersReducedMotion ? undefined : { x: 1 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                    transition={MT_SPRING_SNAPPY}
                    onClick={() => {
                      onClose();
                      onOpenFullSearch(query.trim(), selectedCategoryId);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>
                      {isBangla ? 'অ্যাডভান্সড ফিল্টার' : 'Advanced Filters'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Results & Elevated Empty-State Body */}
            <div className="mt-scrollbar flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Quick Spec Chips when query is empty & live products exist */}
              {!query.trim() && activeProducts.length > 0 && (
                <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-zinc-400">
                    <Sparkles className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#E8262B]" />
                    <span>{isBangla ? 'দ্রুত স্পেক:' : 'Quick specs:'}</span>
                  </span>
                  {QUICK_ACCESSORY_TERMS.map((term) => (
                    <motion.button
                      key={term}
                      type="button"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                      transition={MT_SPRING_SNAPPY}
                      onClick={() => {
                        setQuery(term);
                        inputRef.current?.focus();
                      }}
                      className="cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#475569] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
                    >
                      {term}
                    </motion.button>
                  ))}
                </div>
              )}

              {isLoading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] p-3 dark:border-white/10"
                    >
                      <div className="shimmer-bg h-16 w-16 shrink-0 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <div className="shimmer-bg h-3 w-1/4 rounded" />
                        <div className="shimmer-bg h-4 w-3/4 rounded" />
                        <div className="shimmer-bg h-4 w-1/3 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : visibleResults.length === 0 ? (
                /* Elevated Tactile Empty-State Card (Zero Demo Data) */
                <motion.div
                  initial={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: MT_EASE_OUT }}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-9 text-center sm:px-8 sm:py-11 dark:border-white/10 dark:bg-[#0E0E12]"
                >
                  {/* Layered Frosted Hardware Icon Badge */}
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xs dark:border-white/12 dark:bg-[#141419]">
                    <div className="flex h-full w-full items-center justify-center rounded-xl border border-[#DC2626]/20 bg-[#DC2626]/8 text-[#DC2626] dark:border-[#E8262B]/25 dark:bg-[#E8262B]/12 dark:text-[#E8262B]">
                      <PackageOpen className="h-6 w-6" strokeWidth={1.85} />
                    </div>
                  </div>

                  {/* Crisp Status Pill */}
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-[#475569] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626] dark:bg-[#E8262B]" />
                    <span className="font-mono-tech">
                      {isBangla ? '০টি ফলাফল পাওয়া গেছে' : '0 matches found'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-semibold tracking-tight text-[#09090B] sm:text-lg dark:text-white">
                    {activeProducts.length === 0
                      ? isBangla
                        ? 'এখনো কোনো লাইভ পণ্য প্রকাশ করা হয়নি'
                        : 'No live products published yet'
                      : isBangla
                        ? 'আপনার সার্চের সাথে কোনো গ্যাজেট মেলেনি'
                        : 'No gadgets match this search'}
                  </h3>

                  <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#64748B] dark:text-zinc-400">
                    {activeProducts.length === 0
                      ? isBangla
                        ? 'আমাদের ওয়্যারলেস ইয়ারবাড, স্মার্ট গ্লাস, স্মার্টওয়াচ এবং পাওয়ার ব্যাংক সংগ্রহ লাইভ হলেই এখানে দেখতে পাবেন।'
                        : 'Live Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks will appear here instantly once published.'
                      : isBangla
                        ? 'অন্য কোনো কীওয়ার্ড বা স্পেক লিখে খুঁজুন, অথবা ক্যাটাগরি ফিল্টার রিসেট করুন।'
                        : 'Try another brand, model, or hardware spec like ANC, AMOLED, or 65W—or reset your filters.'}
                  </p>

                  {/* Quick-Action Buttons */}
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    {hasActiveInput && (
                      <motion.div
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        transition={MT_SPRING_SNAPPY}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleReset}
                          className="h-10 gap-1.5 rounded-full px-4 text-xs font-semibold"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{isBangla ? 'সার্চ রিসেট' : 'Reset Search'}</span>
                        </Button>
                      </motion.div>
                    )}

                    <motion.div
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      transition={MT_SPRING_SNAPPY}
                    >
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          onClose();
                          if (onExploreCatalog) {
                            onExploreCatalog();
                          } else {
                            onOpenFullSearch('', null);
                          }
                        }}
                        className="h-10 gap-1.5 rounded-full px-5 text-xs font-semibold"
                      >
                        <span>
                          {isBangla ? 'ক্যাটালগ দেখুন' : 'Explore Catalog'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </motion.div>

                    <motion.div
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      transition={MT_SPRING_SNAPPY}
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          if (onBrowseCategories) {
                            onBrowseCategories();
                          } else {
                            onOpenFullSearch('', selectedCategoryId);
                          }
                        }}
                        className="h-10 gap-1.5 rounded-full px-4 text-xs font-semibold"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>
                          {isBangla ? 'ক্যাটাগরি দেখুন' : 'Browse Categories'}
                        </span>
                      </Button>
                    </motion.div>

                    {/* Strict Admin-Only Shortcut (milestechofficial@gmail.com ONLY) */}
                    {isAdmin && onOpenAdmin && (
                      <motion.div
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        transition={MT_SPRING_SNAPPY}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onOpenAdmin();
                          }}
                          className="h-10 gap-1.5 rounded-full border-[#DC2626] px-4 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626] hover:text-white dark:border-[#E8262B] dark:text-[#E8262B] dark:hover:bg-[#E8262B] dark:hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>
                            {isBangla ? 'পণ্য যোগ করুন' : 'Add Product'}
                          </span>
                        </Button>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              ) : (
                /* Staggered Spring-Animated Live Firestore Product Results */
                <div className="space-y-2">
                  {visibleResults.map((product, idx) => {
                    const isSelectedRow = idx === activeIndex;
                    const displayTitle =
                      isBangla && product.titleBn
                        ? product.titleBn
                        : product.title;
                    // Customer-facing selling/max price ONLY (never cost or profit)
                    const displayPrice = getCustomerDisplayPrice(product);
                    const inStock = isProductInStock(product);
                    const thumb =
                      product.imageUrl ||
                      product.galleryUrls?.[0] ||
                      product.images[0] ||
                      '/assets/placeholder.png';
                    const specTags = extractKeySpecTags(product, isBangla);

                    return (
                      <motion.div
                        key={product.id}
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, y: 8, scale: 0.99 }
                        }
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.08 }
                            : {
                                ...MT_SPRING_SNAPPY,
                                delay: Math.min(idx * 0.03, 0.18),
                              }
                        }
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`group flex items-center gap-3.5 rounded-2xl border p-2.5 transition-colors sm:p-3 ${
                          isSelectedRow
                            ? 'border-[#DC2626] bg-[#F8FAFC] dark:border-[#E8262B] dark:bg-[#141419]'
                            : 'border-[#E2E8F0] bg-white hover:border-[#09090B]/25 hover:bg-[#F8FAFC] dark:border-white/10 dark:bg-[#0E0E12] dark:hover:border-white/25 dark:hover:bg-[#141419]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(product.id);
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                        >
                          <div className="product-image-well flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl p-2">
                            <TransparentProductImage
                              src={thumb}
                              alt={displayTitle}
                              loading="lazy"
                              className="h-full w-full rounded-lg object-contain transition-all duration-300 group-hover:scale-105"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="font-semibold text-[#09090B] dark:text-zinc-200">
                                {product.brand}
                              </span>
                              <span className="rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-xs font-medium text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-400">
                                {product.categoryName}
                              </span>
                              {!inStock && (
                                <span className="rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#64748B] dark:border-white/10 dark:bg-[#18181F] dark:text-zinc-400">
                                  {isBangla ? 'স্টক নেই' : 'Out of Stock'}
                                </span>
                              )}
                            </div>

                            <p
                              className={`mt-1 truncate text-sm font-semibold transition-colors ${
                                isSelectedRow
                                  ? 'text-[#DC2626] dark:text-[#E8262B]'
                                  : 'text-[#09090B] group-hover:text-[#DC2626] dark:text-white dark:group-hover:text-[#E8262B]'
                              }`}
                            >
                              {displayTitle}
                            </p>

                            {specTags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                {specTags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-xs font-medium text-[#475569] dark:border-white/10 dark:bg-[#08080A] dark:text-zinc-400"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="mt-1.5 flex items-baseline gap-2">
                              <span className="text-sm font-bold text-[#09090B] dark:text-white">
                                {formatPrice(displayPrice, isBangla)}
                              </span>
                              {product.originalPrice &&
                                product.originalPrice > displayPrice && (
                                  <span className="text-xs text-[#94A3B8] line-through dark:text-zinc-500">
                                    {formatPrice(product.originalPrice, isBangla)}
                                  </span>
                                )}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-2">
                          {isSelectedRow && (
                            <span
                              aria-hidden="true"
                              className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] sm:flex dark:border-white/12 dark:bg-[#0E0E12] dark:text-zinc-400"
                            >
                              <CornerDownLeft className="h-3.5 w-3.5" />
                            </span>
                          )}

                          <motion.button
                            type="button"
                            whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                            transition={MT_SPRING_SNAPPY}
                            disabled={!inStock}
                            onClick={() => onAddToCart(product)}
                            aria-label={isBangla ? 'কার্টে যোগ করুন' : 'Add to cart'}
                            className="flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#DC2626] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#E8262B] dark:hover:bg-[#DC2626]"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">
                              {isBangla ? 'যোগ' : 'Add'}
                            </span>
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })}

                  {results.length > 8 && (
                    <div className="pt-2 text-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onOpenFullSearch(query.trim(), selectedCategoryId);
                        }}
                        className="h-10 gap-1.5 rounded-full px-5 text-xs font-semibold"
                      >
                        <span>
                          {isBangla
                            ? `সব ${formatNumberLocalized(results.length, true)}টি ফলাফল দেখুন`
                            : `View all ${formatNumberLocalized(results.length, false)} results`}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Subtle Command Palette Keyboard Footer (Desktop) */}
            <div className="hidden items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2.5 text-xs text-[#64748B] sm:flex dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-500">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="font-mono-tech rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs text-[#475569] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300">
                    ↑↓
                  </kbd>
                  <span>{isBangla ? 'নির্বাচন' : 'Navigate'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="font-mono-tech rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs text-[#475569] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300">
                    ↵
                  </kbd>
                  <span>{isBangla ? 'খুলুন' : 'Open'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="font-mono-tech rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs text-[#475569] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300">
                    ESC
                  </kbd>
                  <span>{isBangla ? 'বন্ধ করুন' : 'Close'}</span>
                </span>
              </div>
              <span className="font-medium text-[#475569] dark:text-zinc-400">
                Miles TECH Command Search
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
