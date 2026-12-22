import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  CreditCard,
  PackageOpen,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import type { FilterCriteria, Product, SortOption } from '../types/models';
import {
  filterAndSortProducts,
  isCategoryEquivalent,
} from '../utils/checkoutMath';
import { formatNumberLocalized } from '../utils/priceFormatter';
import {
  MT_EASE_OUT,
  MT_SPRING_HOVER,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
  MT_STAGGER_CONTAINER,
  MT_STAGGER_ITEM,
} from '../components/motion/MotionPrimitives';
import { BentoHeroSection } from '../components/home/BentoHeroSection';
import { FlashSaleSection } from '../components/home/FlashSaleSection';
import { OPEN_INSTANT_SEARCH_EVENT } from '../components/layout/AppShell';
import { ProductCard } from '../components/product/ProductCard';
import { DarazSortBar } from '../components/search/DarazSortBar';
import { FilterBottomSheet } from '../components/search/FilterBottomSheet';
import { Button } from '../components/ui/button';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const discoverRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const {
    language,
    isBangla,
    banners,
    categories,
    products,
    isProductsLoading,
    productsError,
    flashSale,
    wishlistedIds,
    addToCart,
    toggleWishlist,
  } = useStore();
  const s = getStrings(language);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [hoveredCatKey, setHoveredCatKey] = useState<string | null>(null);
  const [discoverSort, setDiscoverSort] = useState<SortOption>('POPULARITY');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const openHeaderInstantSearch = (categoryId: string | null = null) => {
    window.dispatchEvent(
      new CustomEvent(OPEN_INSTANT_SEARCH_EVENT, { detail: { categoryId } })
    );
  };

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    categories.forEach((cat) => {
      const count = activeProducts.filter(
        (p) =>
          p.categoryId.toLowerCase() === cat.id.toLowerCase() ||
          isCategoryEquivalent(p.categoryId, cat.id) ||
          isCategoryEquivalent(p.categoryName, cat.id)
      ).length;
      map.set(cat.id, count);
    });
    return map;
  }, [activeProducts, categories]);

  const flashSaleProducts = useMemo(
    () => activeProducts.filter((p) => p.isFlashSale),
    [activeProducts]
  );

  const bestSellers = useMemo(
    () =>
      activeProducts
        .filter((p) => p.isBestSeller)
        .sort((a, b) => b.salesCount - a.salesCount),
    [activeProducts]
  );

  const newArrivals = useMemo(
    () =>
      activeProducts
        .filter((p) => p.isNewArrival)
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis),
    [activeProducts]
  );

  const discoverFilter = useMemo<FilterCriteria>(
    () => ({
      query: '',
      categoryId: selectedCategoryId,
      brand: null,
      minPrice,
      maxPrice,
      inStockOnly,
      sortOption: discoverSort,
    }),
    [selectedCategoryId, minPrice, maxPrice, inStockOnly, discoverSort]
  );

  const discoverProducts = useMemo(
    () => filterAndSortProducts(products, discoverFilter),
    [products, discoverFilter]
  );

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId]
  );

  const sectionTitle = selectedCategory
    ? isBangla
      ? selectedCategory.nameBn
      : selectedCategory.nameEn
    : s.sectionAllProducts;

  const activeFilterCount =
    (selectedCategoryId ? 1 : 0) +
    (discoverSort !== 'POPULARITY' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (minPrice != null || maxPrice != null ? 1 : 0);

  const handleSelectCategory = (catId: string | null) => {
    setSelectedCategoryId(catId);
  };

  const handleResetAllFilters = () => {
    setSelectedCategoryId(null);
    setDiscoverSort('POPULARITY');
    setInStockOnly(false);
    setMinPrice(null);
    setMaxPrice(null);
  };

  const handleQuickAdd = (product: Product) => addToCart(product);

  const scrollToDiscover = () => {
    discoverRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const switchTransition = prefersReducedMotion
    ? { duration: 0.1 }
    : MT_SPRING_SWITCH;
  const hoverTransition = prefersReducedMotion
    ? { duration: 0.08 }
    : MT_SPRING_HOVER;

  return (
    <div className="min-h-[100dvh] pb-32 md:pb-20">
      <div className="mx-auto max-w-7xl space-y-10 px-4 pt-4 sm:space-y-12 sm:px-6 md:pt-2 lg:px-8">
        {/* Airy Mobile Quick Search & Filter Pill (keeps Brand Header spacious and uncluttered) */}
        <div className="flex items-center gap-2 md:hidden">
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            transition={MT_SPRING_SNAPPY}
            onClick={() => openHeaderInstantSearch(selectedCategoryId)}
            aria-label={s.actionSearch}
            className="flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-left transition-colors active:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12]"
          >
            <Search className="h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#E8262B]" />
            <span className="truncate text-sm font-medium text-[#475569] dark:text-zinc-300">
              {s.actionSearch}
            </span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            transition={MT_SPRING_SNAPPY}
            aria-label={isBangla ? 'ফিল্টার' : 'Filters'}
            onClick={() => setFilterSheetOpen(true)}
            className={`relative flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors ${
              activeFilterCount > 0
                ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                : 'border-[#E2E8F0] bg-white text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{isBangla ? 'ফিল্টার' : 'Filter'}</span>
            {activeFilterCount > 0 && (
              <span className="font-mono-tech flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white/25 px-1 text-xs font-bold text-white">
                {formatNumberLocalized(activeFilterCount, isBangla)}
              </span>
            )}
          </motion.button>
        </div>

        {/* ================= SECTION 1: FLAGSHIP HERO STAGE ================= */}
        <BentoHeroSection
          products={products}
          banners={banners}
          categories={categories}
          flashSale={flashSale}
          isLoading={isProductsLoading}
          isBangla={isBangla}
          onShopProduct={(id) => navigate(`/product/${id}`)}
          onExploreTech={scrollToDiscover}
          onSelectCategory={(catId) => {
            handleSelectCategory(catId);
            scrollToDiscover();
          }}
        />

        {/* Live Flash Sale Rail (Strictly rendered only when live Firestore flash sale items exist) */}
        {selectedCategoryId === null &&
          flashSaleProducts.length > 0 && (
            <FlashSaleSection
              flashSale={flashSale}
              products={flashSaleProducts}
              wishlistedIds={wishlistedIds}
              isBangla={isBangla}
              viewAllLabel={s.actionViewAll}
              onProductClick={(id) => navigate(`/product/${id}`)}
              onAddToCart={handleQuickAdd}
              onToggleWishlist={toggleWishlist}
              onViewAll={() => navigate('/search')}
            />
          )}

        {/* ================= SECTION 2: INTERACTIVE CATEGORY & SPEC DISCOVERY BAR + LIVE CATALOG ================= */}
        <section
          ref={discoverRef}
          id="discover-tech"
          className="scroll-mt-24 space-y-5"
        >
          {/* Header Row */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[#09090B] sm:text-3xl dark:text-white">
                  {sectionTitle}
                </h2>
                <span className="font-mono-tech text-xs font-medium text-[#64748B] dark:text-zinc-500">
                  ({formatNumberLocalized(discoverProducts.length, isBangla)})
                </span>
              </div>
              <p className="mt-1 text-sm text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? 'ক্যাটাগরি, স্পেসিফিকেশন ও দাম অনুযায়ী সরাসরি লাইভ ইনভেন্টরি ফিল্টার করুন'
                  : 'Filter live inventory by hardware category, technical specs, and price'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                transition={MT_SPRING_SNAPPY}
                onClick={() => openHeaderInstantSearch(selectedCategoryId)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#0E0E12] dark:text-white dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
              >
                <Search className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#E8262B]" />
                <span>{isBangla ? 'পণ্য খুঁজুন' : 'Search Gadgets'}</span>
              </motion.button>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    selectedCategoryId
                      ? `/search?category=${encodeURIComponent(selectedCategoryId)}`
                      : '/search'
                  )
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-[#09090B] transition-colors hover:text-[#DC2626] dark:text-zinc-300 dark:hover:text-[#E8262B]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>
                  {isBangla ? 'অ্যাডভান্সড স্পেক ফিল্টার' : 'Advanced Spec Filters'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive Category Selector Pills (Replaces redundant 4-card image grid) */}
          <LayoutGroup id="mt-home-cat-selector">
            <div
              onMouseLeave={() => setHoveredCatKey(null)}
              onPointerLeave={() => setHoveredCatKey(null)}
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
            >
              {[
                {
                  id: null as string | null,
                  key: 'all',
                  label: isBangla ? 'সব গ্যাজেট' : 'All',
                  count: activeProducts.length,
                },
                ...categories.slice(0, 4).map((cat) => ({
                  id: cat.id as string | null,
                  key: cat.id,
                  label: isBangla ? cat.nameBn : cat.nameEn,
                  count: categoryCounts.get(cat.id) ?? 0,
                })),
              ].map((pill) => {
                const isActive = selectedCategoryId === pill.id;
                const isHovered = hoveredCatKey === pill.key && !isActive;

                return (
                  <motion.button
                    key={pill.key}
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                    transition={hoverTransition}
                    onMouseEnter={() => setHoveredCatKey(pill.key)}
                    onPointerEnter={() => setHoveredCatKey(pill.key)}
                    onClick={() => handleSelectCategory(pill.id)}
                    className={`relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs transition-colors ${
                      isActive
                        ? 'border-[#DC2626] font-semibold text-white dark:border-[#E8262B]'
                        : 'border-[#E2E8F0] bg-white font-medium text-[#475569] hover:text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    <AnimatePresence>
                      {isHovered && (
                        <motion.span
                          key="home-cat-hover"
                          layoutId="mt-home-cat-hover"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={hoverTransition}
                          className="pointer-events-none absolute inset-0 rounded-full bg-[#F8FAFC] dark:bg-[#18181F]"
                        />
                      )}
                    </AnimatePresence>

                    {isActive && (
                      <motion.span
                        layoutId="mt-home-cat-active"
                        transition={switchTransition}
                        className="pointer-events-none absolute inset-0 rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                      />
                    )}

                    <span className="relative z-10">{pill.label}</span>
                    <span
                      className={`font-mono-tech relative z-10 rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#141419] dark:text-zinc-400'
                      }`}
                    >
                      {formatNumberLocalized(pill.count, isBangla)}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </LayoutGroup>

          {/* Hairline Sort Bar */}
          <DarazSortBar
            sortOption={discoverSort}
            inStockOnly={inStockOnly}
            activeFilterCount={activeFilterCount}
            isBangla={isBangla}
            onSortChange={setDiscoverSort}
            onToggleInStock={() => setInStockOnly((v) => !v)}
            onOpenFilterSheet={() => setFilterSheetOpen(true)}
          />

          {/* Live Product Grid or Refined Empty State */}
          {isProductsLoading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#E2E8F0] p-3 dark:border-white/10"
                >
                  <div className="shimmer-bg aspect-square w-full rounded-xl" />
                  <div className="shimmer-bg mt-3 h-3 w-1/3 rounded" />
                  <div className="shimmer-bg mt-2 h-4 w-full rounded" />
                  <div className="shimmer-bg mt-3 h-5 w-1/2 rounded" />
                </div>
              ))}
            </div>
          ) : discoverProducts.length === 0 ? (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: MT_EASE_OUT }}
              className="rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-16 text-center sm:py-20 dark:border-white/10 dark:bg-[#08080A]"
            >
              <div className="mx-auto flex max-w-md flex-col items-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-[#E8262B]">
                  <PackageOpen className="h-5 w-5" strokeWidth={1.8} />
                </div>

                <h3 className="mt-5 text-xl font-semibold tracking-tight text-[#09090B] dark:text-white">
                  {productsError
                    ? isBangla
                      ? 'ডাটাবেস সংযোগ ত্রুটি'
                      : 'Catalog temporarily unavailable'
                    : selectedCategoryId || activeFilterCount > 0
                      ? isBangla
                        ? 'কোনো পণ্য পাওয়া যায়নি'
                        : 'No matching hardware found'
                      : isBangla
                        ? 'নতুন গ্যাজেট শীঘ্রই আসছে'
                        : 'New hardware arriving soon'}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-zinc-400">
                  {productsError
                    ? productsError
                    : selectedCategoryId || activeFilterCount > 0
                      ? isBangla
                        ? `${sectionTitle} ফিল্টারে বর্তমানে কোনো পণ্য নেই। ফিল্টার রিসেট করে আবার দেখুন।`
                        : `No live products match your current selection for ${sectionTitle}. Try resetting filters.`
                      : isBangla
                        ? 'আমাদের ওয়্যারলেস ইয়ারবাড, স্মার্ট গ্লাস, স্মার্টওয়াচ এবং পাওয়ার ব্যাংক সংগ্রহ শীঘ্রই লাইভ হচ্ছে।'
                        : 'Our next release of Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks is being prepared.'}
                </p>

                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  {(selectedCategoryId || activeFilterCount > 0) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={handleResetAllFilters}
                      className="h-11 gap-1.5 rounded-full px-5 text-sm font-semibold"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>
                        {isBangla ? 'সব ফিল্টার রিসেট করুন' : 'Reset Filters'}
                      </span>
                    </Button>
                  )}

                  <motion.div
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                    transition={MT_SPRING_SNAPPY}
                  >
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => navigate('/categories')}
                      className="h-11 gap-2 rounded-full px-6 text-sm font-semibold"
                    >
                      <Compass className="h-4 w-4" />
                      <span>
                        {isBangla ? 'ক্যাটাগরি দেখুন' : 'Browse Categories'}
                      </span>
                    </Button>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`${selectedCategoryId ?? 'all'}-${discoverSort}-${inStockOnly ? '1' : '0'}`}
              variants={MT_STAGGER_CONTAINER}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5"
            >
              {discoverProducts.map((product) => (
                <motion.div
                  key={product.id}
                  variants={MT_STAGGER_ITEM}
                  layout={!prefersReducedMotion ? 'position' : undefined}
                >
                  <ProductCard
                    product={product}
                    isWishlisted={wishlistedIds.has(product.id)}
                    isBangla={isBangla}
                    onClick={() => navigate(`/product/${product.id}`)}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={toggleWishlist}
                    className="h-full"
                  />
                </motion.div>
              ))}
            </motion.div>
          )}
        </section>

        {/* Live Curated Rails (Strictly shown ONLY when real Firestore Best Sellers / New Arrivals exist) */}
        {selectedCategoryId === null &&
          bestSellers.length > 0 && (
            <section>
              <div className="mb-5 flex items-baseline justify-between">
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-2xl dark:text-white">
                  {s.sectionBestSellers}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/search?sort=POPULARITY')}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] dark:text-[#E8262B]"
                >
                  <span>{s.actionViewAll}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                {bestSellers.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistedIds.has(product.id)}
                    isBangla={isBangla}
                    onClick={() => navigate(`/product/${product.id}`)}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={toggleWishlist}
                    className="w-[210px] shrink-0 sm:w-[255px]"
                  />
                ))}
              </div>
            </section>
          )}

        {selectedCategoryId === null &&
          newArrivals.length > 0 && (
            <section className="deferred-section">
              <div className="mb-5 flex items-baseline justify-between">
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-2xl dark:text-white">
                  {s.sectionNewArrivals}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/search?sort=NEWEST')}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] dark:text-[#E8262B]"
                >
                  <span>{s.actionViewAll}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                {newArrivals.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistedIds.has(product.id)}
                    isBangla={isBangla}
                    onClick={() => navigate(`/product/${product.id}`)}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={toggleWishlist}
                    className="w-[210px] shrink-0 sm:w-[255px]"
                  />
                ))}
              </div>
            </section>
          )}

        {/* ================= SECTION 3: COMPACT SERVICE & TRUST STRIP ================= */}
        <section
          aria-label="Warranty, Delivery and Payment"
          className="grid grid-cols-1 gap-5 border-t border-[#E2E8F0] pt-8 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[#E2E8F0] dark:border-white/10 dark:sm:divide-white/10"
        >
          <div className="flex items-center gap-3.5 sm:pr-6">
            <ShieldCheck
              className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#E8262B]"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-xs font-semibold text-[#09090B] dark:text-white">
                {isBangla ? 'অফিশিয়াল ওয়ারেন্টি' : 'Official Warranty'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? 'প্রতিটি পণ্যে যাচাইকৃত ব্র্যান্ড সুরক্ষা'
                  : 'Verified replacement & brand coverage'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 sm:px-6">
            <Truck
              className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#E8262B]"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-xs font-semibold text-[#09090B] dark:text-white">
                {isBangla ? 'সারা বাংলাদেশে এক্সপ্রেস' : 'Nationwide Express'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? 'ঢাকা ৳৭০ · বাইরে ৳১৩০ · ৳৩,০০০+ ফ্রি'
                  : 'Dhaka ৳70 · Outside ৳130 · Free ৳3,000+'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 sm:pl-6">
            <CreditCard
              className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#E8262B]"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-xs font-semibold text-[#09090B] dark:text-white">
                {isBangla ? 'বিকাশ · নগদ · COD' : 'bKash · Nagad · COD'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? 'স্বচ্ছ ক্যাশআউট হিসাব ও ক্যাশ অন ডেলিভারি'
                  : 'Transparent MFS & Cash on Delivery'}
              </p>
            </div>
          </div>
        </section>
      </div>

      <FilterBottomSheet
        open={filterSheetOpen}
        categories={categories}
        currentFilter={discoverFilter}
        isBangla={isBangla}
        onApply={(next) => {
          setSelectedCategoryId(next.categoryId);
          setDiscoverSort(next.sortOption);
          setInStockOnly(next.inStockOnly);
          setMinPrice(next.minPrice);
          setMaxPrice(next.maxPrice);
        }}
        onClose={() => setFilterSheetOpen(false)}
      />
    </div>
  );
};
