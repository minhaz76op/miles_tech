import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { BannerItem, Category, FlashSale, Product } from '../../types/models';
import { formatPrice, toBanglaNumerals } from '../../utils/priceFormatter';
import { getCustomerDisplayPrice } from '../../utils/taobaoImporterUtils';
import {
  MT_EASE_OUT,
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import { Button } from '../ui/button';
import { TransparentProductImage } from '../product/TransparentProductImage';

interface BentoHeroSectionProps {
  products: Product[];
  banners: BannerItem[];
  categories: Category[];
  flashSale: FlashSale;
  isLoading: boolean;
  isBangla: boolean;
  onShopProduct: (productId: string) => void;
  onExploreTech: () => void;
  onSelectCategory: (categoryId: string) => void;
}

const CATEGORY_SPECS_PREVIEW: Record<string, { en: string; bn: string }> = {
  audio: {
    en: 'Hybrid ANC · Bluetooth 5.4 · Low-Latency Gaming',
    bn: 'হাইব্রিড ANC · ব্লুটুথ ৫.৪ · লো-ল্যাটেন্সি গেমিং',
  },
  smartglasses: {
    en: 'Open-Ear Directional Audio · Polarized UV400 · TR90',
    bn: 'ওপেন-ইয়ার অডিও · পোলারাইজড UV400 · TR90 ফ্রেম',
  },
  wearables: {
    en: 'AMOLED Always-On · Bluetooth Calling · 5ATM',
    bn: 'AMOLED অলওয়েজ-অন · ব্লুটুথ কলিং · 5ATM',
  },
  powerbanks: {
    en: '20,000mAh · 65W PD / GaN · Dual USB-C',
    bn: '২০,০০০mAh · ৬৫W PD / GaN · ডুয়াল USB-C',
  },
};

/**
 * Single-Focal Monumental Hardware Hero (Apple / Nothing / Linear aesthetic).
 * Displays ONE iconic spotlight stage on the right (either live Firestore products OR
 * an interactive single-device silhouette switcher across our 4 categories) — eliminating
 * duplicate multi-card grids on the home page while preserving 100% Zero Demo Data.
 */
export const BentoHeroSection: React.FC<BentoHeroSectionProps> = ({
  products,
  banners: _banners,
  categories,
  flashSale: _flashSale,
  isLoading,
  isBangla,
  onShopProduct,
  onExploreTech,
  onSelectCategory,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [slideIdx, setSlideIdx] = useState(0);
  const [catStageIdx, setCatStageIdx] = useState(0);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const spotlightProducts = useMemo(() => {
    if (activeProducts.length === 0) return [] as Product[];
    return [...activeProducts]
      .sort((a, b) => {
        const score = (p: Product) =>
          (p.isFlashSale ? 4 : 0) +
          (p.isBestSeller ? 3 : 0) +
          (p.isFeatured ? 2 : 0) +
          (p.isNewArrival ? 1 : 0);
        return score(b) - score(a) || b.createdAtMillis - a.createdAtMillis;
      })
      .slice(0, 4);
  }, [activeProducts]);

  useEffect(() => {
    if (slideIdx >= spotlightProducts.length) {
      setSlideIdx(0);
    }
  }, [spotlightProducts.length, slideIdx]);

  useEffect(() => {
    if (spotlightProducts.length <= 1 || prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % spotlightProducts.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [spotlightProducts.length, prefersReducedMotion]);

  // Gentle auto-cycle across the 4 hardware silhouettes when Firestore has 0 products
  useEffect(() => {
    if (spotlightProducts.length > 0 || categories.length <= 1 || prefersReducedMotion) {
      return;
    }
    const id = window.setInterval(() => {
      setCatStageIdx((prev) => (prev + 1) % categories.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [spotlightProducts.length, categories.length, prefersReducedMotion]);

  if (isLoading) {
    return (
      <section className="py-8 sm:py-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="shimmer-bg h-4 w-32 rounded-full" />
            <div className="shimmer-bg h-14 w-5/6 rounded-xl" />
            <div className="shimmer-bg h-14 w-2/3 rounded-xl" />
            <div className="shimmer-bg h-5 w-3/4 rounded-lg" />
            <div className="flex gap-3 pt-4">
              <div className="shimmer-bg h-12 w-36 rounded-full" />
              <div className="shimmer-bg h-12 w-32 rounded-full" />
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="shimmer-bg aspect-[16/11] w-full rounded-3xl" />
          </div>
        </div>
      </section>
    );
  }

  const currentProduct = spotlightProducts[slideIdx] ?? null;
  const currentTitle = currentProduct
    ? isBangla && currentProduct.titleBn
      ? currentProduct.titleBn
      : currentProduct.title
    : '';
  const currentImg = currentProduct
    ? currentProduct.imageUrl ||
      currentProduct.galleryUrls?.[0] ||
      currentProduct.images[0] ||
      '/assets/placeholder.png'
    : '';

  const currentHighlights = currentProduct
    ? (currentProduct.specs ?? [])
        .filter((sp) => sp.isHighlight && sp.value)
        .map((sp) => (isBangla && sp.valueBn ? sp.valueBn : sp.value))
        .slice(0, 3)
    : [];

  const activeStageCategory = categories[catStageIdx % Math.max(1, categories.length)];
  const activeStageSpec =
    CATEGORY_SPECS_PREVIEW[activeStageCategory?.id ?? 'audio'];

  return (
    <section
      aria-label="Flagship Hardware Showcase"
      className="pt-2 pb-2 sm:pt-8 lg:pt-12"
    >
      {currentProduct ? (
        /* LIVE FIRESTORE SINGLE-FOCAL PRODUCT SPOTLIGHT */
        <AnimatePresence mode="wait">
          <motion.div
            key={currentProduct.id}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: MT_EASE_OUT }}
            className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12"
          >
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626] dark:bg-[#E8262B]" />
                <span>{currentProduct.brand}</span>
                <span>·</span>
                <span>{currentProduct.categoryName}</span>
              </div>

              <h1 className="mt-4 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#09090B] sm:text-5xl dark:text-white">
                {currentTitle}
              </h1>

              {currentHighlights.length > 0 && (
                <p className="mt-4 text-sm font-medium text-[#475569] sm:text-base dark:text-zinc-400">
                  {currentHighlights.join('  ·  ')}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-baseline gap-3">
                <span className="text-2xl font-bold tracking-tight text-[#09090B] sm:text-3xl dark:text-white">
                  {formatPrice(getCustomerDisplayPrice(currentProduct), isBangla)}
                </span>
                {currentProduct.originalPrice &&
                  currentProduct.originalPrice >
                    getCustomerDisplayPrice(currentProduct) && (
                    <span className="text-sm font-medium text-[#94A3B8] line-through dark:text-zinc-500">
                      {formatPrice(currentProduct.originalPrice, isBangla)}
                    </span>
                  )}
                {currentProduct.discountPercent > 0 && (
                  <span className="text-xs font-bold text-[#DC2626] dark:text-[#E8262B]">
                    {isBangla
                      ? `${toBanglaNumerals(currentProduct.discountPercent)}% ছাড়`
                      : `Save ${currentProduct.discountPercent}%`}
                  </span>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8 sm:gap-4">
                <motion.div
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={MT_SPRING_SNAPPY}
                >
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => onShopProduct(currentProduct.id)}
                    className="h-12 gap-2 rounded-full px-7 text-sm font-semibold"
                  >
                    <span>{isBangla ? 'এখনই কিনুন' : 'Buy Now'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </motion.div>

                <button
                  type="button"
                  onClick={onExploreTech}
                  className="inline-flex h-12 cursor-pointer items-center gap-1.5 px-2 text-sm font-semibold text-[#09090B] transition-colors hover:text-[#DC2626] dark:text-zinc-200 dark:hover:text-[#E8262B]"
                >
                  <span>{isBangla ? 'সব গ্যাজেট দেখুন' : 'Explore Lineup'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                transition={MT_SPRING_SMOOTH}
                onClick={() => onShopProduct(currentProduct.id)}
                className="product-image-well group relative flex aspect-[16/11] w-full cursor-pointer items-center justify-center overflow-hidden rounded-3xl p-7 sm:p-10"
              >
                <TransparentProductImage
                  src={currentImg}
                  alt={currentTitle}
                  fetchPriority="high"
                  className="h-full w-full rounded-2xl object-contain transition-all duration-500 ease-out group-hover:scale-[1.04]"
                />
              </motion.button>

              {spotlightProducts.length > 1 && (
                <div className="mt-4 flex items-center justify-between px-1">
                  <span className="font-mono-tech text-xs font-medium text-[#64748B] dark:text-zinc-500">
                    0{slideIdx + 1} / 0{spotlightProducts.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous spotlight"
                      onClick={() =>
                        setSlideIdx(
                          (prev) =>
                            (prev - 1 + spotlightProducts.length) %
                            spotlightProducts.length
                        )
                      }
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#09090B] transition hover:border-[#09090B] dark:border-white/12 dark:bg-[#0E0E12] dark:text-white dark:hover:border-white/40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next spotlight"
                      onClick={() =>
                        setSlideIdx(
                          (prev) => (prev + 1) % spotlightProducts.length
                        )
                      }
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#09090B] transition hover:border-[#09090B] dark:border-white/12 dark:bg-[#0E0E12] dark:text-white dark:hover:border-white/40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      ) : (
        /* MONUMENTAL SINGLE-FOCAL HARDWARE STAGE (Zero Demo Products — Interactive 1-Object Spotlight) */
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: MT_EASE_OUT }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626] dark:bg-[#E8262B]" />
              <span>
                {isBangla
                  ? 'মাইলস টেক হার্ডওয়্যার'
                  : 'Miles TECH Compact Hardware'}
              </span>
            </div>

            <h1 className="mt-3.5 text-balance text-[34px] font-semibold leading-[1.07] tracking-[-0.035em] text-[#09090B] sm:mt-4 sm:text-5xl lg:text-[56px] dark:text-white">
              {isBangla ? (
                <>
                  স্মার্ট গ্যাজেট।{' '}
                  <span className="text-[#DC2626] dark:text-[#E8262B]">
                    মাইলস এগিয়ে।
                  </span>
                </>
              ) : (
                <>
                  Precision tech.{' '}
                  <span className="block text-[#DC2626] dark:text-[#E8262B]">
                    Zero clutter.
                  </span>
                </>
              )}
            </h1>

            <p className="mt-5 max-w-lg text-pretty text-sm leading-relaxed text-[#475569] sm:text-base dark:text-zinc-400">
              {isBangla
                ? 'ওয়্যারলেস ইয়ারবাড, স্মার্ট গ্লাস, স্মার্টওয়াচ এবং পাওয়ার ব্যাংকের নিখুঁত সংগ্রহ—অফিশিয়াল ওয়ারেন্টি ও সারা বাংলাদেশে দ্রুত ডেলিভারিসহ।'
                : 'Thoughtfully curated Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks—backed by official warranty and nationwide delivery across Bangladesh.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8 sm:gap-4">
              <motion.div
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={MT_SPRING_SNAPPY}
              >
                <Button
                  type="button"
                  size="lg"
                  onClick={onExploreTech}
                  className="h-12 gap-2 rounded-full px-7 text-sm font-semibold"
                >
                  <span>{isBangla ? 'ক্যাটালগ দেখুন' : 'Explore Catalog'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.div>

              {activeStageCategory && (
                <button
                  type="button"
                  onClick={() => onSelectCategory(activeStageCategory.id)}
                  className="inline-flex h-12 cursor-pointer items-center gap-1.5 px-2 text-sm font-semibold text-[#09090B] transition-colors hover:text-[#DC2626] dark:text-zinc-200 dark:hover:text-[#E8262B]"
                >
                  <span>
                    {isBangla
                      ? `${activeStageCategory.nameBn} দেখুন`
                      : `View ${activeStageCategory.nameEn}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </motion.div>

              {/* Right Single-Object Floating Studio Pedestal */}
          <div className="lg:col-span-6">
            {activeStageCategory && (
              <div>
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                  transition={MT_SPRING_SMOOTH}
                  onClick={() => onSelectCategory(activeStageCategory.id)}
                  className="product-image-well group relative flex aspect-[16/11] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl p-7 sm:p-10"
                >
                  <div className="pointer-events-none absolute inset-x-6 top-5 z-10 flex items-center justify-between text-xs font-medium text-[#64748B] dark:text-zinc-500">
                    <span className="font-mono-tech">
                      0{catStageIdx + 1} / 0{Math.max(1, categories.slice(0, 4).length)}
                    </span>
                    <span className="font-semibold text-[#09090B] dark:text-zinc-300">
                      {isBangla
                        ? activeStageCategory.nameBn
                        : activeStageCategory.nameEn}
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeStageCategory.id}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.94, y: 10 }
                      }
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 1.03, y: -8 }
                      }
                      transition={{ duration: 0.34, ease: MT_EASE_OUT }}
                      className="flex h-full w-full flex-col items-center justify-center pt-5"
                    >
                      <img
                        src={activeStageCategory.iconUrl}
                        alt={
                          isBangla
                            ? activeStageCategory.nameBn
                            : activeStageCategory.nameEn
                        }
                        fetchPriority="high"
                        className="h-44 w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.05] sm:h-52"
                      />
                      <p className="mt-4 text-xs font-medium text-[#64748B] dark:text-zinc-400">
                        {isBangla ? activeStageSpec?.bn : activeStageSpec?.en}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </motion.button>

                {/* Minimal 4-Category Hairline Spotlight Switcher (2x2 on mobile for full readability, 4-col on sm+) */}
                <LayoutGroup id="mt-hero-stage-switcher">
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-1.5">
                    {categories.slice(0, 4).map((cat, idx) => {
                      const isCurrent = idx === catStageIdx;
                      return (
                        <motion.button
                          key={cat.id}
                          type="button"
                          whileTap={
                            prefersReducedMotion ? undefined : { scale: 0.97 }
                          }
                          transition={MT_SPRING_SNAPPY}
                          onClick={() => setCatStageIdx(idx)}
                          className={`relative cursor-pointer rounded-xl px-2 py-2.5 text-center text-xs transition-colors ${
                            isCurrent
                              ? 'font-semibold text-[#09090B] dark:text-white'
                              : 'font-medium text-[#64748B] hover:text-[#09090B] dark:text-zinc-500 dark:hover:text-zinc-200'
                          }`}
                        >
                          <span className="block truncate">
                            {isBangla ? cat.nameBn : cat.nameEn}
                          </span>
                          <span className="mt-1.5 block h-[2px] w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-white/10">
                            {isCurrent && (
                              <motion.span
                                layoutId="mt-hero-stage-bar"
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0.12 }
                                    : MT_SPRING_SWITCH
                                }
                                className="block h-full w-full bg-[#DC2626] dark:bg-[#E8262B]"
                              />
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </LayoutGroup>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
