import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import type { SortOption } from '../../types/models';
import { MT_SPRING_SWITCH } from '../motion/MotionPrimitives';
import { Badge } from '../ui/badge';

interface DarazSortBarProps {
  sortOption: SortOption;
  inStockOnly: boolean;
  activeFilterCount: number;
  isBangla: boolean;
  onSortChange: (sort: SortOption) => void;
  onToggleInStock: () => void;
  onOpenFilterSheet: () => void;
}

/**
 * Minimalist Hairline Sort & Filter Bar (Apple / Linear restraint).
 * Gliding 2px crimson active underline + clean monochrome right-hand toggles.
 */
export const DarazSortBar: React.FC<DarazSortBarProps> = ({
  sortOption,
  inStockOnly,
  activeFilterCount,
  isBangla,
  onSortChange,
  onToggleInStock,
  onOpenFilterSheet,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const transition = prefersReducedMotion ? { duration: 0.12 } : MT_SPRING_SWITCH;

  const isPriceAsc = sortOption === 'PRICE_LOW_TO_HIGH';
  const isPriceDesc = sortOption === 'PRICE_HIGH_TO_LOW';
  const isPriceActive = isPriceAsc || isPriceDesc;

  const handlePriceClick = () => {
    if (!isPriceActive) {
      onSortChange('PRICE_LOW_TO_HIGH');
    } else if (isPriceAsc) {
      onSortChange('PRICE_HIGH_TO_LOW');
    } else {
      onSortChange('PRICE_LOW_TO_HIGH');
    }
  };

  const tabClass = (active: boolean) =>
    `relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-xs transition-colors ${
      active
        ? 'font-semibold text-[#09090B] dark:text-white'
        : 'font-medium text-[#64748B] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white'
    }`;

  return (
    <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-2 sm:flex-row sm:items-center sm:justify-between sm:pb-0 dark:border-white/10">
      {/* Hairline Sort Tabs */}
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => onSortChange('POPULARITY')}
          className={tabClass(sortOption === 'POPULARITY')}
        >
          <span>{isBangla ? 'জনপ্রিয়তা' : 'Best Match'}</span>
          {sortOption === 'POPULARITY' && (
            <motion.span
              layoutId="mt-daraz-sort-active"
              transition={transition}
              className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={handlePriceClick}
          className={tabClass(isPriceActive)}
        >
          <span>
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
            <ArrowUp className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#E8262B]" />
          ) : isPriceDesc ? (
            <ArrowDown className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#E8262B]" />
          ) : (
            <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
          )}
          {isPriceActive && (
            <motion.span
              layoutId="mt-daraz-sort-active"
              transition={transition}
              className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSortChange('RATING')}
          className={tabClass(sortOption === 'RATING')}
        >
          <Star className="h-3.5 w-3.5" />
          <span>{isBangla ? 'রেটিং' : 'Top Rated'}</span>
          {sortOption === 'RATING' && (
            <motion.span
              layoutId="mt-daraz-sort-active"
              transition={transition}
              className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSortChange('NEWEST')}
          className={tabClass(sortOption === 'NEWEST')}
        >
          <span>{isBangla ? 'নতুন' : 'Newest'}</span>
          {sortOption === 'NEWEST' && (
            <motion.span
              layoutId="mt-daraz-sort-active"
              transition={transition}
              className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSortChange('IN_STOCK_FIRST')}
          className={tabClass(sortOption === 'IN_STOCK_FIRST')}
        >
          <span>{isBangla ? 'স্টক আগে' : 'In Stock First'}</span>
          {sortOption === 'IN_STOCK_FIRST' && (
            <motion.span
              layoutId="mt-daraz-sort-active"
              transition={transition}
              className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
            />
          )}
        </button>
      </div>

      {/* Right Restrained Pill Toggles */}
      <div className="flex items-center gap-2 sm:pb-2">
        <button
          type="button"
          onClick={onToggleInStock}
          className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all ${
            inStockOnly
              ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-[0_0_16px_-4px_rgba(232,38,43,0.6)] dark:border-[#E8262B] dark:bg-[#E8262B]'
              : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#09090B]/30 hover:text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white'
          }`}
        >
          {inStockOnly && <Check className="h-3.5 w-3.5" />}
          <span>{isBangla ? 'স্টকে আছে' : 'In Stock'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenFilterSheet}
          className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all ${
            activeFilterCount > 0
              ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-[0_0_16px_-4px_rgba(232,38,43,0.6)] dark:border-[#E8262B] dark:bg-[#E8262B]'
              : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#09090B]/30 hover:text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{isBangla ? 'ফিল্টার' : 'Filters'}</span>
          {activeFilterCount > 0 && (
            <Badge className="ml-0.5 h-4 min-w-[16px] rounded-full bg-white/25 px-1 text-xs font-bold text-white">
              {activeFilterCount}
            </Badge>
          )}
        </button>
      </div>
    </div>
  );
};
