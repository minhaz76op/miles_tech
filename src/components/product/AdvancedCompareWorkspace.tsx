import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  BatteryCharging,
  Box,
  Check,
  ChevronDown,
  Cpu,
  Eye,
  GitCompareArrows,
  Headphones,
  Maximize2,
  Pin,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import type { Category, Product } from '../../types/models';
import { isCategoryEquivalent, isProductInStock } from '../../utils/checkoutMath';
import {
  buildComponentCompareMatrix,
  MAX_COMPARE_ITEMS,
  type ComponentGroupId,
} from '../../utils/compareEngine';
import {
  formatNumberLocalized,
  formatPrice,
  toBanglaNumerals,
} from '../../utils/priceFormatter';
import { getCustomerDisplayPrice } from '../../utils/taobaoImporterUtils';
import { MT_SPRING_SNAPPY } from '../motion/MotionPrimitives';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { TransparentProductImage } from './TransparentProductImage';

interface AdvancedCompareWorkspaceProps {
  selectedIds: string[];
  allProducts: Product[];
  categories: Category[];
  isBangla: boolean;
  lockedBaseId?: string;
  compact?: boolean;
  onChangeSelectedIds: (nextIds: string[]) => void;
  onSelectProduct: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onOpenFullPage?: (ids: string[]) => void;
  onShareLink?: (ids: string[]) => void;
}

const GROUP_ICONS: Record<ComponentGroupId, React.ComponentType<{ className?: string }>> = {
  pricing_value: Tag,
  audio: Headphones,
  anc_calls: Waves,
  display_optics: Eye,
  battery_power: BatteryCharging,
  connectivity_smart: Cpu,
  build_durability: ShieldCheck,
  box_other: Box,
};

/**
 * Advanced Component-by-Component Product Comparison Workspace.
 * Breaks down up to 4 live Firestore gadgets into hardware component subsystems
 * (Pricing/Value, Audio, ANC & Calls, Display/Optics, Battery & Power, Connectivity,
 * Build & IP, Box) with automatic per-component winners, normalized visual bars,
 * baseline delta badges, and a Differences-Only filter.
 *
 * Strictly Zero Demo Data, Customer-Only Selling Price, and NO Delivery row.
 */
export const AdvancedCompareWorkspace: React.FC<AdvancedCompareWorkspaceProps> = ({
  selectedIds,
  allProducts,
  categories,
  isBangla,
  lockedBaseId,
  compact = false,
  onChangeSelectedIds,
  onSelectProduct,
  onAddToCart,
  onOpenFullPage,
  onShareLink,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const activeProducts = useMemo(
    () => allProducts.filter((p) => p.isActive),
    [allProducts]
  );

  const comparedProducts = useMemo(() => {
    const byId = new Map(activeProducts.map((p) => [p.id, p]));
    return selectedIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, MAX_COMPARE_ITEMS);
  }, [selectedIds, activeProducts]);

  const anchorCategoryId = comparedProducts[0]?.categoryId ?? null;

  const [pickerCategoryId, setPickerCategoryId] = useState<string | null>(
    anchorCategoryId
  );
  const [pickerQuery, setPickerQuery] = useState('');
  const [activeGroupTab, setActiveGroupTab] = useState<'all' | ComponentGroupId>('all');
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [baselineId, setBaselineId] = useState<string | null>(
    lockedBaseId ?? comparedProducts[0]?.id ?? null
  );
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Resolve active baseline index safely inside comparedProducts
  const baselineIndex = useMemo(() => {
    if (comparedProducts.length === 0) return 0;
    const idx = baselineId
      ? comparedProducts.findIndex((p) => p.id === baselineId)
      : -1;
    return idx >= 0 ? idx : 0;
  }, [comparedProducts, baselineId]);

  const matrix = useMemo(
    () => buildComponentCompareMatrix(comparedProducts, isBangla, baselineIndex),
    [comparedProducts, isBangla, baselineIndex]
  );

  // Filter candidate products for the picker
  const candidatePool = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (
        pickerCategoryId &&
        p.categoryId.toLowerCase() !== pickerCategoryId.toLowerCase() &&
        !isCategoryEquivalent(p.categoryId, pickerCategoryId)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.titleBn ?? '').toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, pickerCategoryId, pickerQuery]);

  const toggleProductId = (id: string) => {
    if (lockedBaseId && id === lockedBaseId) return;
    if (selectedIds.includes(id)) {
      onChangeSelectedIds(selectedIds.filter((x) => x !== id));
      return;
    }
    if (selectedIds.length >= MAX_COMPARE_ITEMS) {
      if (lockedBaseId) {
        onChangeSelectedIds([
          selectedIds[0],
          ...selectedIds.slice(2, MAX_COMPARE_ITEMS),
          id,
        ]);
      } else {
        onChangeSelectedIds([...selectedIds.slice(1, MAX_COMPARE_ITEMS), id]);
      }
      return;
    }
    onChangeSelectedIds([...selectedIds, id]);
  };

  const visibleGroups = useMemo(() => {
    return matrix.groups
      .filter((g) => activeGroupTab === 'all' || g.id === activeGroupTab)
      .map((g) => ({
        ...g,
        rows: differencesOnly ? g.rows.filter((r) => r.hasDifference) : g.rows,
      }))
      .filter((g) => g.rows.length > 0);
  }, [matrix.groups, activeGroupTab, differencesOnly]);

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  return (
    <div className="space-y-4">
      {/* 1. Smart Live Product Picker (Up to 4 Gadgets) */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:p-4 dark:border-white/10 dark:bg-[#0E0E12]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DC2626]/12 text-[#DC2626] dark:bg-[#E8262B]/15 dark:text-[#E8262B]">
              <GitCompareArrows className="h-4 w-4" />
            </span>
            <div>
              <span className="text-xs font-extrabold tracking-wide text-[#09090B] uppercase dark:text-white">
                {isBangla
                  ? `গ্যাজেট নির্বাচন করুন (${formatNumberLocalized(comparedProducts.length, true)}/${formatNumberLocalized(MAX_COMPARE_ITEMS, true)})`
                  : `Select Gadgets to Compare (${comparedProducts.length}/${MAX_COMPARE_ITEMS})`}
              </span>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? 'প্রতিটি হার্ডওয়্যার কম্পোনেন্টের বিজয়ী ও পার্থক্য সরাসরি দেখুন'
                  : 'Compare every hardware subsystem side by side with automatic component winners'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onShareLink && comparedProducts.length >= 2 && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onShareLink(comparedProducts.map((p) => p.id))}
                className="h-8 gap-1.5 rounded-full px-3 text-xs font-semibold"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{isBangla ? 'লিংক কপি' : 'Share'}</span>
              </Button>
            )}
            {onOpenFullPage && comparedProducts.length >= 1 && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onOpenFullPage(comparedProducts.map((p) => p.id))}
                className="h-8 gap-1.5 rounded-full px-3 text-xs font-semibold"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>{isBangla ? 'পূর্ণ স্ক্রিন' : 'Full View'}</span>
              </Button>
            )}
            {!lockedBaseId && comparedProducts.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onChangeSelectedIds([])}
                className="h-8 gap-1 rounded-full px-2.5 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/10 dark:text-[#E8262B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{isBangla ? 'সব মুছুন' : 'Clear'}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Category Filter + Live Search inside Picker */}
        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setPickerCategoryId(null)}
              className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                pickerCategoryId === null
                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626]/50 hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              {isBangla ? 'সব ক্যাটাগরি' : 'All Categories'}
            </button>
            {categories.slice(0, 4).map((cat) => {
              const active =
                pickerCategoryId != null &&
                (pickerCategoryId.toLowerCase() === cat.id.toLowerCase() ||
                  isCategoryEquivalent(pickerCategoryId, cat.id));
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPickerCategoryId(cat.id)}
                  className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626]/50 hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:text-white'
                  }`}
                >
                  {isBangla ? cat.nameBn : cat.nameEn}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B] dark:text-zinc-500" />
            <Input
              type="search"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder={isBangla ? 'মডেল খুঁজুন...' : 'Filter models...'}
              className="h-8 w-full rounded-full border-[#E2E8F0] bg-white pr-3 pl-8 text-xs text-[#09090B] placeholder:text-[#64748B] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:placeholder:text-zinc-500"
            />
          </div>
        </div>

        {/* Scrollable Candidate Chips */}
        {candidatePool.length === 0 ? (
          <p className="mt-3 text-xs text-[#64748B] dark:text-zinc-400">
            {isBangla
              ? 'এই ফিল্টারে এখনো কোনো লাইভ পণ্য নেই।'
              : 'No live products match this category or search yet.'}
          </p>
        ) : (
          <div className="mt-scrollbar mt-3 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {candidatePool.map((cand) => {
              const isSelected = selectedIds.includes(cand.id);
              const isLocked = Boolean(lockedBaseId && cand.id === lockedBaseId);
              const candTitle =
                isBangla && cand.titleBn ? cand.titleBn : cand.title;
              return (
                <motion.button
                  key={cand.id}
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                  disabled={isLocked}
                  onClick={() => toggleProductId(cand.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:cursor-default ${
                    isSelected
                      ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                      : 'border-[#E2E8F0] bg-white text-[#09090B] hover:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B]'
                  }`}
                >
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="max-w-[190px] truncate">{candTitle}</span>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty State if 0 products chosen */}
      {comparedProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-center dark:border-white/10 dark:bg-[#08080A]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-[#E8262B]">
            <GitCompareArrows className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-[#09090B] dark:text-white">
            {isBangla
              ? 'তুলনা শুরু করতে গ্যাজেট নির্বাচন করুন'
              : 'Select up to 4 gadgets to compare components'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#64748B] dark:text-zinc-400">
            {isBangla
              ? 'উপরের তালিকা থেকে যেকোনো ২–৪টি লাইভ গ্যাজেট বেছে নিন এবং অডিও, ANC, ডিসপ্লে, ব্যাটারি ও বিল্ড মানের সরাসরি তুলনা দেখুন।'
              : 'Pick 2 to 4 live gadgets above to inspect every hardware component side by side—with automatic spec winners, visual metric bars, and baseline deltas.'}
          </p>
        </div>
      ) : (
        <>
          {/* 2. Component Group Tabs + Differences-Only Controls */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#08080A]">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setActiveGroupTab('all')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeGroupTab === 'all'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{isBangla ? 'সব কম্পোনেন্ট' : 'All Components'}</span>
                <span
                  className={`font-mono-tech rounded-full px-1.5 py-0.5 text-xs leading-none ${
                    activeGroupTab === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#E2E8F0]/70 text-[#475569] dark:bg-white/10 dark:text-zinc-400'
                  }`}
                >
                  {formatNumberLocalized(matrix.totalRowCount, isBangla)}
                </span>
              </button>

              {matrix.groups.map((grp) => {
                const Icon = GROUP_ICONS[grp.id];
                const active = activeGroupTab === grp.id;
                const rowCount = differencesOnly
                  ? grp.rows.filter((r) => r.hasDifference).length
                  : grp.rows.length;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setActiveGroupTab(grp.id)}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{isBangla ? grp.shortBn : grp.shortEn}</span>
                    <span
                      className={`font-mono-tech text-xs ${
                        active ? 'text-white/80' : 'text-[#64748B] dark:text-zinc-500'
                      }`}
                    >
                      ({formatNumberLocalized(rowCount, isBangla)})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Differences Only Toggle */}
            {comparedProducts.length >= 2 && (
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] select-none dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={differencesOnly}
                  onChange={(e) => setDifferencesOnly(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#DC2626]"
                />
                <span>
                  {isBangla
                    ? `শুধু পার্থক্য (${formatNumberLocalized(matrix.differenceRowCount, true)})`
                    : `Differences Only (${matrix.differenceRowCount})`}
                </span>
              </label>
            )}
          </div>

          {/* 3. Side-by-Side Component Comparison Matrix */}
          <div className="mt-scrollbar overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-white/10">
                  <th className="w-40 bg-[#F8FAFC] p-3.5 align-bottom dark:bg-[#0E0E12]">
                    <span className="block text-xs font-extrabold tracking-wide text-[#09090B] uppercase dark:text-white">
                      {isBangla ? 'হার্ডওয়্যার কম্পোনেন্ট' : 'Component'}
                    </span>
                    {comparedProducts.length >= 2 && (
                      <span className="mt-1 block text-xs font-medium text-[#64748B] dark:text-zinc-400">
                        {isBangla
                          ? 'পিন করা পণ্যের সাথে পার্থক্য (+/-)'
                          : 'Deltas shown vs pinned baseline'}
                      </span>
                    )}
                  </th>

                  {comparedProducts.map((prod, colIdx) => {
                    const title =
                      isBangla && prod.titleBn ? prod.titleBn : prod.title;
                    const img =
                      prod.imageUrl ||
                      prod.images[0] ||
                      '/assets/placeholder.png';
                    const inStock = isProductInStock(prod);
                    const sellingPrice = getCustomerDisplayPrice(prod);
                    const isBaseline = colIdx === baselineIndex;
                    const isOverallLeader = matrix.overallLeaderIndex === colIdx;
                    const isBestValue = matrix.bestValueIndex === colIdx;
                    const wins = matrix.totalWinsByProduct[colIdx] ?? 0;

                    return (
                      <th
                        key={prod.id}
                        className={`min-w-[185px] border-l border-[#E2E8F0] p-3.5 align-top dark:border-white/10 ${
                          isBaseline
                            ? 'bg-[#DC2626]/[0.025] dark:bg-[#E8262B]/[0.04]'
                            : ''
                        }`}
                      >
                        {/* Top Row: Brand + Pin Baseline + Remove */}
                        <div className="flex items-center justify-between gap-1.5">
                          <Badge
                            variant="outline"
                            className="border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-[#E8262B]"
                          >
                            {prod.brand}
                          </Badge>

                          <div className="flex items-center gap-1">
                            {comparedProducts.length >= 2 && (
                              <button
                                type="button"
                                title={
                                  isBaseline
                                    ? isBangla
                                      ? 'বেসলাইন পণ্য'
                                      : 'Pinned baseline'
                                    : isBangla
                                      ? 'বেসলাইন হিসেবে পিন করুন'
                                      : 'Pin as baseline for deltas'
                                }
                                onClick={() => setBaselineId(prod.id)}
                                className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2 text-xs font-semibold transition-colors ${
                                  isBaseline
                                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                                    : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400 dark:hover:text-white'
                                }`}
                              >
                                <Pin className="h-3 w-3" />
                                <span className="hidden sm:inline">
                                  {isBaseline
                                    ? isBangla
                                      ? 'বেস'
                                      : 'Base'
                                    : isBangla
                                      ? 'পিন'
                                      : 'Pin'}
                                </span>
                              </button>
                            )}

                            {(!lockedBaseId || prod.id !== lockedBaseId) && (
                              <button
                                type="button"
                                aria-label="Remove from compare"
                                onClick={() => toggleProductId(prod.id)}
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:bg-white/10"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Verdict Badges (Zero Fake Claims — Strictly Derived from Live Component Wins) */}
                        {(isOverallLeader || isBestValue) && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {isOverallLeader && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#00C853]/14 px-2 py-0.5 text-xs font-bold text-[#008C3A] dark:bg-[#00C853]/18 dark:text-[#4ADE80]">
                                <Award className="h-3 w-3" />
                                <span>
                                  {isBangla ? 'সেরা স্পেক' : 'Spec Leader'}
                                </span>
                              </span>
                            )}
                            {isBestValue && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/12 px-2 py-0.5 text-xs font-bold text-[#DC2626] dark:bg-[#E8262B]/18 dark:text-[#FCA5A5]">
                                <Sparkles className="h-3 w-3" />
                                <span>
                                  {isBangla ? 'সেরা মূল্য' : 'Best Value'}
                                </span>
                              </span>
                            )}
                          </div>
                        )}

                        {/* Clickable Studio Image + Title */}
                        <button
                          type="button"
                          onClick={() => onSelectProduct(prod.id)}
                          className="mt-2.5 flex w-full cursor-pointer flex-col items-start text-left"
                        >
                          <div
                            className={`product-image-well flex w-full items-center justify-center overflow-hidden rounded-xl p-3 ${
                              compact ? 'h-24' : 'h-32'
                            }`}
                          >
                            <TransparentProductImage
                              src={img}
                              alt={title}
                              className="h-full w-full rounded-lg object-contain"
                            />
                          </div>
                          <span className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-[#09090B] transition-colors hover:text-[#DC2626] dark:text-white dark:hover:text-[#E8262B]">
                            {title}
                          </span>
                        </button>

                        {/* Customer Selling Price ONLY + Win Counter */}
                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="text-base font-extrabold text-[#DC2626] dark:text-[#E8262B]">
                              {formatPrice(sellingPrice, isBangla)}
                            </span>
                            {prod.discountPercent > 0 && (
                              <span className="rounded bg-[#DC2626] px-1.5 py-0.5 text-xs font-bold text-white">
                                {isBangla
                                  ? `-${toBanglaNumerals(prod.discountPercent)}%`
                                  : `-${prod.discountPercent}%`}
                              </span>
                            )}
                          </div>
                          {comparedProducts.length >= 2 && (
                            <span className="font-mono-tech text-xs font-bold text-[#475569] dark:text-zinc-400">
                              {formatNumberLocalized(wins, isBangla)}{' '}
                              {isBangla ? 'জয়' : wins === 1 ? 'win' : 'wins'}
                            </span>
                          )}
                        </div>

                        {/* Quick Add to Cart */}
                        <div className="mt-2.5">
                          <Button
                            type="button"
                            size="xs"
                            disabled={!inStock}
                            onClick={() => onAddToCart(prod)}
                            className="h-8 w-full gap-1.5 rounded-xl text-xs font-bold"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>
                              {inStock
                                ? isBangla
                                  ? 'কার্টে যোগ করুন'
                                  : 'Add to Cart'
                                : isBangla
                                  ? 'স্টক শেষ'
                                  : 'Out of Stock'}
                            </span>
                          </Button>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {visibleGroups.length === 0 ? (
                  <tr>
                    <td
                      colSpan={comparedProducts.length + 1}
                      className="p-8 text-center text-xs text-[#64748B] dark:text-zinc-400"
                    >
                      {isBangla
                        ? 'এই কম্পোনেন্ট গ্রুপে কোনো পার্থক্য নেই — সব স্পেক সমান!'
                        : 'No differing specs in this component view — all compared items match!'}
                    </td>
                  </tr>
                ) : (
                  visibleGroups.map((group) => {
                    const GroupIcon = GROUP_ICONS[group.id];
                    const isCollapsed = Boolean(collapsedGroups[group.id]);
                    const leaderProd =
                      group.groupLeaderIndices.length === 1
                        ? comparedProducts[group.groupLeaderIndices[0]]
                        : null;

                    return (
                      <React.Fragment key={group.id}>
                        {/* Component Subsystem Section Header Row */}
                        <tr className="border-t border-[#E2E8F0] bg-[#F8FAFC] dark:border-white/10 dark:bg-[#0E0E12]">
                          <td colSpan={comparedProducts.length + 1} className="p-0">
                            <button
                              type="button"
                              onClick={() => toggleGroupCollapse(group.id)}
                              className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F1F5F9] dark:hover:bg-[#141419]"
                            >
                              <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#E8262B]/15 dark:text-[#E8262B]">
                                  <GroupIcon className="h-3.5 w-3.5" />
                                </span>
                                <span className="text-xs font-extrabold tracking-wide text-[#09090B] uppercase dark:text-white">
                                  {isBangla ? group.titleBn : group.titleEn}
                                </span>
                                <span className="font-mono-tech rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-xs font-semibold text-[#64748B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400">
                                  {formatNumberLocalized(group.rows.length, isBangla)}
                                </span>
                              </div>

                              <div className="flex items-center gap-2.5">
                                {leaderProd && (
                                  <span className="hidden items-center gap-1 rounded-full border border-[#00C853]/30 bg-[#00C853]/10 px-2.5 py-0.5 text-xs font-bold text-[#008C3A] sm:inline-flex dark:text-[#4ADE80]">
                                    <Award className="h-3 w-3" />
                                    <span className="max-w-[180px] truncate">
                                      {isBangla ? 'এগিয়ে:' : 'Leads:'}{' '}
                                      {isBangla && leaderProd.titleBn
                                        ? leaderProd.titleBn
                                        : leaderProd.title}
                                    </span>
                                  </span>
                                )}
                                <ChevronDown
                                  className={`h-4 w-4 text-[#64748B] transition-transform duration-200 dark:text-zinc-400 ${
                                    isCollapsed ? '-rotate-90' : ''
                                  }`}
                                />
                              </div>
                            </button>
                          </td>
                        </tr>

                        {/* Individual Component Rows inside Subsystem */}
                        {!isCollapsed &&
                          group.rows.map((row) => (
                            <tr
                              key={row.id}
                              className="border-t border-[#E2E8F0]/80 dark:border-white/[0.07]"
                            >
                              <td className="bg-[#F8FAFC]/70 p-3 align-top font-semibold text-[#475569] dark:bg-[#0E0E12]/70 dark:text-zinc-300">
                                <div className="flex items-center gap-1.5">
                                  <span>
                                    {isBangla ? row.labelBn : row.labelEn}
                                  </span>
                                  {row.hasDifference && comparedProducts.length >= 2 && (
                                    <span
                                      title={isBangla ? 'পার্থক্য আছে' : 'Differs across models'}
                                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                                    />
                                  )}
                                </div>
                              </td>

                              {row.values.map((cell, cellIdx) => {
                                const isAvailRow = row.id === 'core:availability';
                                const isInStockVal =
                                  isAvailRow && cell.rawValue === 'In Stock';
                                const isOutVal =
                                  isAvailRow && cell.rawValue === 'Out of Stock';

                                return (
                                  <td
                                    key={`${row.id}-${cellIdx}`}
                                    className={`border-l border-[#E2E8F0] p-3 align-top dark:border-white/10 ${
                                      cell.isWinner
                                        ? 'bg-[#00C853]/[0.06] dark:bg-[#00C853]/[0.09]'
                                        : cellIdx === baselineIndex &&
                                            comparedProducts.length >= 2
                                          ? 'bg-[#DC2626]/[0.015] dark:bg-[#E8262B]/[0.02]'
                                          : ''
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span
                                        className={`leading-snug ${
                                          cell.isMissing
                                            ? 'text-[#94A3B8] dark:text-zinc-600'
                                            : isInStockVal
                                              ? 'font-bold text-[#00A844] dark:text-[#4ADE80]'
                                              : isOutVal
                                                ? 'font-bold text-[#DC2626] dark:text-[#F87171]'
                                                : cell.isWinner
                                                  ? 'font-bold text-[#09090B] dark:text-white'
                                                  : 'font-medium text-[#09090B] dark:text-zinc-200'
                                        }`}
                                      >
                                        {cell.displayValue}
                                      </span>

                                      <div className="flex items-center gap-1">
                                        {cell.deltaFromBaseline && (
                                          <span
                                            className={`font-mono-tech rounded-md px-1.5 py-0.5 text-xs font-bold leading-none ${
                                              cell.deltaPositive
                                                ? 'bg-[#00C853]/14 text-[#008C3A] dark:bg-[#00C853]/20 dark:text-[#4ADE80]'
                                                : 'bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#E8262B]/18 dark:text-[#FCA5A5]'
                                            }`}
                                          >
                                            {cell.deltaFromBaseline}
                                          </span>
                                        )}
                                        {cell.isWinner && (
                                          <span
                                            title={isBangla ? 'এই কম্পোনেন্টে সেরা' : 'Best in this component'}
                                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#00C853] text-white"
                                          >
                                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Color Swatches Preview for Available Colors Component */}
                                    {cell.swatches && cell.swatches.length > 0 && (
                                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                        {cell.swatches.map((sw, sIdx) => (
                                          <span
                                            key={`${sw.name}-${sIdx}`}
                                            title={sw.name}
                                            className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300"
                                          >
                                            {sw.colorHex && (
                                              <span
                                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/20 dark:border-white/30"
                                                style={{ backgroundColor: sw.colorHex }}
                                              />
                                            )}
                                            <span className="max-w-[96px] truncate">
                                              {sw.name}
                                            </span>
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    {/* Normalized Visual Metric Bar */}
                                    {cell.barPercent !== null &&
                                      comparedProducts.length >= 2 && (
                                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-white/10">
                                          <div
                                            style={{ width: `${cell.barPercent}%` }}
                                            className={`h-full rounded-full transition-all duration-300 ${
                                              cell.isWinner
                                                ? 'bg-[#00C853]'
                                                : 'bg-[#94A3B8] dark:bg-zinc-500'
                                            }`}
                                          />
                                        </div>
                                      )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
