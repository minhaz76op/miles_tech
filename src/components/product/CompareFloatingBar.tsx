import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, GitCompareArrows, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { MAX_COMPARE_ITEMS } from '../../utils/compareEngine';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import { MT_SPRING_SNAPPY } from '../motion/MotionPrimitives';
import { Button } from '../ui/button';
import { TransparentProductImage } from './TransparentProductImage';

const HIDDEN_COMPARE_BAR_PREFIXES = [
  '/compare',
  '/admin',
  '/checkout',
  '/login',
  '/register',
  '/forgot-password',
];

/**
 * Floating Global Compare Dock — strictly visible ONLY when the user has added 1+ live
 * Firestore products to the compare queue (Zero Demo Data).
 */
export const CompareFloatingBar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    compareProducts,
    removeFromCompare,
    clearCompare,
    isBangla,
  } = useStore();

  const isHiddenRoute = HIDDEN_COMPARE_BAR_PREFIXES.some((prefix) =>
    location.pathname.startsWith(prefix)
  );
  const visible = !isHiddenRoute && compareProducts.length > 0;

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="mt-floating-compare-bar"
          aria-label={isBangla ? 'পণ্য তুলনা বার' : 'Product Compare Bar'}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.96 }}
          transition={prefersReducedMotion ? { duration: 0.12 } : MT_SPRING_SNAPPY}
          className="pointer-events-none fixed inset-x-0 bottom-[82px] z-40 flex justify-center px-3 md:bottom-5"
        >
          <div className="pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white/96 p-2.5 shadow-[0_18px_46px_-12px_rgba(9,9,11,0.22)] backdrop-blur-xl sm:gap-3.5 sm:px-4 dark:border-white/12 dark:bg-[#08080A]/94 dark:shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)]">
            {/* Left: Queued Thumbnails */}
            <div className="flex min-w-0 items-center gap-2">
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626]/12 text-[#DC2626] sm:flex dark:bg-[#E8262B]/15 dark:text-[#E8262B]">
                <GitCompareArrows className="h-4 w-4" />
              </div>

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
                {compareProducts.map((prod) => {
                  const title = isBangla && prod.titleBn ? prod.titleBn : prod.title;
                  const img =
                    prod.imageUrl || prod.images[0] || '/assets/placeholder.png';
                  return (
                    <div
                      key={prod.id}
                      className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 dark:border-white/10 dark:bg-[#14151B]"
                      title={title}
                    >
                      <TransparentProductImage
                        src={img}
                        alt={title}
                        className="h-full w-full rounded object-contain"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${title} from compare`}
                        onClick={() => removeFromCompare(prod.id)}
                        className="absolute -top-1.5 -right-1.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#09090B] shadow-xs transition hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white dark:border-white/15 dark:bg-[#0E0E12] dark:text-white"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="hidden min-w-0 pl-1 sm:block">
                <span className="block text-xs font-bold text-[#09090B] dark:text-white">
                  {isBangla
                    ? `তুলনা (${formatNumberLocalized(compareProducts.length, true)}/${formatNumberLocalized(MAX_COMPARE_ITEMS, true)})`
                    : `Compare (${compareProducts.length}/${MAX_COMPARE_ITEMS})`}
                </span>
                <span className="block truncate text-xs text-[#64748B] dark:text-zinc-400">
                  {compareProducts.length < 2
                    ? isBangla
                      ? 'তুলনা করতে আরও ১টি যোগ করুন'
                      : 'Add 1 more to compare'
                    : isBangla
                      ? 'সব কম্পোনেন্ট তুলনার জন্য প্রস্তুত'
                      : 'Ready for component breakdown'}
                </span>
              </div>
            </div>

            {/* Right: Clear + Compare Now CTA */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={clearCompare}
                className="cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {isBangla ? 'মুছুন' : 'Clear'}
              </button>

              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const ids = compareProducts.map((p) => p.id).join(',');
                  navigate(`/compare?ids=${encodeURIComponent(ids)}`);
                }}
                className="h-9 gap-1.5 rounded-full px-3.5 text-xs font-bold"
              >
                <span>
                  {isBangla
                    ? `তুলনা করুন (${formatNumberLocalized(compareProducts.length, true)})`
                    : `Compare (${compareProducts.length})`}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
