import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  BatteryCharging,
  Bluetooth,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Droplets,
  Eye,
  GitCompareArrows,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import type { ProductVariant, Review } from '../types/models';
import {
  getProductTotalStock,
  isCategoryEquivalent,
  isProductInStock,
} from '../utils/checkoutMath';
import { calculateDiscountPercent } from '../utils/productEditorUtils';
import { getCustomerDisplayPrice } from '../utils/taobaoImporterUtils';
import {
  resolveVariantGalleryIndex,
  sanitizeProductVariants,
} from '../utils/variantUtils';
import {
  extractKeyHighlightSpecs,
  groupProductSpecsBySection,
} from '../utils/specPresets';
import {
  formatDateTime,
  formatNumberLocalized,
  formatPrice,
  toBanglaNumerals,
} from '../utils/priceFormatter';
import {
  AnimatedCollapse,
  MT_EASE_OUT,
  MT_SPRING_SNAPPY,
} from '../components/motion/MotionPrimitives';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { ProductCard } from '../components/product/ProductCard';
import { SpecCompareSheet } from '../components/product/SpecCompareSheet';
import {
  TransparentProductImage,
  useTransparentProductImage,
} from '../components/product/TransparentProductImage';

export const ProductDetailsPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    language,
    isBangla,
    products,
    getProductById,
    subscribeToProductReviews,
    addReview,
    wishlistedIds,
    toggleWishlist,
    cartItemCount,
    addToCart,
    user,
    storeConfig,
    showToast,
  } = useStore();
  const s = getStrings(language);

  const product = productId ? getProductById(productId) : undefined;
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Review composer, Spec Compare sheet & Specs Accordion state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [collapsedSpecSections, setCollapsedSpecSections] = useState<
    Record<string, boolean>
  >({});
  const touchStartXRef = useRef<number | null>(null);

  const [reviews, setReviews] = useState<Review[]>([]);

  const rawGalleryImages = useMemo(() => {
    if (!product) return ['/assets/placeholder.png'];
    const imgs: string[] = [];
    const seen = new Set<string>();
    const addUnique = (url?: string) => {
      const clean = url?.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        imgs.push(clean);
      }
    };
    if (product.imageUrl) addUnique(product.imageUrl);
    product.images.forEach((img) => addUnique(img));
    (product.galleryUrls ?? []).forEach((img) => addUnique(img));
    product.variants.forEach((v) => addUnique(v.imageUrl));
    return imgs.length > 0 ? imgs : ['/assets/placeholder.png'];
  }, [product]);

  const availableVariants = useMemo(() => {
    if (!product) return [];
    return sanitizeProductVariants(
      product.title,
      product.variants,
      product.imageUrl,
      rawGalleryImages
    );
  }, [product, rawGalleryImages]);

  const galleryImages = useMemo(() => {
    const imgs = [...rawGalleryImages];
    const seen = new Set(imgs);
    availableVariants.forEach((v) => {
      const clean = v.imageUrl?.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        imgs.push(clean);
      }
    });
    return imgs.length > 0 ? imgs : ['/assets/placeholder.png'];
  }, [rawGalleryImages, availableVariants]);

  const safeVariantIdx =
    availableVariants.length > 0
      ? Math.min(selectedVariantIdx, availableVariants.length - 1)
      : 0;

  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    if (availableVariants.length === 0) return undefined;
    return availableVariants[safeVariantIdx] ?? availableVariants[0];
  }, [availableVariants, safeVariantIdx]);

  const selectedColor = selectedVariant?.name?.trim() || '';

  const safeActiveImageIdx =
    galleryImages.length > 0
      ? Math.min(activeImageIdx, galleryImages.length - 1)
      : 0;

  const rawActiveImage =
    galleryImages[safeActiveImageIdx] ?? galleryImages[0] ?? '/assets/placeholder.png';
  const {
    resolvedSrc: transparentActiveImage,
    status: activeImageStatus,
    isProcessing: activeImageProcessing,
  } = useTransparentProductImage(rawActiveImage);

  // Reset view state ONLY when navigating to a different productId (never overwrite user color selection on re-renders)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setSelectedVariantIdx(0);
    setQuantity(1);
    const initialImgIdx =
      availableVariants.length > 0
        ? resolveVariantGalleryIndex(
            availableVariants[0],
            0,
            availableVariants,
            galleryImages
          )
        : 0;
    setActiveImageIdx(initialImgIdx);
    setShowReviewForm(false);
    setCompareOpen(false);
    setCollapsedSpecSections({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const handleSelectColorVariant = (variant: ProductVariant, idx: number) => {
    setSelectedVariantIdx(idx);
    setQuantity(1);
    const nextImgIdx = resolveVariantGalleryIndex(
      variant,
      idx,
      availableVariants,
      galleryImages
    );
    setActiveImageIdx(nextImgIdx);
  };

  useEffect(() => {
    if (!product?.id) {
      setReviews([]);
      return;
    }
    return subscribeToProductReviews(product.id, setReviews);
  }, [product?.id, subscribeToProductReviews]);

  const sameCategoryProducts = useMemo(() => {
    if (!product) return [];
    return products.filter(
      (p) =>
        p.isActive &&
        p.id !== product.id &&
        (p.categoryId.toLowerCase() === product.categoryId.toLowerCase() ||
          isCategoryEquivalent(p.categoryId, product.categoryId))
    );
  }, [product, products]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    if (sameCategoryProducts.length >= 2) return sameCategoryProducts;
    return products.filter((p) => p.isActive && p.id !== product.id).slice(0, 4);
  }, [product, products, sameCategoryProducts]);

  const keyHighlightSpecs = useMemo(
    () => (product ? extractKeyHighlightSpecs(product, 4) : []),
    [product]
  );

  const categorizedSpecSections = useMemo(
    () =>
      product
        ? groupProductSpecsBySection(product, selectedVariant?.sku)
        : [],
    [product, selectedVariant?.sku]
  );

  if (!product) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
        <p className="text-base font-semibold text-[var(--on-surface-variant)]">
          {isBangla ? 'পণ্যটি খুঁজে পাওয়া যায়নি' : 'Product not found'}
        </p>
        <MilesTechButton className="mt-4" onClick={() => navigate('/')}>
          {isBangla ? 'হোমে ফিরে যান' : 'Back to Home'}
        </MilesTechButton>
      </div>
    );
  }

  const displayTitle = isBangla && product.titleBn ? product.titleBn : product.title;
  const displayDesc =
    isBangla && product.descriptionBn ? product.descriptionBn : product.description;
  const isWishlisted = wishlistedIds.has(product.id);
  const customerTopPrice = getCustomerDisplayPrice(product);
  const activePrice =
    availableVariants.length > 1 && selectedVariant
      ? Math.max(selectedVariant.price, product.basePrice)
      : customerTopPrice;
  const activeDiscountPercent =
    product.originalPrice && product.originalPrice > activePrice
      ? calculateDiscountPercent(activePrice, product.originalPrice)
      : product.discountPercent;
  const maxStock = selectedVariant
    ? product.inStock
      ? selectedVariant.stockQuantity
      : 0
    : getProductTotalStock(product);
  const isOutOfStock = !isProductInStock(product) || maxStock <= 0;
  const safeActiveImage = rawActiveImage;

  const variantForOrder: ProductVariant | undefined = selectedVariant
    ? {
        ...selectedVariant,
        imageUrl: selectedVariant.imageUrl?.trim() || safeActiveImage,
      }
    : undefined;

  const getHighlightIcon = (specKey: string) => {
    const k = specKey.toLowerCase();
    if (k.includes('battery') || k.includes('playback') || k.includes('capacity') || k.includes('backup')) {
      return BatteryCharging;
    }
    if (k.includes('anc') || k.includes('noise') || k.includes('output') || k.includes('watt') || k.includes('power')) {
      return Zap;
    }
    if (k.includes('water') || k.includes('ip')) {
      return Droplets;
    }
    if (k.includes('lens') || k.includes('display') || k.includes('screen')) {
      return Eye;
    }
    if (k.includes('connect') || k.includes('bluetooth')) {
      return Bluetooth;
    }
    if (k.includes('driver') || k.includes('chip')) {
      return Cpu;
    }
    return Sparkles;
  };

  const handleShare = async () => {
    const shareText = `Check out ${displayTitle} on Miles TECH: ৳${activePrice}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: displayTitle,
          text: shareText,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(`${shareText} — ${window.location.href}`);
        showToast(isBangla ? 'পণ্যের লিংক কপি করা হয়েছে' : 'Product link copied');
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addToCart(product, variantForOrder, quantity);
    const checkoutPath = selectedColor
      ? `/checkout?color=${encodeURIComponent(selectedColor)}`
      : '/checkout';
    if (!user) {
      showToast(
        isBangla
          ? 'অর্ডার সম্পন্ন করতে অনুগ্রহ করে সাইন ইন করুন'
          : 'Please sign in or create an account to place an order'
      );
      navigate(`/login?redirect=${encodeURIComponent(checkoutPath)}`);
    } else {
      navigate(checkoutPath);
    }
  };

  const handleWhatsAppOrder = () => {
    const priceStr = formatPrice(activePrice, isBangla);
    const variantLabel = selectedVariant ? ` (${selectedVariant.name})` : '';
    const text = isBangla
      ? `হ্যালো Miles TECH! আমি অর্ডার করতে চাই: ${displayTitle}${variantLabel} x${quantity} (দাম: ${priceStr})`
      : `Hi Miles TECH! I want to order ${displayTitle}${variantLabel} x${quantity} (Price: ${priceStr}).`;
    window.open(
      `https://api.whatsapp.com/send?phone=${storeConfig.supportWhatsAppNumber}&text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    const ok = await addReview(product.id, reviewRating, reviewComment);
    if (ok) {
      setReviewComment('');
      setReviewRating(5);
      setShowReviewForm(false);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-36 md:pb-16">
      {/* Top Bar (Mobile/WebView) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E2E8F0] bg-white/94 px-3 pb-2.5 backdrop-blur-xl safe-top md:hidden dark:border-white/10 dark:bg-[#000000]/94">
        <button
          type="button"
          aria-label="Back"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={isBangla ? 'কম্পোনেন্ট তুলনা' : 'Compare components'}
            onClick={() => setCompareOpen(true)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)]"
          >
            <GitCompareArrows className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Share"
            onClick={handleShare}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)]"
          >
            <Share2 className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Wishlist"
            onClick={() => toggleWishlist(product)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
          >
            <Heart
              className={`h-5 w-5 transition-transform ${
                isWishlisted
                  ? 'scale-110 fill-[#E8262B] text-[#E8262B]'
                  : 'text-[var(--on-bg)]'
              }`}
            />
          </button>
          <button
            type="button"
            aria-label="Cart"
            onClick={() => navigate('/cart')}
            className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)]"
          >
            <ShoppingCart className="h-5 w-5" />
            {cartItemCount > 0 && (
              <span className="absolute top-1 right-1 flex min-w-[17px] items-center justify-center rounded-full bg-[#E8262B] px-1 py-0.5 text-xs font-bold text-white">
                {formatNumberLocalized(cartItemCount, isBangla)}
              </span>
            )}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-3 md:px-6 md:pt-8">
        {/* Desktop Back + Share row */}
        <div className="mb-4 hidden items-center justify-between md:flex">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)] hover:text-[var(--on-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{isBangla ? 'ফিরে যান' : 'Back'}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--on-surface)] transition hover:border-[#DC2626] hover:text-[#DC2626]"
            >
              <GitCompareArrows className="h-4 w-4" />
              <span>{isBangla ? 'তুলনা করুন' : 'Compare'}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--on-surface)]"
            >
              <Share2 className="h-4 w-4" />
              <span>{isBangla ? 'শেয়ার' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--on-surface)]"
            >
              <Heart
                className={`h-4 w-4 ${
                  isWishlisted ? 'fill-[#E8262B] text-[#E8262B]' : ''
                }`}
              />
              <span>{isBangla ? 'পছন্দ' : 'Wishlist'}</span>
            </button>
          </div>
        </div>

        {/* Main 2-column desktop / stacked mobile layout */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-10">
          {/* 1. Swipeable Image Gallery Pager */}
          <div>
            <div
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (touchStartXRef.current === null || galleryImages.length <= 1) return;
                const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
                const delta = endX - touchStartXRef.current;
                touchStartXRef.current = null;
                if (Math.abs(delta) > 40) {
                  setActiveImageIdx((prev) =>
                    delta < 0
                      ? (prev + 1) % galleryImages.length
                      : (prev - 1 + galleryImages.length) % galleryImages.length
                  );
                }
              }}
              className="product-image-well relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl p-6 sm:p-8"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={`${safeActiveImageIdx}-${safeActiveImage}`}
                  src={transparentActiveImage}
                  alt={selectedColor ? `${displayTitle} - ${selectedColor}` : displayTitle}
                  fetchPriority="high"
                  data-transparent-status={activeImageStatus}
                  data-image-processing={activeImageProcessing ? 'true' : 'false'}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.02 }
                  }
                  transition={{ duration: 0.24, ease: MT_EASE_OUT }}
                  className="product-image-media h-full w-full rounded-2xl bg-transparent object-contain"
                />
              </AnimatePresence>
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveImageIdx(
                        (prev) =>
                          (prev - 1 + galleryImages.length) % galleryImages.length
                      )
                    }
                    className="absolute top-1/2 left-3 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white/90 text-[#09090B] backdrop-blur-md transition hover:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A]/85 dark:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveImageIdx(
                        (prev) => (prev + 1) % galleryImages.length
                      )
                    }
                    className="absolute top-1/2 right-3 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white/90 text-[#09090B] backdrop-blur-md transition hover:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A]/85 dark:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
              {activeDiscountPercent > 0 && (
                <span className="absolute top-4 left-4 z-10 rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-bold text-white shadow">
                  {isBangla
                    ? `${toBanglaNumerals(activeDiscountPercent)}% ছাড়`
                    : `${activeDiscountPercent}% OFF`}
                </span>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="mt-3 flex items-center justify-center gap-2.5">
                {galleryImages.map((img, i) => (
                  <motion.button
                    key={img + i}
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                    transition={MT_SPRING_SNAPPY}
                    onClick={() => setActiveImageIdx(i)}
                    className={`product-image-well flex h-16 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 p-2 transition ${
                      i === safeActiveImageIdx
                        ? '!border-[#DC2626] dark:!border-[#E8262B]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <TransparentProductImage
                      src={img}
                      alt=""
                      className="h-full w-full rounded-md object-contain"
                    />
                  </motion.button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Info, Variants, Quantity, Trust Badges, Desktop Actions */}
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-widest text-[#E8262B] uppercase">
              {product.brand}
            </span>

            <h1 className="mt-1 text-xl font-bold leading-snug text-[var(--on-bg)] md:text-2xl">
              {displayTitle}
            </h1>

            {/* Key Technical Highlights Micro-Spec Grid (3-4 Cards right below title & brand) */}
            {keyHighlightSpecs.length > 0 && (
              <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {keyHighlightSpecs.map((spec) => {
                  const SpecIcon = getHighlightIcon(spec.key);
                  return (
                    <div
                      key={`micro-${spec.key}`}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 dark:border-white/10 dark:bg-[#0E0E12]"
                    >
                      <div className="flex items-center gap-1.5 text-[#64748B] dark:text-zinc-400">
                        <SpecIcon className="h-3.5 w-3.5 shrink-0 text-[#DC2626] dark:text-[#E8262B]" />
                        <span className="truncate text-xs font-semibold">
                          {spec.key}
                        </span>
                      </div>
                      <span className="mt-1.5 line-clamp-2 text-xs font-extrabold text-[#09090B] dark:text-white">
                        {isBangla && spec.valueBn ? spec.valueBn : spec.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Rating & Sold Row */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-variant)] px-2.5 py-1 text-xs">
                <Star className="h-3.5 w-3.5 fill-[#FFB800] text-[#FFB800]" />
                <span className="font-bold text-[var(--on-surface)]">
                  {formatNumberLocalized(product.ratingAvg.toFixed(1), isBangla)}
                </span>
                <span className="text-[var(--on-surface-variant)]">
                  (
                  {isBangla
                    ? `${toBanglaNumerals(product.ratingCount + reviews.length)}টি রিভিউ`
                    : `${product.ratingCount + reviews.length} reviews`}
                  )
                </span>
              </div>

              {product.salesCount > 0 && (
                <span className="text-xs font-medium text-[var(--on-surface-variant)]">
                  {isBangla
                    ? `${toBanglaNumerals(product.salesCount)}+ বিক্রি হয়েছে`
                    : `${product.salesCount}+ sold`}
                </span>
              )}

              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  isOutOfStock
                    ? 'bg-[#E8262B]/15 text-[#E8262B]'
                    : maxStock <= 5
                      ? 'bg-[#FFAB00]/15 text-[#FFAB00]'
                      : 'bg-[#00C853]/15 text-[#00C853]'
                }`}
              >
                {isOutOfStock
                  ? s.stockOutOfStock
                  : maxStock <= 5
                    ? isBangla
                      ? `মাত্র ${toBanglaNumerals(maxStock)}টি বাকি!`
                      : `Only ${maxStock} left!`
                    : s.stockInStock}
              </span>
            </div>

            {/* Price Row */}
            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-[#E8262B]">
                {formatPrice(activePrice, isBangla)}
              </span>
              {product.originalPrice && product.originalPrice > activePrice && (
                <span className="text-base font-medium text-[var(--on-surface-variant)] line-through">
                  {formatPrice(product.originalPrice, isBangla)}
                </span>
              )}
            </div>

            {/* Variant Selector */}
            {availableVariants.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span className="text-[var(--on-surface-variant)]">
                    {isBangla
                      ? 'রঙ / ভ্যারিয়েন্ট নির্বাচন করুন'
                      : `Select ${selectedVariant?.variantType ?? 'Color'}`}
                  </span>
                  <span className="font-bold text-[var(--on-surface)]">
                    {selectedColor}
                    {selectedVariant?.specs ? ` • ${selectedVariant.specs}` : ''}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label={isBangla ? 'রঙ নির্বাচন' : 'Select Color'}
                  className="flex flex-wrap gap-2"
                >
                  {availableVariants.map((variant, idx) => {
                    const selected = safeVariantIdx === idx;
                    const vOut = variant.stockQuantity <= 0;
                    return (
                      <button
                        key={`${variant.variantId}_${idx}`}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectColorVariant(variant, idx)}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-1 dark:focus-visible:ring-[#E8262B] dark:focus-visible:ring-offset-[#08080A] ${
                          selected
                            ? 'border-[#DC2626] bg-[#DC2626]/12 text-[#09090B] ring-1 ring-[#DC2626]/40 dark:border-[#E8262B] dark:bg-[#E8262B]/18 dark:text-white dark:ring-[#E8262B]/45'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--on-surface-variant)] hover:border-[#DC2626]/55 hover:text-[var(--on-surface)] dark:hover:border-[#E8262B]/55'
                        } ${vOut ? 'opacity-50' : ''}`}
                      >
                        {variant.colorHex && (
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-black/25 shadow-xs dark:border-white/35"
                            style={{ backgroundColor: variant.colorHex }}
                          />
                        )}
                        <span>{variant.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper */}
            <div className="mt-5 flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <span className="text-sm font-semibold text-[var(--on-surface)]">
                {isBangla ? 'পরিমাণ' : 'Quantity'}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-variant)] text-[var(--on-surface)] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[24px] text-center text-sm font-bold text-[var(--on-surface)]">
                  {formatNumberLocalized(quantity, isBangla)}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= Math.max(1, maxStock)}
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))
                  }
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-variant)] text-[var(--on-surface)] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Trust Badges & Delivery Card */}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
              <div className="flex flex-col items-center">
                <Truck className="h-6 w-6 text-[#E8262B]" />
                <span className="mt-1.5 text-xs font-bold text-[var(--on-surface)]">
                  {isBangla ? 'দ্রুত ডেলিভারি' : 'Fast Delivery'}
                </span>
                <span className="text-xs text-[var(--on-surface-variant)]">
                  {product.estimatedDeliveryDays}
                </span>
              </div>
              <div className="flex flex-col items-center border-l border-[var(--border)]">
                <ShieldCheck className="h-6 w-6 text-[#E8262B]" />
                <span className="mt-1.5 text-xs font-bold text-[var(--on-surface)]">
                  {isBangla ? 'ওয়ারেন্টি' : 'Warranty'}
                </span>
                <span className="text-xs text-[var(--on-surface-variant)]">
                  {product.warranty}
                </span>
              </div>
            </div>

            {/* Desktop Action Buttons */}
            <div className="mt-6 hidden flex-col gap-3 md:flex">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--on-surface-variant)]">
                <CheckCircle2 className="h-4 w-4 text-[#00C853]" />
                <span>
                  {isBangla
                    ? 'সারাদেশে ক্যাশ অন ডেলিভারি সুবিধা রয়েছে'
                    : 'Cash on Delivery Available Nationwide'}
                </span>
              </div>
              <div className="grid w-full grid-cols-[48px_minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-2.5 lg:gap-3">
                <button
                  type="button"
                  onClick={handleWhatsAppOrder}
                  title="Order via WhatsApp"
                  className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 transition hover:border-[#00C853]"
                >
                  <img
                    src="/assets/ic_whatsapp.png"
                    alt="WhatsApp"
                    className="h-full w-full object-contain"
                  />
                </button>
                <MilesTechButton
                  variant="secondary"
                  fullWidth
                  disabled={isOutOfStock}
                  onClick={() => addToCart(product, variantForOrder, quantity)}
                  className="min-w-0 px-3 text-xs sm:text-sm"
                >
                  {s.actionAddToCart}
                </MilesTechButton>
                <MilesTechButton
                  variant="primary"
                  fullWidth
                  disabled={isOutOfStock}
                  onClick={handleBuyNow}
                  className="min-w-0 px-3 text-xs sm:text-sm"
                >
                  {s.actionBuyNow}
                </MilesTechButton>
              </div>
            </div>
          </div>
        </div>

        {/* Description & Categorized Technical Specifications Accordion */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--on-surface)]">
                  {isBangla ? 'পণ্যের বিবরণ' : 'Product Description'}
                </h2>
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-bold text-[#09090B] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B]"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  <span>{isBangla ? 'স্পেক তুলনা' : 'Compare Specs'}</span>
                </button>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--on-surface-variant)]">
                {displayDesc}
              </p>
            </div>

            {/* Warranty, Delivery & Payment Policy Card */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-sm font-bold text-[var(--on-surface)]">
                {isBangla
                  ? 'ওয়ারেন্টি, ডেলিভারি ও পেমেন্ট'
                  : 'Warranty, Delivery & Payment'}
              </h2>
              <dl className="mt-3 divide-y divide-[var(--border)]/60 text-xs">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'ওয়ারেন্টি' : 'Warranty'}
                  </dt>
                  <dd className="text-right font-bold text-[var(--on-surface)]">
                    {product.warranty}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'ঢাকার ভেতরে ডেলিভারি' : 'Inside Dhaka Delivery'}
                  </dt>
                  <dd className="text-right font-semibold text-[var(--on-surface)]">
                    {formatPrice(storeConfig.deliveryFeeInsideDhaka, isBangla)}{' '}
                    ({product.estimatedDeliveryDays})
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'ঢাকার বাইরে ডেলিভারি' : 'Outside Dhaka Delivery'}
                  </dt>
                  <dd className="text-right font-semibold text-[var(--on-surface)]">
                    {formatPrice(storeConfig.deliveryFeeOutsideDhaka, isBangla)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'ফ্রি ডেলিভারি' : 'Free Delivery'}
                  </dt>
                  <dd className="text-right font-bold text-[#DC2626] dark:text-[#E8262B]">
                    {isBangla
                      ? `${formatPrice(storeConfig.freeDeliveryThreshold, true)}+ অর্ডারে`
                      : `Orders over ${formatPrice(storeConfig.freeDeliveryThreshold, false)}`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'পেমেন্ট মাধ্যম' : 'Payment Methods'}
                  </dt>
                  <dd className="text-right font-semibold text-[var(--on-surface)]">
                    {isBangla ? 'বিকাশ • নগদ • COD' : 'bKash • Nagad • COD'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Full Categorized Specifications Accordion / Table */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--on-surface)]">
                <Box className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <span>
                  {isBangla
                    ? 'সম্পূর্ণ টেকনিক্যাল স্পেসিফিকেশন'
                    : 'Full Technical Specifications'}
                </span>
              </h2>
              <span className="text-xs font-semibold text-[var(--on-surface-variant)]">
                {product.categoryName}
              </span>
            </div>

            {categorizedSpecSections.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--on-surface-variant)]">
                {isBangla
                  ? 'এই পণ্যের বিস্তারিত স্পেসিফিকেশন এখনো যুক্ত করা হয়নি।'
                  : 'Detailed technical specifications will appear here once published.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]/70">
                {categorizedSpecSections.map((section) => {
                  const isOpen = !collapsedSpecSections[section.id];
                  return (
                    <div key={section.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedSpecSections((prev) => ({
                            ...prev,
                            [section.id]: isOpen,
                          }))
                        }
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-left transition hover:bg-[#F1F5F9] dark:bg-[#0E0E12] dark:hover:bg-[#141419]"
                      >
                        <span className="text-xs font-bold text-[#09090B] dark:text-white">
                          {isBangla ? section.titleBn : section.titleEn}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#64748B] transition-transform duration-200 dark:text-zinc-400 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <AnimatedCollapse open={isOpen}>
                        <dl className="mt-1 divide-y divide-[var(--border)]/50 px-1.5 text-sm">
                          {section.items.map((item) => (
                            <div
                              key={`${section.id}-${item.key}`}
                              className="flex items-start justify-between gap-4 py-2.5"
                            >
                              <dt className="flex items-center gap-1.5 text-xs font-medium text-[var(--on-surface-variant)]">
                                {item.isHighlight && (
                                  <Star className="h-3 w-3 shrink-0 fill-[#FFB800] text-[#FFB800]" />
                                )}
                                <span>{item.key}</span>
                              </dt>
                              <dd className="text-right text-xs font-bold text-[var(--on-surface)] sm:text-sm">
                                {isBangla && item.valueBn
                                  ? item.valueBn
                                  : item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </AnimatedCollapse>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Verified Reviews Section */}
        <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                {isBangla ? 'গ্রাহক রিভিউ' : 'Customer Reviews'}
              </h2>
              <p className="text-xs text-[var(--on-surface-variant)]">
                {formatNumberLocalized(reviews.length, isBangla)}{' '}
                {isBangla ? 'টি যাচাইকৃত রিভিউ' : 'verified reviews'}
              </p>
            </div>
            <MilesTechButton
              variant="secondary"
              size="sm"
              onClick={() => setShowReviewForm((v) => !v)}
            >
              {isBangla ? 'রিভিউ লিখুন' : 'Write a Review'}
            </MilesTechButton>
          </div>

          {showReviewForm && (
            <form
              onSubmit={handleSubmitReview}
              className="mt-4 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-variant)]/50 p-4"
            >
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="cursor-pointer p-1"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= reviewRating
                          ? 'fill-[#FFB800] text-[#FFB800]'
                          : 'text-[var(--on-surface-variant)]'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  isBangla
                    ? 'পণ্যটি সম্পর্কে আপনার অভিজ্ঞতা লিখুন...'
                    : 'Share your experience with this gadget...'
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
              />
              <div className="flex justify-end gap-2">
                <MilesTechButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowReviewForm(false)}
                >
                  {s.actionCancel}
                </MilesTechButton>
                <MilesTechButton type="submit" size="sm">
                  {isBangla ? 'জমা দিন' : 'Post Review'}
                </MilesTechButton>
              </div>
            </form>
          )}

          <div className="mt-4 space-y-3">
            {reviews.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--on-surface-variant)]">
                {isBangla
                  ? 'এখনও কোনো রিভিউ নেই। প্রথম রিভিউটি আপনিই লিখুন!'
                  : 'No reviews yet. Be the first to review this gadget!'}
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.reviewId}
                  className="rounded-xl border border-[var(--border)]/70 bg-[var(--surface-variant)]/40 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--on-surface)]">
                        {rev.userName}
                      </span>
                      {rev.isVerifiedPurchase && (
                        <span className="rounded bg-[#00C853]/15 px-1.5 py-0.5 text-xs font-bold text-[#00C853]">
                          {isBangla ? 'যাচাইকৃত' : 'Verified'}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--on-surface-variant)]">
                      {formatDateTime(rev.createdAtMillis)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < rev.rating
                            ? 'fill-[#FFB800] text-[#FFB800]'
                            : 'text-[var(--on-surface-variant)]/30'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--on-surface-variant)]">
                    {rev.comment}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-base font-bold text-[var(--on-bg)]">
              {isBangla ? 'আপনার আরও পছন্দ হতে পারে' : 'You Might Also Like'}
            </h2>
            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
              {relatedProducts.map((rel) => (
                <ProductCard
                  key={rel.id}
                  product={rel}
                  isWishlisted={wishlistedIds.has(rel.id)}
                  isBangla={isBangla}
                  onClick={() => navigate(`/product/${rel.id}`)}
                  onAddToCart={(p) => addToCart(p)}
                  onToggleWishlist={toggleWishlist}
                  className="w-[172px] shrink-0 sm:w-[205px]"
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Fixed Bottom Action Bar (exact parity with ProductBottomActionBar.kt) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/96 px-4 pt-2 pb-3 backdrop-blur-xl safe-bottom md:hidden">
        <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--on-surface-variant)]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#00C853]" />
          <span>
            {isBangla
              ? 'সারাদেশে ক্যাশ অন ডেলিভারি সুবিধা রয়েছে'
              : 'Cash on Delivery Available Nationwide'}
          </span>
        </div>
        <div className="grid w-full grid-cols-[48px_minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-2.5">
          <button
            type="button"
            onClick={handleWhatsAppOrder}
            aria-label="Order via WhatsApp"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-variant)] p-1 active:scale-95"
          >
            <img
              src="/assets/ic_whatsapp.png"
              alt="WhatsApp"
              className="h-full w-full object-contain"
            />
          </button>
          <MilesTechButton
            variant="secondary"
            fullWidth
            disabled={isOutOfStock}
            onClick={() => addToCart(product, variantForOrder, quantity)}
            className="min-w-0 px-3 text-xs sm:text-sm"
          >
            {s.actionAddToCart}
          </MilesTechButton>
          <MilesTechButton
            variant="primary"
            fullWidth
            disabled={isOutOfStock}
            onClick={handleBuyNow}
            className="min-w-0 px-3 text-xs sm:text-sm"
          >
            {s.actionBuyNow}
          </MilesTechButton>
        </div>
      </div>
      {/* Side-by-Side Spec Compare Sheet */}
      <SpecCompareSheet
        open={compareOpen}
        baseProduct={product}
        sameCategoryProducts={sameCategoryProducts}
        isBangla={isBangla}
        onClose={() => setCompareOpen(false)}
        onSelectProduct={(id) => navigate(`/product/${id}`)}
        onAddToCart={(p) => addToCart(p)}
      />
    </div>
  );
};
