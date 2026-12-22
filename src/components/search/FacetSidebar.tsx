import React, { useState } from 'react';
import { Check, ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { AvailabilityFilterKey, FilterCriteria } from '../../types/models';
import type { LiveCatalogFacets } from '../../utils/facetUtils';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import { AnimatedCollapse } from '../motion/MotionPrimitives';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import { Slider } from '../ui/slider';

interface FacetSidebarProps {
  facets: LiveCatalogFacets;
  filter: FilterCriteria;
  isBangla: boolean;
  activeFacetCount: number;
  onUpdateFilter: (updater: (prev: FilterCriteria) => FilterCriteria) => void;
  onResetAll: () => void;
  embedded?: boolean;
}

const FacetAccordion: React.FC<{
  title: string;
  defaultOpen?: boolean;
  badgeCount?: number;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, badgeCount = 0, children }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[#E2E8F0] py-3.5 last:border-b-0 dark:border-white/10">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#09090B] uppercase dark:text-white">
          <span>{title}</span>
          {badgeCount > 0 && (
            <Badge className="h-4 min-w-[16px] px-1.5 text-xs font-bold">
              {badgeCount}
            </Badge>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 dark:text-zinc-400 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatedCollapse open={open}>
        <div className="pt-3">{children}</div>
      </AnimatedCollapse>
    </div>
  );
};

/**
 * E-commerce-grade Live Facet Filter Sidebar (rendered in Desktop left rail & Mobile filter drawer).
 * 100% derived from live Cloud Firestore products — ZERO fake counts or dummy options.
 */
export const FacetSidebar: React.FC<FacetSidebarProps> = ({
  facets,
  filter,
  isBangla,
  activeFacetCount,
  onUpdateFilter,
  onResetAll,
  embedded = false,
}) => {
  const { priceBounds, availability, brands, specGroups } = facets;
  const hasPriceSpread = priceBounds.max > priceBounds.min;

  const effectiveMin =
    filter.minPrice != null
      ? Math.max(priceBounds.min, Math.min(filter.minPrice, priceBounds.max))
      : priceBounds.min;
  const effectiveMax =
    filter.maxPrice != null
      ? Math.max(priceBounds.min, Math.min(filter.maxPrice, priceBounds.max))
      : priceBounds.max;

  const selectedBrands =
    filter.brands && filter.brands.length > 0
      ? filter.brands
      : filter.brand
        ? [filter.brand]
        : [];

  const selectedAvailability = new Set<AvailabilityFilterKey>(
    filter.availability ?? []
  );
  if (filter.inStockOnly) selectedAvailability.add('IN_STOCK');

  const toggleAvailability = (key: AvailabilityFilterKey) => {
    onUpdateFilter((prev) => {
      const next = new Set<AvailabilityFilterKey>(prev.availability ?? []);
      if (prev.inStockOnly) next.add('IN_STOCK');

      if (next.has(key)) next.delete(key);
      else next.add(key);

      return {
        ...prev,
        inStockOnly: next.has('IN_STOCK'),
        availability: Array.from(next),
      };
    });
  };

  const toggleBrand = (brandLabel: string) => {
    onUpdateFilter((prev) => {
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

  const toggleSpecValue = (groupId: string, val: string) => {
    onUpdateFilter((prev) => {
      const prevMap = prev.specFacets ?? {};
      const currVals = prevMap[groupId] ?? [];
      const nextVals = currVals.includes(val)
        ? currVals.filter((v) => v !== val)
        : [...currVals, val];
      const nextMap = { ...prevMap };
      if (nextVals.length === 0) {
        delete nextMap[groupId];
      } else {
        nextMap[groupId] = nextVals;
      }
      return { ...prev, specFacets: nextMap };
    });
  };

  const handlePriceSliderChange = (rawVal: number | readonly number[]) => {
    const pair = Array.isArray(rawVal)
      ? [Number(rawVal[0] ?? priceBounds.min), Number(rawVal[1] ?? priceBounds.max)]
      : [Number(rawVal), effectiveMax];
    const nextMin = Math.min(pair[0], pair[1]);
    const nextMax = Math.max(pair[0], pair[1]);
    onUpdateFilter((prev) => ({
      ...prev,
      minPrice: nextMin <= priceBounds.min ? null : nextMin,
      maxPrice: nextMax >= priceBounds.max ? null : nextMax,
    }));
  };

  const content = (
    <>
      {/* Sidebar Header (Desktop Rail) */}
      {!embedded && (
        <div className="flex items-center justify-between border-b border-[#E2E8F0] py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
            <span className="text-xs font-extrabold tracking-wider text-[#09090B] uppercase dark:text-white">
              {isBangla ? 'ফিল্টারসমূহ' : 'Filters'}
            </span>
          </div>
          {activeFacetCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onResetAll}
              className="gap-1 rounded-lg px-2 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:text-[#E8262B] dark:hover:bg-[#DC2626]/14"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{isBangla ? 'রিসেট' : 'Reset'}</span>
            </Button>
          )}
        </div>
      )}

      {/* 1. PRICE RANGE (shadcn/ui Dual-Thumb Slider + Live BDT Inputs) */}
      <FacetAccordion
        title={isBangla ? 'মূল্য সীমা (৳)' : 'Price Range'}
        badgeCount={filter.minPrice != null || filter.maxPrice != null ? 1 : 0}
      >
        {priceBounds.max === 0 ? (
          <p className="text-xs text-[#64748B] dark:text-zinc-500">
            {isBangla
              ? 'বর্তমান ভিউতে কোনো পণ্যের মূল্য নেই।'
              : 'No live product prices in this view yet.'}
          </p>
        ) : (
          <div className="space-y-3.5">
            {hasPriceSpread && (
              <div className="px-0.5 py-2">
                <Slider
                  aria-label="Price range"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  step={Math.max(
                    10,
                    Math.round((priceBounds.max - priceBounds.min) / 100)
                  )}
                  value={[effectiveMin, effectiveMax]}
                  onValueChange={handlePriceSliderChange}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-bold text-[#64748B] dark:text-zinc-500">
                  ৳
                </span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={filter.minPrice ?? ''}
                  placeholder={String(priceBounds.min)}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onUpdateFilter((prev) => ({
                      ...prev,
                      minPrice: raw === '' ? null : Math.max(0, Number(raw)),
                    }));
                  }}
                  className="font-mono-tech h-9 rounded-xl border-[#E2E8F0] bg-[#F8FAFC] pl-6 text-xs font-semibold text-[#09090B] placeholder:text-[#94A3B8] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-600 dark:focus-visible:border-[#E8262B]"
                />
              </div>

              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-bold text-[#64748B] dark:text-zinc-500">
                  ৳
                </span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={filter.maxPrice ?? ''}
                  placeholder={String(priceBounds.max)}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onUpdateFilter((prev) => ({
                      ...prev,
                      maxPrice: raw === '' ? null : Math.max(0, Number(raw)),
                    }));
                  }}
                  className="font-mono-tech h-9 rounded-xl border-[#E2E8F0] bg-[#F8FAFC] pl-6 text-xs font-semibold text-[#09090B] placeholder:text-[#94A3B8] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-zinc-600 dark:focus-visible:border-[#E8262B]"
                />
              </div>
            </div>
          </div>
        )}
      </FacetAccordion>

      {/* 2. AVAILABILITY */}
      {availability.length > 0 && (
        <FacetAccordion
          title={isBangla ? 'প্রাপ্যতা ও স্ট্যাটাস' : 'Availability'}
          badgeCount={selectedAvailability.size}
        >
          <div className="space-y-1.5">
            {availability.map((opt) => {
              const checked = selectedAvailability.has(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleAvailability(opt.value)}
                  className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#141419]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        checked
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#CBD5E1] bg-white group-hover:border-[#DC2626] dark:border-white/20 dark:bg-[#0E0E12]'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span
                      className={`truncate text-xs ${
                        checked
                          ? 'font-bold text-[#09090B] dark:text-white'
                          : 'font-medium text-[#334155] dark:text-zinc-300'
                      }`}
                    >
                      {isBangla && opt.labelBn ? opt.labelBn : opt.label}
                    </span>
                  </span>
                  <span className="font-mono-tech shrink-0 text-xs text-[#64748B] dark:text-zinc-500">
                    ({formatNumberLocalized(opt.count, isBangla)})
                  </span>
                </button>
              );
            })}
          </div>
        </FacetAccordion>
      )}

      {/* 3. BRAND (Live Firestore Brands Only) */}
      {brands.length > 0 && (
        <FacetAccordion
          title={isBangla ? 'ব্র্যান্ড' : 'Brand'}
          badgeCount={selectedBrands.length}
        >
          <div className="mt-scrollbar max-h-52 space-y-1.5 overflow-y-auto pr-1.5">
            {brands.map((b) => {
              const checked = selectedBrands.some(
                (sel) => sel.toLowerCase() === b.value.toLowerCase()
              );
              return (
                <button
                  key={b.value}
                  type="button"
                  onClick={() => toggleBrand(b.value)}
                  className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#141419]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        checked
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#CBD5E1] bg-white group-hover:border-[#DC2626] dark:border-white/20 dark:bg-[#0E0E12]'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span
                      className={`truncate text-xs ${
                        checked
                          ? 'font-bold text-[#09090B] dark:text-white'
                          : 'font-medium text-[#334155] dark:text-zinc-300'
                      }`}
                    >
                      {b.label}
                    </span>
                  </span>
                  <span className="font-mono-tech shrink-0 text-xs text-[#64748B] dark:text-zinc-500">
                    ({formatNumberLocalized(b.count, isBangla)})
                  </span>
                </button>
              );
            })}
          </div>
        </FacetAccordion>
      )}

      {/* 4. CATEGORY-AWARE LIVE GADGET SPEC FILTERS */}
      {specGroups.map((group, idx) => {
        const activeVals = filter.specFacets?.[group.id] ?? [];
        return (
          <FacetAccordion
            key={group.id}
            title={isBangla ? group.labelBn : group.label}
            defaultOpen={idx < 3 || activeVals.length > 0}
            badgeCount={activeVals.length}
          >
            <div className="mt-scrollbar max-h-48 space-y-1.5 overflow-y-auto pr-1.5">
              {group.options.map((opt) => {
                const checked = activeVals.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleSpecValue(group.id, opt.value)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#141419]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          checked
                            ? 'border-[#DC2626] bg-[#DC2626] text-white'
                            : 'border-[#CBD5E1] bg-white group-hover:border-[#DC2626] dark:border-white/20 dark:bg-[#0E0E12]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`truncate text-xs ${
                          checked
                            ? 'font-bold text-[#09090B] dark:text-white'
                            : 'font-medium text-[#334155] dark:text-zinc-300'
                        }`}
                      >
                        {isBangla && opt.labelBn ? opt.labelBn : opt.label}
                      </span>
                    </span>
                    <span className="font-mono-tech shrink-0 text-xs text-[#64748B] dark:text-zinc-500">
                      ({formatNumberLocalized(opt.count, isBangla)})
                    </span>
                  </button>
                );
              })}
            </div>
          </FacetAccordion>
        );
      })}
    </>
  );

  if (embedded) {
    return <div className="w-full">{content}</div>;
  }

  return (
    <Card className="gap-0 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-1 ring-0 dark:border-white/[0.08] dark:bg-[#111216]">
      {content}
    </Card>
  );
};
