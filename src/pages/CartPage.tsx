import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import { formatNumberLocalized, formatPrice } from '../utils/priceFormatter';
import {
  MT_EASE_OUT,
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
} from '../components/motion/MotionPrimitives';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { TransparentProductImage } from '../components/product/TransparentProductImage';
import { GlassModal } from '../components/ui/GlassDialog';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    language,
    isBangla,
    cartSummary,
    updateCartQuantity,
    removeCartItem,
    clearCart,
    applyCoupon,
    removeCoupon,
    user,
    storeConfig,
    showToast,
  } = useStore();
  const s = getStrings(language);

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);

  const hasItems = cartSummary.items.length > 0;
  const remainingForFreeDelivery = Math.max(
    0,
    storeConfig.freeDeliveryThreshold - cartSummary.subtotal
  );

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponError(null);
    setIsApplyingCoupon(true);
    const res = await applyCoupon(couponInput);
    setIsApplyingCoupon(false);
    if (res.ok) {
      setCouponError(null);
      setCouponInput('');
      showToast(
        isBangla
          ? `প্রোমো প্রয়োগ সফল! ${formatPrice(res.discount ?? 0, true)} ছাড়!`
          : `Promo applied: ${formatPrice(res.discount ?? 0)} off!`
      );
    } else {
      setCouponError(
        res.error ??
          (isBangla ? 'অবৈধ প্রোমো কোড।' : 'Invalid promo code.')
      );
    }
  };

  return (
    <div className="min-h-[100dvh] pb-56 md:pb-16">
      <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 md:pt-10">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#09090B] sm:text-3xl dark:text-white">
              {s.navCart}{' '}
              <span className="font-mono-tech text-base font-medium text-[#64748B] dark:text-zinc-500">
                ({formatNumberLocalized(cartSummary.totalItemCount, isBangla)})
              </span>
            </h1>
          </div>
          {hasItems && (
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#475569] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isBangla ? 'কার্ট খালি করুন' : 'Clear Cart'}</span>
            </button>
          )}
        </div>

        {!hasItems ? (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: MT_EASE_OUT }}
            className="flex flex-col items-center rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-20 text-center dark:border-white/10 dark:bg-[#08080A]"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-[#E8262B]">
              <ShoppingCart className="h-6 w-6" strokeWidth={1.8} />
            </div>
            <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#09090B] dark:text-white">
              {s.errorEmptyCart}
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'আমাদের প্রিমিয়াম স্মার্ট গ্যাজেটগুলো দেখুন এবং কেনাকাটা শুরু করুন!'
                : 'Explore our compact smart hardware lineup and start shopping.'}
            </p>
            <MilesTechButton pill className="mt-7" onClick={() => navigate('/')}>
              {isBangla ? 'কেনাকাটা শুরু করুন' : 'Start Shopping'}
            </MilesTechButton>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Cart Items List */}
            <div className="space-y-3 lg:col-span-2">
              {/* Free Delivery Progress */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#09090B] dark:text-white">
                    {remainingForFreeDelivery === 0
                      ? isBangla
                        ? 'আপনি ফ্রি ডেলিভারি অর্জন করেছেন'
                        : 'Free nationwide delivery unlocked'
                      : isBangla
                        ? `ফ্রি ডেলিভারির জন্য আরও ${formatPrice(remainingForFreeDelivery, true)} যোগ করুন`
                        : `Add ${formatPrice(remainingForFreeDelivery)} more for free delivery`}
                  </span>
                  <span className="font-mono-tech font-bold text-[#DC2626] dark:text-[#E8262B]">
                    {formatNumberLocalized(
                      Math.min(
                        100,
                        Math.round(
                          (cartSummary.subtotal /
                            storeConfig.freeDeliveryThreshold) *
                            100
                        )
                      ),
                      isBangla
                    )}
                    %
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                    initial={false}
                    animate={{
                      width: `${Math.min(
                        100,
                        (cartSummary.subtotal /
                          storeConfig.freeDeliveryThreshold) *
                          100
                      )}%`,
                    }}
                    transition={
                      prefersReducedMotion ? { duration: 0.01 } : MT_SPRING_SMOOTH
                    }
                  />
                </div>
              </div>

              <AnimatePresence initial={false}>
              {cartSummary.items.map((item) => {
                const title = isBangla && item.titleBn ? item.titleBn : item.title;
                return (
                  <motion.div
                    key={item.id}
                    layout={!prefersReducedMotion ? 'position' : undefined}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, transition: { duration: 0.16, ease: MT_EASE_OUT } }
                    }
                    transition={MT_SPRING_SMOOTH}
                    className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 dark:border-white/10 dark:bg-[#0E0E12]"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${item.productId}`)}
                      className="product-image-well flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl p-2"
                    >
                      <TransparentProductImage
                        src={item.imageUrl}
                        alt={title}
                        className="h-full w-full rounded-lg object-contain"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-sm font-semibold text-[#09090B] dark:text-white">
                          {title}
                        </h3>
                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={() => removeCartItem(item.id)}
                          className="shrink-0 cursor-pointer rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:bg-[#DC2626]/15 dark:hover:text-[#E8262B]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {item.variantName && (
                        <span className="mt-1 inline-block rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
                          {item.variantName}
                        </span>
                      )}

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-base font-bold text-[#DC2626] dark:text-[#E8262B]">
                          {formatPrice(item.price * item.quantity, isBangla)}
                        </span>

                        <div className="flex items-center gap-2">
                          <motion.button
                            type="button"
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                            transition={MT_SPRING_SNAPPY}
                            aria-label="Decrease"
                            onClick={() =>
                              updateCartQuantity(item.id, item.quantity - 1)
                            }
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] transition hover:border-[#09090B]/30 dark:border-white/10 dark:bg-[#141419] dark:text-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </motion.button>
                          <span className="font-mono-tech min-w-[24px] text-center text-xs font-bold text-[#09090B] dark:text-white">
                            {formatNumberLocalized(item.quantity, isBangla)}
                          </span>
                          <motion.button
                            type="button"
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                            transition={MT_SPRING_SNAPPY}
                            aria-label="Increase"
                            disabled={item.quantity >= item.stockAvailable}
                            onClick={() =>
                              updateCartQuantity(item.id, item.quantity + 1)
                            }
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] transition hover:border-[#09090B]/30 disabled:opacity-40 dark:border-white/10 dark:bg-[#141419] dark:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </motion.button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>

            {/* Right Column: Coupon & Summary */}
            <div className="space-y-4">
              {/* Coupon Box */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
                <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-[#09090B] dark:text-white">
                  <Tag className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                  <span>{isBangla ? 'প্রোমো কোড' : 'Promo Coupon'}</span>
                </div>

                {cartSummary.couponCode ? (
                  <div className="flex items-center justify-between rounded-xl border border-[#DC2626]/35 bg-white px-3 py-2.5 dark:border-[#E8262B]/40 dark:bg-[#141419]">
                    <div>
                      <span className="font-mono-tech text-xs font-bold text-[#DC2626] dark:text-[#E8262B]">
                        {cartSummary.couponCode}
                      </span>
                      <span className="ml-2 text-xs font-semibold text-[#09090B] dark:text-white">
                        (-{formatPrice(cartSummary.discount, isBangla)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="cursor-pointer rounded p-1 text-[#64748B] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:text-[#E8262B]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponError) setCouponError(null);
                        }}
                        placeholder={
                          isBangla ? 'প্রোমো কোড লিখুন' : 'Enter promo code'
                        }
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold uppercase text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#E8262B]"
                      />
                      <MilesTechButton
                        type="submit"
                        size="sm"
                        isLoading={isApplyingCoupon}
                        disabled={!couponInput.trim()}
                      >
                        {s.actionApply}
                      </MilesTechButton>
                    </div>
                    {couponError && (
                      <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                        {couponError}
                      </p>
                    )}
                  </form>
                )}
              </div>

              {/* Price Breakdown Card */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
                <h2 className="text-sm font-semibold text-[#09090B] dark:text-white">
                  {isBangla ? 'মূল্য বিবরণী' : 'Price Summary'}
                </h2>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#64748B] dark:text-zinc-400">
                      {isBangla ? 'সাবটোটাল' : 'Subtotal'}
                    </span>
                    <span className="font-mono-tech font-semibold text-[#09090B] dark:text-white">
                      {formatPrice(cartSummary.subtotal, isBangla)}
                    </span>
                  </div>
                  {cartSummary.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#64748B] dark:text-zinc-400">
                        {isBangla ? 'কুপন ছাড়' : 'Coupon Discount'}
                      </span>
                      <span className="font-mono-tech font-semibold text-[#DC2626] dark:text-[#E8262B]">
                        -{formatPrice(cartSummary.discount, isBangla)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#64748B] dark:text-zinc-400">
                      {isBangla ? 'ডেলিভারি (ঢাকার ভিতরে)' : 'Est. Delivery (Dhaka)'}
                    </span>
                    <span className="font-mono-tech font-semibold text-[#09090B] dark:text-white">
                      {cartSummary.deliveryFee === 0
                        ? s.deliveryFree
                        : formatPrice(cartSummary.deliveryFee, isBangla)}
                    </span>
                  </div>
                  <div className="my-2 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 dark:border-white/10">
                    <span className="font-semibold text-[#09090B] dark:text-white">
                      {isBangla ? 'মোট' : 'Total'}
                    </span>
                    <span className="font-mono-tech text-xl font-bold text-[#DC2626] dark:text-[#E8262B]">
                      {formatPrice(cartSummary.total, isBangla)}
                    </span>
                  </div>
                </div>

                {/* Desktop Checkout Button */}
                <div className="mt-4 hidden space-y-2.5 md:block">
                  {!user && (
                    <button
                      type="button"
                      onClick={() => navigate('/login?redirect=/checkout')}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl bg-[#E8262B]/12 px-3 py-2 text-left text-xs font-semibold text-[#E8262B]"
                    >
                      <User className="h-4 w-4 shrink-0" />
                      <span>
                        {isBangla
                          ? 'অর্ডার সম্পন্ন করতে সাইন ইন আবশ্যক *'
                          : 'Sign in / Sign up is required to place order *'}
                      </span>
                    </button>
                  )}
                  <MilesTechButton
                    fullWidth
                    onClick={() =>
                      user
                        ? navigate('/checkout')
                        : navigate('/login?redirect=/checkout')
                    }
                  >
                    <span>
                      {user
                        ? s.actionCheckout
                        : isBangla
                          ? 'লগইন করে চেকআউট করুন'
                          : 'Sign In to Checkout'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </MilesTechButton>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Checkout Bar (positioned cleanly above Floating Glass Bottom Dock) */}
      {hasItems && (
        <div className="fixed inset-x-3 bottom-[86px] z-30 rounded-2xl border border-[#E2E8F0] bg-white/96 px-4 py-3 shadow-lg backdrop-blur-xl md:hidden dark:border-white/12 dark:bg-[#08080A]/96">
          {!user && (
            <button
              type="button"
              onClick={() => navigate('/login?redirect=/checkout')}
              className="mb-2 flex w-full cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8262B]/12 px-2.5 py-1.5 text-xs font-semibold text-[#E8262B]"
            >
              <User className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isBangla
                  ? 'অর্ডার সম্পন্ন করতে সাইন ইন আবশ্যক *'
                  : 'Sign in / Sign up is required to place order *'}
              </span>
            </button>
          )}
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs text-[var(--on-surface-variant)]">
                {isBangla ? 'মোট' : 'Total'}
              </span>
              <span className="text-lg font-extrabold text-[#E8262B]">
                {formatPrice(cartSummary.total, isBangla)}
              </span>
            </div>
            <MilesTechButton
              onClick={() =>
                user
                  ? navigate('/checkout')
                  : navigate('/login?redirect=/checkout')
              }
            >
              <span>
                {user
                  ? s.actionCheckout
                  : isBangla
                    ? 'লগইন করে চেকআউট'
                    : 'Sign In to Checkout'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </MilesTechButton>
          </div>
        </div>
      )}

      {/* Clear Cart Glass Confirmation Dialog */}
      <GlassModal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        variant="dialog"
        title={isBangla ? 'কার্ট খালি করুন' : 'Clear Cart'}
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          {isBangla
            ? 'আপনি কি নিশ্চিত যে আপনার শপিং কার্ট থেকে সব পণ্য মুছে ফেলতে চান?'
            : 'Are you sure you want to remove all items from your shopping cart?'}
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <MilesTechButton
            variant="ghost"
            onClick={() => setClearModalOpen(false)}
          >
            {s.actionCancel}
          </MilesTechButton>
          <MilesTechButton
            onClick={() => {
              clearCart();
              setClearModalOpen(false);
            }}
          >
            {isBangla ? 'মুছে ফেলুন' : 'Clear'}
          </MilesTechButton>
        </div>
      </GlassModal>
    </div>
  );
};
