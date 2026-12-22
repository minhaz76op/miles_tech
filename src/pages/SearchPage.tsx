import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  SearchX,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import type {
  AvailabilityFilterKey,
  FilterCriteria,
  SortOption,
} from '../types/models';
import {
  filterAndSortProducts,
  isCategoryEquivalent,
  resolveCanonicalCategoryId,
} from '../utils/checkoutMath';
import {
  computeLiveCatalogFacets,
  getFacetScopeProducts,
} from '../utils/facetUtils';
import { formatNumberLocalized, formatPrice } from '../utils/priceFormatter';
import {
  MT_EASE_OUT,
  MT_SPRING_SNAPPY,
  MT_STAGGER_CONTAINER,
  MT_STAGGER_ITEM,
} from '../components/motion/MotionPrimitives';
import { ProductCard } from '../components/product/ProductCard';
import { FacetSidebar } from '../components/search/FacetSidebar';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../components/ui/sheet';

const VALID_SORTS: SortOption[] = [
  'POPULARITY',
  'PRICE_LOW_TO_HIGH',
  'PRICE_HIGH_TO_LOW',
  'NEWEST',
  'RATING',
  'IN_STOCK_FIRST',
];

const SHOW_LIMIT_OPTIONS = [12, 24, 48, 0] as const; // 0 = Show All

const AVAILABILITY_LABELS: Record<
  AvailabilityFilterKey,
  { en: string; bn: string }
> = {
  IN_STOCK: { en: 'In Stock', bn: 'স্টকে আছে' },
  PRE_ORDER: { en: 'Pre-Order', bn: 'প্রি-অর্ডার' },
  FLASH_SALE: { en: 'Flash Sale', bn: 'ফ্ল্যাশ সেল' },
  BEST_SELLER: { en: 'Best Seller', bn: 'বেস্ট সেলার' },
  NEW_ARRIVAL: { en: 'New Arrival', bn: 'নতুন সংযোজন' },
};

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    language,
    isBangla,
    products,
    isProductsLoading,
    categories,
    recentSearches,
    addRecentSearch,
    cartItemCount,
    wishlistedIds,
    addToCart,
    toggleWishlist,
  } = useStore();
  const s = getStrings(language);

  const initialQuery = searchParams.get('q') ?? '';
  const initialCategory = resolveCanonicalCategoryId(searchParams.get('category'));
  const rawSort = searchParams.get('sort') as SortOption | null;
  const initialSort =
    rawSort && VALID_SORTS.includes(rawSort) ? rawSort : 'POPULARITY';

  const [inputQuery, setInputQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<FilterCriteria>({
    query: initialQuery,
    categoryId: initialCategory,
    brand: null,
    brands: [],
    minPrice: null,
    maxPrice: null,
    inStockOnly: false,
    availability: [],
    specFacets: {},
    sortOption: initialSort,
  });

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showLimit, setShowLimit] = useState<number>(12);

  // Sync URL params if navigated from category card or navbar (resolving aliases like ?category=audio or ?category=wireless-earbuds)
  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    const cat = resolveCanonicalCategoryId(searchParams.get('category'));
    const urlSort = searchParams.get('sort') as SortOption | null;
    setInputQuery(q);
    setDebouncedQuery(q);
    setFilter((prev) => ({
      ...prev,
      query: q,
      categoryId: cat,
      // Reset category-specific spec facets when category changes
      specFacets: prev.categoryId !== cat ? {} : prev.specFacets,
      sortOption:
        urlSort && VALID_SORTS.includes(urlSort) ? urlSort : prev.sortOption,
    }));
  }, [searchParams]);

  // 200ms debounce matching Android SearchViewModel
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQuery(inputQuery);
    }, 200);
    return () => window.clearTimeout(id);
  }, [inputQuery]);

  const effectiveFilter = useMemo<FilterCriteria>(
    () => ({ ...filter, query: debouncedQuery }),
    [filter, debouncedQuery]
  );

  // 100% live Firestore facet pool for the current query + category scope
  const facetScopeProducts = useMemo(
    () => getFacetScopeProducts(products, debouncedQuery, filter.categoryId),
    [products, debouncedQuery, filter.categoryId]
  );

  const liveFacets = useMemo(
    () => computeLiveCatalogFacets(facetScopeProducts),
    [facetScopeProducts]
  );

  const results = useMemo(
    () => filterAndSortProducts(products, effectiveFilter),
    [products, effectiveFilter]
  );

  const visibleProducts = useMemo(
    () => (showLimit === 0 ? results : results.slice(0, showLimit)),
    [results, showLimit]
  );

  const selectedCategory = useMemo(
    () =>
      categories.find(
        (c) =>
          filter.categoryId != null &&
          (c.id === filter.categoryId ||
            isCategoryEquivalent(c.id, filter.categoryId) ||
            isCategoryEquivalent(c.nameEn, filter.categoryId))
      ),
    [categories, filter.categoryId]
  );

  const selectedBrands = useMemo(
    () =>
      filter.brands && filter.brands.length > 0
        ? filter.brands
        : filter.brand
          ? [filter.brand]
          : [],
    [filter.brands, filter.brand]
  );

  const selectedAvailability = useMemo<AvailabilityFilterKey[]>(() => {
    const set = new Set<AvailabilityFilterKey>(filter.availability ?? []);
    if (filter.inStockOnly) set.add('IN_STOCK');
    return Array.from(set);
  }, [filter.availability, filter.inStockOnly]);

  const activeSpecChips = useMemo(() => {
    const chips: { groupId: string; groupLabel: string; value: string }[] = [];
    const map = filter.specFacets ?? {};
    for (const [groupId, vals] of Object.entries(map)) {
      const group = liveFacets.specGroups.find((g) => g.id === groupId);
      const groupLabel = group
        ? isBangla
          ? group.labelBn
          : group.label
        : groupId.replace(/^spec:/, '');
      vals.forEach((v) => chips.push({ groupId, groupLabel, value: v }));
    }
    return chips;
  }, [filter.specFacets, liveFacets.specGroups, isBangla]);

  const activeFacetCount =
    (filter.minPrice != null || filter.maxPrice != null ? 1 : 0) +
    selectedAvailability.length +
    selectedBrands.length +
    activeSpecChips.length;

  const totalActiveFilterCount =
    activeFacetCount +
    (filter.categoryId ? 1 : 0) +
    (debouncedQuery.trim() ? 1 : 0);

  const handleSelectCategory = (categoryId: string | null) => {
    const canonicalId = resolveCanonicalCategoryId(categoryId);
    const next = new URLSearchParams(searchParams);
    if (canonicalId) next.set('category', canonicalId);
    else next.delete('category');
    setSearchParams(next, { replace: true });
    setFilter((prev) => ({
      ...prev,
      categoryId: canonicalId,
      specFacets: {},
    }));
  };

  const handleToggleBrandQuickPill = (brandLabel: string) => {
    setFilter((prev) => {
      const curr =
        prev.brands && prev.brands.length > 0
          ? prev.brands
          : prev.brand
            ? [prev.brand]
            : [];
      const exists = curr.some(
        (b) => b.toLowerCase() === brandLabel.toLowerCase()
      );
      const nextBrands = exists
        ? curr.filter((b) => b.toLowerCase() !== brandLabel.toLowerCase())
        : [...curr, brandLabel];
      return {
        ...prev,
        brand: nextBrands.length === 1 ? nextBrands[0] : null,
        brands: nextBrands,
      };
    });
  };

  const handleResetFacetsOnly = () => {
    setFilter((prev) => ({
      ...prev,
      brand: null,
      brands: [],
      minPrice: null,
      maxPrice: null,
      inStockOnly: false,
      availability: [],
      specFacets: {},
    }));
  };

  const handleClearAll = () => {
    setInputQuery('');
    setDebouncedQuery('');
    setSearchParams({}, { replace: true });
    setFilter({
      query: '',
      categoryId: null,
      brand: null,
      brands: [],
      minPrice: null,
      maxPrice: null,
      inStockOnly: false,
      availability: [],
      specFacets: {},
      sortOption: 'POPULARITY',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputQuery.trim();
    if (trimmed) addRecentSearch(trimmed);
    setDebouncedQuery(inputQuery);
    const next = new URLSearchParams(searchParams);
    if (trimmed) next.set('q', trimmed);
    else next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const isPriceAsc = filter.sortOption === 'PRICE_LOW_TO_HIGH';
  const isPriceDesc = filter.sortOption === 'PRICE_HIGH_TO_LOW';
  const isPriceActive = isPriceAsc || isPriceDesc;

  const handlePriceSortToggle = () => {
    setFilter((prev) => ({
      ...prev,
      sortOption:
        prev.sortOption === 'PRICE_LOW_TO_HIGH'
          ? 'PRICE_HIGH_TO_LOW'
          : 'PRICE_LOW_TO_HIGH',
    }));
  };

  const pageHeading = selectedCategory
    ? isBangla
      ? selectedCategory.nameBn
      : selectedCategory.nameEn
    : debouncedQuery.trim()
      ? isBangla
        ? `"${debouncedQuery.trim()}" অনুসন্ধান ফলাফল`
        : `Results for "${debouncedQuery.trim()}"`
      : isBangla
        ? 'সব গ্যাজেট ও ক্যাটাগরি'
        : 'All Tech & Categories';

  const sortPillClass = (active: boolean) =>
    `relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
      active
        ? 'border-transparent text-white'
        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] hover:text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:border-white/25 dark:hover:bg-[#141419] dark:hover:text-white'
    }`;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] pb-24 md:pb-16">
      {/* Unified Sticky Obsidian Glass Search Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 pb-2.5 backdrop-blur-2xl safe-top md:top-16 md:py-0 dark:border-white/[0.08] dark:bg-[#070709]/88">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 md:px-6 md:py-2.5">
          <button
            type="button"
            aria-label="Back"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#09090B] transition-colors hover:bg-[#F1F5F9] dark:text-white dark:hover:bg-[#111216]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <form
            onSubmit={handleSubmit}
            className="relative flex h-10 min-w-0 flex-1 items-center"
          >
            <Search className="pointer-events-none absolute left-3.5 z-10 h-4 w-4 text-[#64748B] dark:text-zinc-400" />
            <Input
              type="search"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={s.actionSearch}
              className="h-10 w-full rounded-full border-[#E2E8F0] bg-[#F8FAFC] pr-9 pl-10 text-sm text-[#09090B] placeholder:text-[#64748B] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 dark:border-white/[0.08] dark:bg-[#111216] dark:text-white dark:placeholder:text-zinc-500 dark:focus-visible:border-[#E8262B]"
            />
            {inputQuery && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => {
                  setInputQuery('');
                  setDebouncedQuery('');
                  if (searchParams.has('q')) {
                    const next = new URLSearchParams(searchParams);
                    next.delete('q');
                    setSearchParams(next, { replace: true });
                  }
                }}
                className="absolute right-2 rounded-full text-[#64748B] hover:bg-[#E2E8F0] dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </form>

          {/* Mobile Filter Drawer Trigger */}
          <Button
            type="button"
            variant={activeFacetCount > 0 ? 'default' : 'outline'}
            aria-label="Filters"
            onClick={() => setMobileDrawerOpen(true)}
            className={`relative h-10 shrink-0 gap-1.5 rounded-full px-3 text-xs font-bold lg:hidden ${
              activeFacetCount > 0
                ? 'border-[#E8262B] bg-[#E8262B] text-white hover:bg-[#DC2626]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:bg-[#F1F5F9] dark:border-white/[0.08] dark:bg-[#111216] dark:text-white'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">
              {isBangla ? 'ফিল্টার' : 'Filters'}
            </span>
            {activeFacetCount > 0 && (
              <Badge className="h-4 min-w-[16px] bg-white/25 px-1 text-xs font-bold text-white">
                {formatNumberLocalized(activeFacetCount, isBangla)}
              </Badge>
            )}
          </Button>

          {/* Mobile Cart Button */}
          <button
            type="button"
            aria-label="Cart"
            onClick={() => navigate('/cart')}
            className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] md:hidden dark:border-white/[0.08] dark:bg-[#111216] dark:text-white"
          >
            <ShoppingCart className="h-4 w-4" />
            {cartItemCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-[#E8262B] px-1 py-0.5 text-xs font-bold text-white">
                {formatNumberLocalized(cartItemCount, isBangla)}
              </span>
            )}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6 md:pt-5">
        {/* Breadcrumb + Category / Search Banner + Category & Live Brand Quick Bar */}
        <Card className="gap-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 ring-0 sm:p-5 dark:border-white/[0.08] dark:bg-[#111216]">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1 text-xs font-medium text-[#64748B] dark:text-zinc-400"
          >
            <Link to="/" className="transition-colors hover:text-[#E8262B]">
              {s.navHome}
            </Link>
            <ChevronRight className="h-3 w-3 opacity-60" />
            <Link
              to="/categories"
              className="transition-colors hover:text-[#E8262B]"
            >
              {s.navCategories}
            </Link>
            {selectedCategory && (
              <>
                <ChevronRight className="h-3 w-3 opacity-60" />
                <span className="font-semibold text-[#09090B] dark:text-white">
                  {isBangla ? selectedCategory.nameBn : selectedCategory.nameEn}
                </span>
              </>
            )}
          </nav>

          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#09090B] sm:text-2xl dark:text-white">
                {pageHeading}
              </h1>
              <p className="mt-0.5 text-xs text-[#475569] dark:text-zinc-400">
                {isBangla
                  ? 'রিয়েল-টাইম স্টক ও স্পেসিফিকেশন ফিল্টারসহ মাইলস টেক অফিশিয়াল ক্যাটালগ'
                  : 'Official Miles TECH live catalog with real-time stock, pricing, and gadget spec filters'}
              </p>
            </div>
            <Badge
              variant="outline"
              className="font-mono-tech h-7 rounded-full border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-[#09090B] dark:border-white/[0.08] dark:bg-[#070709] dark:text-zinc-200"
            >
              {formatNumberLocalized(results.length, isBangla)}{' '}
              {isBangla ? 'টি পণ্য' : results.length === 1 ? 'product' : 'products'}
            </Badge>
          </div>

          {/* Horizontal Category Pills */}
          <div className="mt-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={MT_SPRING_SNAPPY}
              onClick={() => handleSelectCategory(null)}
              className={`relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                filter.categoryId === null
                  ? 'border-transparent text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] dark:border-white/[0.08] dark:bg-[#070709] dark:text-zinc-200 dark:hover:bg-white/[0.06]'
              }`}
            >
              {filter.categoryId === null && (
                <motion.span
                  layoutId="mt-search-cat-pill"
                  transition={MT_SPRING_SNAPPY}
                  className="absolute inset-0 -z-0 rounded-full border border-[#E8262B] bg-[#E8262B] shadow-[0_0_18px_-4px_rgba(232,38,43,0.55)]"
                />
              )}
              <LayoutGrid className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{s.categoryAll}</span>
            </motion.button>

            {categories.map((cat) => {
              const active =
                filter.categoryId != null &&
                (filter.categoryId === cat.id ||
                  isCategoryEquivalent(filter.categoryId, cat.id));
              return (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs transition-colors ${
                    active
                      ? 'border-transparent font-bold text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] font-semibold text-[#09090B] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] dark:border-white/[0.08] dark:bg-[#070709] dark:text-zinc-200 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mt-search-cat-pill"
                      transition={MT_SPRING_SNAPPY}
                      className="absolute inset-0 -z-0 rounded-full border border-[#E8262B] bg-[#E8262B] shadow-[0_0_18px_-4px_rgba(232,38,43,0.55)]"
                    />
                  )}
                  <img
                    src={cat.iconUrl}
                    alt=""
                    className="relative z-10 h-4 w-4 rounded object-contain"
                  />
                  <span className="relative z-10">
                    {isBangla ? cat.nameBn : cat.nameEn}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Live Brand Quick-Filter Bar (Strictly Real Brands from Live Firestore Products) */}
          {liveFacets.brands.length > 0 && (
            <div className="mt-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto border-t border-[#E2E8F0] pt-3 pb-1 dark:border-white/[0.08]">
              <span className="shrink-0 pr-1 text-xs font-bold tracking-wide text-[#64748B] uppercase dark:text-zinc-500">
                {isBangla ? 'ব্র্যান্ড:' : 'Brands:'}
              </span>
              {liveFacets.brands.map((brandOpt) => {
                const active = selectedBrands.some(
                  (b) => b.toLowerCase() === brandOpt.value.toLowerCase()
                );
                return (
                  <button
                    key={brandOpt.value}
                    type="button"
                    onClick={() => handleToggleBrandQuickPill(brandOpt.value)}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#E8262B] bg-[#E8262B] text-white'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/[0.08] dark:bg-[#070709] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:text-white'
                    }`}
                  >
                    <span>{brandOpt.label}</span>
                    <span
                      className={`font-mono-tech text-xs ${
                        active
                          ? 'text-white/80'
                          : 'text-[#64748B] dark:text-zinc-500'
                      }`}
                    >
                      ({formatNumberLocalized(brandOpt.count, isBangla)})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Main 2-Column E-Commerce Layout: Collapsible Desktop Left Sidebar + Right Catalog Column */}
        <div
          className={`mt-5 grid grid-cols-1 items-start gap-5 ${
            desktopSidebarOpen ? 'lg:grid-cols-[276px_minmax(0,1fr)]' : ''
          }`}
        >
          {/* Left Desktop Collapsible Facet Sidebar */}
          {desktopSidebarOpen && (
            <aside
              aria-label="Product Filters"
              className="mt-scrollbar hidden lg:sticky lg:top-[136px] lg:block lg:max-h-[calc(100dvh-9.5rem)] lg:overflow-y-auto lg:pr-1"
            >
              <FacetSidebar
                facets={liveFacets}
                filter={effectiveFilter}
                isBangla={isBangla}
                activeFacetCount={activeFacetCount}
                onUpdateFilter={setFilter}
                onResetAll={handleResetFacetsOnly}
              />
            </aside>
          )}

          {/* Right Product Workspace Column */}
          <div className="min-w-0 space-y-4">
            {/* Top Sort & Show Toolbar */}
            <Card className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 ring-0 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#08080A]">
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                {/* Desktop Sidebar Collapse / Expand Toggle */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDesktopSidebarOpen((v) => !v)}
                  className="hidden h-8 gap-1.5 rounded-xl border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-bold text-[#09090B] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] lg:inline-flex dark:border-white/10 dark:bg-[#141419] dark:text-white dark:hover:border-white/25"
                >
                  {desktopSidebarOpen ? (
                    <>
                      <PanelLeftClose className="h-3.5 w-3.5 text-[#DC2626]" />
                      <span>{isBangla ? 'ফিল্টার লুকান' : 'Hide Filters'}</span>
                    </>
                  ) : (
                    <>
                      <PanelLeftOpen className="h-3.5 w-3.5 text-[#DC2626]" />
                      <span>
                        {isBangla ? 'ফিল্টার দেখান' : 'Show Filters'}
                        {activeFacetCount > 0 ? ` (${activeFacetCount})` : ''}
                      </span>
                    </>
                  )}
                </Button>

                {/* shadcn/ui Show Count Selector */}
                <div className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-zinc-400">
                  <span className="font-semibold">
                    {isBangla ? 'দেখান:' : 'Show:'}
                  </span>
                  <Select
                    value={String(showLimit)}
                    onValueChange={(val) => {
                      if (val !== null) setShowLimit(Number(val));
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={isBangla ? 'পণ্য সংখ্যা' : 'Products per page'}
                      className="h-8 min-w-[72px] rounded-lg border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-bold text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-white"
                    >
                      <SelectValue>
                        {showLimit === 0
                          ? isBangla
                            ? 'সব'
                            : 'All'
                          : formatNumberLocalized(showLimit, isBangla)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#0E0E12]">
                      {SHOW_LIMIT_OPTIONS.map((opt) => (
                        <SelectItem
                          key={opt}
                          value={String(opt)}
                          className="text-xs font-semibold"
                        >
                          {opt === 0
                            ? isBangla
                              ? 'সব'
                              : 'All'
                            : formatNumberLocalized(opt, isBangla)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <span className="text-xs font-medium text-[#64748B] sm:hidden dark:text-zinc-400">
                  {formatNumberLocalized(visibleProducts.length, isBangla)} /{' '}
                  {formatNumberLocalized(results.length, isBangla)}
                </span>
              </div>

              {/* Sort Pills */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() =>
                    setFilter((p) => ({ ...p, sortOption: 'POPULARITY' }))
                  }
                  className={sortPillClass(filter.sortOption === 'POPULARITY')}
                >
                  {filter.sortOption === 'POPULARITY' && (
                    <motion.span
                      layoutId="mt-search-sort-pill"
                      transition={MT_SPRING_SNAPPY}
                      className="absolute inset-0 -z-0 rounded-full border border-[#DC2626] bg-[#DC2626]"
                    />
                  )}
                  <span className="relative z-10">
                    {isBangla ? 'জনপ্রিয়তা' : 'Best Match'}
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={handlePriceSortToggle}
                  className={sortPillClass(isPriceActive)}
                >
                  {isPriceActive && (
                    <motion.span
                      layoutId="mt-search-sort-pill"
                      transition={MT_SPRING_SNAPPY}
                      className="absolute inset-0 -z-0 rounded-full border border-[#DC2626] bg-[#DC2626]"
                    />
                  )}
                  <span className="relative z-10">
                    {isBangla
                      ? isPriceAsc
                        ? 'দাম: কম → বেশি'
                        : isPriceDesc
                          ? 'দাম: বেশি → কম'
                          : 'দাম'
                      : isPriceAsc
                        ? 'Price: Low → High'
                        : isPriceDesc
                          ? 'Price: High → Low'
                          : 'Price'}
                  </span>
                  {isPriceAsc ? (
                    <ArrowUp className="relative z-10 h-3 w-3" />
                  ) : isPriceDesc ? (
                    <ArrowDown className="relative z-10 h-3 w-3" />
                  ) : (
                    <ArrowUpDown className="relative z-10 h-3 w-3 opacity-70" />
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() =>
                    setFilter((p) => ({ ...p, sortOption: 'RATING' }))
                  }
                  className={sortPillClass(filter.sortOption === 'RATING')}
                >
                  {filter.sortOption === 'RATING' && (
                    <motion.span
                      layoutId="mt-search-sort-pill"
                      transition={MT_SPRING_SNAPPY}
                      className="absolute inset-0 -z-0 rounded-full border border-[#DC2626] bg-[#DC2626]"
                    />
                  )}
                  <Star className="relative z-10 h-3 w-3" />
                  <span className="relative z-10">
                    {isBangla ? 'টপ রেটেড' : 'Top Rated'}
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() =>
                    setFilter((p) => ({ ...p, sortOption: 'NEWEST' }))
                  }
                  className={sortPillClass(filter.sortOption === 'NEWEST')}
                >
                  {filter.sortOption === 'NEWEST' && (
                    <motion.span
                      layoutId="mt-search-sort-pill"
                      transition={MT_SPRING_SNAPPY}
                      className="absolute inset-0 -z-0 rounded-full border border-[#DC2626] bg-[#DC2626]"
                    />
                  )}
                  <span className="relative z-10">
                    {isBangla ? 'নতুন' : 'Newest'}
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  onClick={() =>
                    setFilter((p) => ({ ...p, sortOption: 'IN_STOCK_FIRST' }))
                  }
                  className={sortPillClass(filter.sortOption === 'IN_STOCK_FIRST')}
                >
                  {filter.sortOption === 'IN_STOCK_FIRST' && (
                    <motion.span
                      layoutId="mt-search-sort-pill"
                      transition={MT_SPRING_SNAPPY}
                      className="absolute inset-0 -z-0 rounded-full border border-[#DC2626] bg-[#DC2626]"
                    />
                  )}
                  <span className="relative z-10">
                    {isBangla ? 'স্টক আগে' : 'In Stock First'}
                  </span>
                </motion.button>
              </div>
            </Card>

            {/* Active Removable Filter Chips */}
            {totalActiveFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedCategory && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626] bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white">
                    <span>
                      {isBangla
                        ? selectedCategory.nameBn
                        : selectedCategory.nameEn}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove category filter"
                      onClick={() => handleSelectCategory(null)}
                      className="cursor-pointer opacity-80 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

                {debouncedQuery.trim() && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-white">
                    <span>&quot;{debouncedQuery.trim()}&quot;</span>
                    <button
                      type="button"
                      aria-label="Remove query filter"
                      onClick={() => {
                        setInputQuery('');
                        setDebouncedQuery('');
                        const next = new URLSearchParams(searchParams);
                        next.delete('q');
                        setSearchParams(next, { replace: true });
                      }}
                      className="cursor-pointer opacity-75 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

                {(filter.minPrice != null || filter.maxPrice != null) && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/40 bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#991B1B] dark:border-[#DC2626]/50 dark:bg-[#DC2626]/16 dark:text-zinc-100">
                    <span className="font-mono-tech">
                      {filter.minPrice != null
                        ? formatPrice(filter.minPrice, isBangla)
                        : formatPrice(liveFacets.priceBounds.min, isBangla)}{' '}
                      –{' '}
                      {filter.maxPrice != null
                        ? formatPrice(filter.maxPrice, isBangla)
                        : formatPrice(liveFacets.priceBounds.max, isBangla)}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove price range"
                      onClick={() =>
                        setFilter((p) => ({
                          ...p,
                          minPrice: null,
                          maxPrice: null,
                        }))
                      }
                      className="cursor-pointer opacity-80 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

                {selectedAvailability.map((key) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/40 bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#991B1B] dark:border-[#DC2626]/50 dark:bg-[#DC2626]/16 dark:text-zinc-100"
                  >
                    <span>
                      {isBangla
                        ? AVAILABILITY_LABELS[key].bn
                        : AVAILABILITY_LABELS[key].en}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${key} filter`}
                      onClick={() =>
                        setFilter((prev) => {
                          const next = (prev.availability ?? []).filter(
                            (k) => k !== key
                          );
                          return {
                            ...prev,
                            inStockOnly: key === 'IN_STOCK' ? false : prev.inStockOnly,
                            availability: next,
                          };
                        })
                      }
                      className="cursor-pointer opacity-80 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}

                {selectedBrands.map((brandVal) => (
                  <span
                    key={brandVal}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-white"
                  >
                    <span>{brandVal}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${brandVal} brand`}
                      onClick={() => handleToggleBrandQuickPill(brandVal)}
                      className="cursor-pointer opacity-75 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}

                {activeSpecChips.map((chip) => (
                  <span
                    key={`${chip.groupId}-${chip.value}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-white"
                  >
                    <span className="text-[#64748B] dark:text-zinc-400">
                      {chip.groupLabel}:
                    </span>
                    <span>{chip.value}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${chip.value}`}
                      onClick={() =>
                        setFilter((prev) => {
                          const nextMap = { ...(prev.specFacets ?? {}) };
                          const nextVals = (nextMap[chip.groupId] ?? []).filter(
                            (v) => v !== chip.value
                          );
                          if (nextVals.length === 0) delete nextMap[chip.groupId];
                          else nextMap[chip.groupId] = nextVals;
                          return { ...prev, specFacets: nextMap };
                        })
                      }
                      className="cursor-pointer opacity-75 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}

                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:text-[#E8262B] dark:hover:bg-[#DC2626]/14"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{isBangla ? 'সব মুছুন' : 'Clear All'}</span>
                </button>
              </div>
            )}

            {/* Live Loading Skeletons OR Clean Empty State OR Structured Studio Product Grid */}
            {isProductsLoading ? (
              <div
                className={`grid grid-cols-2 gap-3.5 sm:grid-cols-3 ${
                  desktopSidebarOpen ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
                }`}
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="studio-card rounded-2xl p-3">
                    <div className="shimmer-bg aspect-square w-full rounded-2xl" />
                    <div className="shimmer-bg mt-3 h-3 w-1/2 rounded" />
                    <div className="shimmer-bg mt-2 h-4 w-full rounded" />
                    <div className="shimmer-bg mt-3 h-6 w-2/3 rounded" />
                  </div>
                ))}
              </div>
            ) : results.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: MT_EASE_OUT }}
                className="flex flex-col items-center rounded-3xl border border-[#E2E8F0] bg-white px-6 py-14 text-center dark:border-white/10 dark:bg-[#08080A]"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-[#E8262B]">
                  <SearchX className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-base font-extrabold text-[#09090B] dark:text-white">
                  {s.emptyProducts}
                </h2>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#475569] sm:text-sm dark:text-zinc-400">
                  {totalActiveFilterCount > 0
                    ? isBangla
                      ? 'আপনার নির্বাচিত ফিল্টারের সাথে কোনো পণ্য মেলেনি। ফিল্টার পরিবর্তন বা রিসেট করে আবার দেখুন।'
                      : 'No live products match your current filter selection. Try adjusting or clearing filters.'
                    : isBangla
                      ? 'এই ক্যাটাগরিতে এখনো কোনো লাইভ পণ্য যোগ করা হয়নি। অনুগ্রহ করে পরে আবার দেখুন।'
                      : 'No live products are published in this category yet. Check back soon or explore another category.'}
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {totalActiveFilterCount > 0 && (
                    <MilesTechButton onClick={handleClearAll} size="sm" pill>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>
                        {isBangla ? 'সব ফিল্টার রিসেট করুন' : 'Reset All Filters'}
                      </span>
                    </MilesTechButton>
                  )}
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        const mappedCat = resolveCanonicalCategoryId(term);
                        const isAccessoryCategory =
                          mappedCat != null &&
                          categories.some((c) => c.id === mappedCat);
                        if (isAccessoryCategory) {
                          setInputQuery('');
                          setDebouncedQuery('');
                          const next = new URLSearchParams(searchParams);
                          next.delete('q');
                          next.set('category', mappedCat);
                          setSearchParams(next, { replace: true });
                          setFilter((prev) => ({
                            ...prev,
                            query: '',
                            categoryId: mappedCat,
                            specFacets: {},
                          }));
                        } else {
                          setInputQuery(term);
                          setDebouncedQuery(term);
                        }
                      }}
                      className="cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <>
                <motion.div
                  key={`${filter.categoryId ?? 'all'}-${filter.sortOption}-${activeFacetCount}-${showLimit}`}
                  variants={MT_STAGGER_CONTAINER}
                  initial="hidden"
                  animate="visible"
                  className={`grid grid-cols-2 gap-3.5 sm:grid-cols-3 ${
                    desktopSidebarOpen ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
                  }`}
                >
                  {visibleProducts.map((product) => (
                    <motion.div
                      key={product.id}
                      variants={MT_STAGGER_ITEM}
                      layout="position"
                    >
                      <ProductCard
                        product={product}
                        isWishlisted={wishlistedIds.has(product.id)}
                        isBangla={isBangla}
                        onClick={() => navigate(`/product/${product.id}`)}
                        onAddToCart={(p) => addToCart(p)}
                        onToggleWishlist={toggleWishlist}
                        className="h-full"
                      />
                    </motion.div>
                  ))}
                </motion.div>

                {/* Load More Control when Show Limit Truncates Live Results */}
                {showLimit > 0 && results.length > showLimit && (
                  <div className="flex flex-col items-center gap-2 pt-3">
                    <p className="text-xs text-[#64748B] dark:text-zinc-400">
                      {isBangla
                        ? `${formatNumberLocalized(results.length, true)}টির মধ্যে ${formatNumberLocalized(visibleProducts.length, true)}টি দেখানো হচ্ছে`
                        : `Showing ${visibleProducts.length} of ${results.length} products`}
                    </p>
                    <MilesTechButton
                      variant="outlined"
                      pill
                      onClick={() => setShowLimit((prev) => prev + 12)}
                    >
                      {isBangla ? 'আরও পণ্য দেখুন' : 'Load More Products'}
                    </MilesTechButton>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Live Facet Filter Drawer (shadcn/ui Sheet) */}
      <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <SheetContent
          side="left"
          className="flex w-[88vw] max-w-sm flex-col gap-0 border-[#E2E8F0] bg-white p-0 dark:border-white/10 dark:bg-[#08080A]"
        >
          <SheetHeader className="flex-row items-center justify-between border-b border-[#E2E8F0] px-5 py-4 pr-12 dark:border-white/10">
            <SheetTitle className="text-base font-extrabold text-[#09090B] dark:text-white">
              {isBangla ? 'ফিল্টার ও স্পেসিফিকেশন' : 'Filter & Specs'}
            </SheetTitle>
            {activeFacetCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleResetFacetsOnly}
                className="rounded-lg px-2 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:text-[#E8262B] dark:hover:bg-[#DC2626]/14"
              >
                {isBangla ? 'রিসেট' : 'Reset'}
              </Button>
            )}
          </SheetHeader>

          <div className="mt-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-2">
            <FacetSidebar
              embedded
              facets={liveFacets}
              filter={effectiveFilter}
              isBangla={isBangla}
              activeFacetCount={activeFacetCount}
              onUpdateFilter={setFilter}
              onResetAll={handleResetFacetsOnly}
            />
          </div>

          <SheetFooter className="border-t border-[#E2E8F0] bg-white px-5 py-4 dark:border-white/10 dark:bg-[#08080A]">
            <MilesTechButton
              fullWidth
              onClick={() => setMobileDrawerOpen(false)}
            >
              {isBangla
                ? `${formatNumberLocalized(results.length, true)}টি পণ্য দেখুন`
                : `Show ${results.length} ${results.length === 1 ? 'Product' : 'Products'}`}
            </MilesTechButton>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
};
