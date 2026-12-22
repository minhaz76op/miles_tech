import React, { useEffect, useState } from 'react';
import type { Category, FilterCriteria, SortOption } from '../../types/models';
import { GlassModal } from '../ui/GlassDialog';
import { MilesTechButton } from '../ui/MilesTechButton';

interface FilterBottomSheetProps {
  open: boolean;
  categories: Category[];
  currentFilter: FilterCriteria;
  isBangla: boolean;
  onApply: (next: FilterCriteria) => void;
  onClose: () => void;
}

export const FilterBottomSheet: React.FC<FilterBottomSheetProps> = ({
  open,
  categories,
  currentFilter,
  isBangla,
  onApply,
  onClose,
}) => {
  const [categoryId, setCategoryId] = useState<string | null>(
    currentFilter.categoryId
  );
  const [sortOption, setSortOption] = useState<SortOption>(
    currentFilter.sortOption
  );
  const [inStockOnly, setInStockOnly] = useState(currentFilter.inStockOnly);
  const [minPrice, setMinPrice] = useState(
    currentFilter.minPrice != null ? String(currentFilter.minPrice) : ''
  );
  const [maxPrice, setMaxPrice] = useState(
    currentFilter.maxPrice != null ? String(currentFilter.maxPrice) : ''
  );

  useEffect(() => {
    if (open) {
      setCategoryId(currentFilter.categoryId);
      setSortOption(currentFilter.sortOption);
      setInStockOnly(currentFilter.inStockOnly);
      setMinPrice(
        currentFilter.minPrice != null ? String(currentFilter.minPrice) : ''
      );
      setMaxPrice(
        currentFilter.maxPrice != null ? String(currentFilter.maxPrice) : ''
      );
    }
  }, [open, currentFilter]);

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'POPULARITY', label: isBangla ? 'সেরা মিল' : 'Best Match' },
    {
      value: 'PRICE_LOW_TO_HIGH',
      label: isBangla ? 'দাম: কম থেকে বেশি' : 'Price: Low to High',
    },
    {
      value: 'PRICE_HIGH_TO_LOW',
      label: isBangla ? 'দাম: বেশি থেকে কম' : 'Price: High to Low',
    },
    { value: 'NEWEST', label: isBangla ? 'নতুন আগমন' : 'Newest Arrivals' },
    { value: 'RATING', label: isBangla ? 'টপ রেটেড' : 'Top Rated' },
    {
      value: 'IN_STOCK_FIRST',
      label: isBangla ? 'স্টক থাকা পণ্য আগে' : 'In Stock First',
    },
  ];

  const handleReset = () => {
    setCategoryId(null);
    setSortOption('POPULARITY');
    setInStockOnly(false);
    setMinPrice('');
    setMaxPrice('');
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      variant="sheet"
      title={isBangla ? 'ফিল্টার ও সাজানো' : 'Filter & Sort'}
      headerAction={
        <button
          type="button"
          onClick={handleReset}
          className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#E8262B] hover:bg-[#E8262B]/12"
        >
          {isBangla ? 'রিসেট করুন' : 'Reset All'}
        </button>
      }
    >
      <div className="space-y-5">
        {/* Sort By */}
        <div>
          <h3 className="mb-2.5 text-xs font-bold tracking-wide text-[var(--on-surface-variant)] uppercase">
            {isBangla ? 'সাজানোর ধরণ' : 'Sort By'}
          </h3>
          <div className="flex flex-wrap gap-2">
            {sortOptions.map((opt) => {
              const selected = sortOption === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortOption(opt.value)}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-[#DC2626] bg-[#DC2626] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:bg-[#1E1E26]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Categories */}
        <div>
          <h3 className="mb-2.5 text-xs font-bold tracking-wide text-[var(--on-surface-variant)] uppercase">
            {isBangla ? 'ক্যাটাগরি' : 'Category'}
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryId(null)}
              className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                categoryId === null
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:bg-[#1E1E26]'
              }`}
            >
              {isBangla ? 'সকল ক্যাটাগরি' : 'All Categories'}
            </button>
            {categories.map((cat) => {
              const selected = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-[#DC2626] bg-[#DC2626] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:bg-[#1E1E26]'
                  }`}
                >
                  {isBangla ? cat.nameBn : cat.nameEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Price Range (BDT) */}
        <div>
          <h3 className="mb-2.5 text-xs font-bold tracking-wide text-[var(--on-surface-variant)] uppercase">
            {isBangla ? 'মূল্য সীমা (৳)' : 'Price Range (৳ BDT)'}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder={isBangla ? 'সর্বনিম্ন ৳' : 'Min ৳'}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="h-11 rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder={isBangla ? 'সর্বোচ্চ ৳' : 'Max ৳'}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-11 rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
            />
          </div>
        </div>

        {/* In Stock Only Toggle */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-4 py-3">
          <span className="text-sm font-medium text-[var(--on-surface)]">
            {isBangla ? 'কেবল স্টকে থাকা পণ্য' : 'In Stock Only'}
          </span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-5 w-5 accent-[#E8262B]"
          />
        </label>

        <MilesTechButton
          fullWidth
          onClick={() => {
            onApply({
              ...currentFilter,
              categoryId,
              sortOption,
              inStockOnly,
              minPrice: minPrice ? Number(minPrice) : null,
              maxPrice: maxPrice ? Number(maxPrice) : null,
            });
            onClose();
          }}
        >
          {isBangla ? 'ফিল্টার প্রয়োগ করুন' : 'Apply Filters'}
        </MilesTechButton>
      </div>
    </GlassModal>
  );
};
