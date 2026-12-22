import React, { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { GitCompareArrows, Heart, ShoppingCart, Star, Zap } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types/models';
import { formatPrice, toBanglaNumerals } from '../../utils/priceFormatter';
import { isProductInStock } from '../../utils/checkoutMath';
import { getCustomerDisplayPrice } from '../../utils/taobaoImporterUtils';
import { MT_SPRING_SMOOTH, MT_SPRING_SNAPPY } from '../motion/MotionPrimitives';
import { TransparentProductImage } from './TransparentProductImage';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  isBangla: boolean;
  onClick: () => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  className?: string;
}

/**
 * Luxury Obsidian Hardware Product Card.
 * Dark studio image well (#14151a), zero white boxes, elevated #111216 glass surface,
 * hairline rgba(255,255,255,0.08) border, customer-only ৳ pricing, and aligned
 * Add to Cart + Buy Now actions.
 */
export const ProductCard: React.FC<ProductCardProps> = memo(
  ({
    product,
    isWishlisted,
    isBangla,
    onClick,
    onAddToCart,
    onToggleWishlist,
    className = '',
  }) => {
    const navigate = useNavigate();
    const prefersReducedMotion = useReducedMotion();
    const { compareIds, toggleCompare } = useStore();
    const isCompared = compareIds.has(product.id);
    const displayTitle =
      isBangla && product.titleBn ? product.titleBn : product.title;
    const imageSrc =
      product.imageUrl ||
      product.galleryUrls?.[0] ||
      product.images[0] ||
      '/assets/placeholder.png';
    const displayPrice = getCustomerDisplayPrice(product);
    const outOfStock = !isProductInStock(product);

    const ratingStr = product.ratingAvg.toFixed(1);
    const displayRating = isBangla ? toBanglaNumerals(ratingStr) : ratingStr;

    const highlightedSpecs = (product.specs ?? [])
      .filter((sp) => sp.isHighlight && sp.value)
      .slice(0, 2);

    const specLine =
      highlightedSpecs.length > 0
        ? highlightedSpecs
            .map((sp) => (isBangla && sp.valueBn ? sp.valueBn : sp.value))
            .join(' · ')
        : Object.values(product.specifications)
            .filter((v) => v.trim().length > 0)
            .slice(0, 2)
            .join(' · ') || product.categoryName;

    const colorSwatches = product.variants
      .filter((v) => Boolean(v.colorHex))
      .slice(0, 4);

    // Single restrained corner tag (Discount -> Flash Sale -> New; never "Imported from China")
    const primaryTag =
      product.discountPercent > 0
        ? {
            label: isBangla
              ? `-${toBanglaNumerals(product.discountPercent)}%`
              : `-${product.discountPercent}%`,
            crimson: true,
          }
        : product.isFlashSale
          ? {
              label: isBangla ? 'ফ্ল্যাশ সেল' : 'Flash Sale',
              crimson: true,
            }
          : product.isNewArrival
            ? {
                label: isBangla ? 'নতুন' : 'New',
                crimson: false,
              }
            : null;

    const handleBuyNow = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (outOfStock) return;
      onAddToCart(product);
      navigate('/checkout');
    };

    return (
      <motion.article
        layout="position"
        whileHover={prefersReducedMotion ? undefined : { y: -3 }}
        transition={MT_SPRING_SMOOTH}
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`group flex h-full cursor-pointer flex-col rounded-2xl border border-[#E2E8F0] bg-white p-3.5 transition-all duration-300 hover:border-[#09090B]/25 hover:shadow-md dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-[#E8262B]/45 dark:hover:shadow-[0_18px_40px_-16px_rgba(232,38,43,0.24)] ${className}`}
      >
        {/* Dark-Matched Studio Image Container (Consistent Square Aspect + Zero White Box) */}
        <div className="product-image-well relative flex aspect-square w-full shrink-0 items-center justify-center overflow-hidden rounded-xl p-3.5 sm:p-4">
          <TransparentProductImage
            src={imageSrc}
            alt={displayTitle}
            loading="lazy"
            decoding="async"
            className="h-full w-full max-h-full max-w-full rounded-xl object-contain object-center transition-all duration-500 ease-out group-hover:scale-[1.05]"
          />

          {/* Single Minimal Top-Left Badge */}
          {primaryTag && !outOfStock && (
            <span
              className={`absolute top-2.5 left-2.5 z-10 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                primaryTag.crimson
                  ? 'bg-[#DC2626] text-white shadow-[0_6px_16px_-4px_rgba(232,38,43,0.65)] dark:bg-[#E8262B]'
                  : 'border border-[#E2E8F0] bg-white/95 text-[#09090B] dark:border-white/15 dark:bg-[#070709]/85 dark:text-white'
              }`}
            >
              {primaryTag.label}
            </span>
          )}

          {/* Quiet Top-Right Wishlist & Compare Action Stack */}
          <div className="absolute top-2.5 right-2.5 z-10 flex flex-col items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
              transition={MT_SPRING_SNAPPY}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product);
              }}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white/95 backdrop-blur-md transition-opacity dark:border-white/[0.12] dark:bg-[#070709]/80 ${
                isWishlisted
                  ? 'opacity-100'
                  : 'opacity-85 group-hover:opacity-100'
              }`}
            >
              <Heart
                className={`h-4 w-4 transition-colors ${
                  isWishlisted
                    ? 'fill-[#DC2626] text-[#DC2626] dark:fill-[#E8262B] dark:text-[#E8262B]'
                    : 'text-[#64748B] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white'
                }`}
              />
            </motion.button>

            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
              transition={MT_SPRING_SNAPPY}
              aria-pressed={isCompared}
              aria-label={
                isCompared
                  ? isBangla
                    ? 'তুলনা থেকে সরান'
                    : 'Remove from compare'
                  : isBangla
                    ? 'কম্পোনেন্ট তুলনা করুন'
                    : 'Compare components'
              }
              title={
                isCompared
                  ? isBangla
                    ? 'তুলনায় যুক্ত আছে'
                    : 'In Compare'
                  : isBangla
                    ? 'তুলনায় যোগ করুন'
                    : 'Add to Compare'
              }
              onClick={(e) => {
                e.stopPropagation();
                toggleCompare(product);
              }}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-all ${
                isCompared
                  ? 'border-[#DC2626] bg-[#DC2626] text-white opacity-100 dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white/95 text-[#64748B] opacity-80 hover:border-[#DC2626] hover:text-[#DC2626] group-hover:opacity-100 dark:border-white/[0.12] dark:bg-[#070709]/80 dark:text-zinc-400 dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
            </motion.button>
          </div>

          {/* Out of Stock Overlay */}
          {outOfStock && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#070709]/65 backdrop-blur-[2px]">
              <span className="rounded-full border border-white/15 bg-[#111216]/95 px-3 py-1 text-xs font-semibold text-white">
                {isBangla ? 'স্টক শেষ' : 'Out of Stock'}
              </span>
            </div>
          )}
        </div>

        {/* Metadata Row: Brand + Swatches + Rating */}
        <div className="mt-3.5 flex h-5 items-center justify-between gap-2 text-xs text-[#64748B] dark:text-zinc-400">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium">{product.brand}</span>
            {colorSwatches.length > 1 && (
              <div className="flex shrink-0 items-center gap-1">
                {colorSwatches.map((v) => (
                  <span
                    key={v.variantId}
                    title={v.name}
                    className="h-2.5 w-2.5 rounded-full border border-black/15 dark:border-white/25"
                    style={{ backgroundColor: v.colorHex }}
                  />
                ))}
              </div>
            )}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#09090B] dark:text-zinc-200">
            <Star className="h-3 w-3 fill-[#FFB800] text-[#FFB800]" />
            <span className="tabular-nums">{displayRating}</span>
          </span>
        </div>

        {/* Title */}
        <h3 className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-[#09090B] transition-colors group-hover:text-[#DC2626] dark:text-white dark:group-hover:text-[#E8262B]">
          {displayTitle}
        </h3>

        {/* Quiet Single-Line Spec Summary */}
        <p className="mt-1 min-h-[1rem] truncate text-xs text-[#64748B] dark:text-zinc-400">
          {specLine}
        </p>

        {/* Customer-Only ৳ Selling Price */}
        <div className="mt-auto pt-3">
          <div className="flex min-h-[1.75rem] items-baseline gap-2">
            <span className="tabular-nums text-base font-bold tracking-tight text-[#09090B] dark:text-white">
              {formatPrice(displayPrice, isBangla)}
            </span>
            {product.originalPrice && product.originalPrice > displayPrice && (
              <span className="tabular-nums text-xs text-[#94A3B8] line-through dark:text-zinc-500">
                {formatPrice(product.originalPrice, isBangla)}
              </span>
            )}
          </div>

          {/* Aligned Dual Action Row: Add to Cart + Buy Now */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <motion.button
              type="button"
              whileTap={prefersReducedMotion || outOfStock ? undefined : { scale: 0.96 }}
              transition={MT_SPRING_SNAPPY}
              disabled={outOfStock}
              aria-label={isBangla ? 'কার্টে যোগ করুন' : 'Add to Cart'}
              onClick={(e) => {
                e.stopPropagation();
                onAddToCart(product);
              }}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#09090B]/30 hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-100 dark:hover:border-white/25 dark:hover:bg-white/[0.08]"
            >
              <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{isBangla ? 'কার্ট' : 'Add'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={prefersReducedMotion || outOfStock ? undefined : { scale: 0.96 }}
              transition={MT_SPRING_SNAPPY}
              disabled={outOfStock}
              aria-label={isBangla ? 'এখনই কিনুন' : 'Buy Now'}
              onClick={handleBuyNow}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#DC2626] px-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-6px_rgba(232,38,43,0.55)] transition-all hover:bg-[#B91C1C] hover:shadow-[0_10px_24px_-4px_rgba(232,38,43,0.7)] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#E8262B] dark:hover:bg-[#DC2626]"
            >
              <Zap className="h-3 w-3 shrink-0" />
              <span className="truncate">{isBangla ? 'কিনুন' : 'Buy Now'}</span>
            </motion.button>
          </div>
        </div>
      </motion.article>
    );
  }
);

ProductCard.displayName = 'ProductCard';
