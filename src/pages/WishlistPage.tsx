import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import { formatNumberLocalized } from '../utils/priceFormatter';
import {
  MT_EASE_OUT,
  MT_SPRING_SMOOTH,
  MT_STAGGER_CONTAINER,
  MT_STAGGER_ITEM,
} from '../components/motion/MotionPrimitives';
import { ProductCard } from '../components/product/ProductCard';
import { MilesTechButton } from '../components/ui/MilesTechButton';

export const WishlistPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    language,
    isBangla,
    wishlistedProducts,
    wishlistCount,
    addToCart,
    toggleWishlist,
  } = useStore();
  const s = getStrings(language);

  return (
    <div className="min-h-[100dvh] pb-32 md:pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-10 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#09090B] sm:text-3xl dark:text-white">
            {s.navWishlist}{' '}
            <span className="font-mono-tech text-base font-medium text-[#64748B] dark:text-zinc-500">
              ({formatNumberLocalized(wishlistCount, isBangla)})
            </span>
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-zinc-400">
            {isBangla
              ? 'পরবর্তীতে কেনার জন্য সংরক্ষিত আপনার পছন্দের গ্যাজেটসমূহ'
              : 'Your saved hardware picks synced in real time'}
          </p>
        </div>

        {wishlistedProducts.length === 0 ? (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: MT_EASE_OUT }}
            className="flex flex-col items-center rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-20 text-center dark:border-white/10 dark:bg-[#08080A]"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-[#E8262B]">
              <Heart className="h-6 w-6" strokeWidth={1.8} />
            </div>
            <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#09090B] dark:text-white">
              {isBangla
                ? 'আপনার পছন্দের তালিকা খালি'
                : 'Your Wishlist is Empty'}
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'পরবর্তীতে কেনার জন্য যেকোনো পণ্যের হার্ট আইকনে ট্যাপ করে সংরক্ষণ করুন।'
                : 'Save items you want to buy later by tapping the heart icon on any gadget.'}
            </p>
            <MilesTechButton pill className="mt-7" onClick={() => navigate('/')}>
              {isBangla ? 'পণ্য খুঁজুন' : 'Explore Gadgets'}
            </MilesTechButton>
          </motion.div>
        ) : (
          <motion.div
            variants={MT_STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5"
          >
            <AnimatePresence initial={false}>
              {wishlistedProducts.map((product) => (
                <motion.div
                  key={product.id}
                  variants={MT_STAGGER_ITEM}
                  layout={!prefersReducedMotion ? 'position' : undefined}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, transition: { duration: 0.16, ease: MT_EASE_OUT } }
                  }
                  transition={MT_SPRING_SMOOTH}
                >
                  <ProductCard
                    product={product}
                    isWishlisted
                    isBangla={isBangla}
                    onClick={() => navigate(`/product/${product.id}`)}
                    onAddToCart={(p) => addToCart(p)}
                    onToggleWishlist={toggleWishlist}
                    className="h-full"
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
};
