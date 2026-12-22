import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Languages,
  ListFilter,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  AnimatedCollapse,
  MT_EASE_OUT,
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
} from '../motion/MotionPrimitives';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import {
  CATEGORY_SPEC_PACKS,
  findDuplicateSpecKeys,
  getCategorySpecPack,
  getPresetValuesForKey,
  mergePresetSpecsWithoutDuplicates,
  normalizeSpecKey,
  reorderSpecRows,
  serializeSpecRows,
  SUGGESTED_SPEC_KEYS,
  UNIVERSAL_QUICK_ADD_SPECS,
  type SpecRowDraft,
} from '../../utils/specPresets';

const CUSTOM_SENTINEL = '__CUSTOM_VALUE__';

interface GadgetSpecsBuilderProps {
  categoryId: string;
  rows: SpecRowDraft[];
  onChange: React.Dispatch<React.SetStateAction<SpecRowDraft[]>>;
  isBangla?: boolean;
}

export const GadgetSpecsBuilder: React.FC<GadgetSpecsBuilderProps> = ({
  categoryId,
  rows,
  onChange,
  isBangla = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [showAllBangla, setShowAllBangla] = useState(false);
  const [showOtherPacks, setShowOtherPacks] = useState(false);
  const [expandedBanglaIds, setExpandedBanglaIds] = useState<
    Record<string, boolean>
  >({});
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const activeCategoryPack = useMemo(
    () => getCategorySpecPack(categoryId),
    [categoryId]
  );

  const existingNormalizedKeys = useMemo(
    () => new Set(rows.map((r) => normalizeSpecKey(r.key)).filter(Boolean)),
    [rows]
  );

  const duplicateKeys = useMemo(() => findDuplicateSpecKeys(rows), [rows]);

  const summary = useMemo(() => {
    const serialized = serializeSpecRows(rows);
    const highlightCount = serialized.specs.filter((s) => s.isHighlight).length;
    return {
      validCount: serialized.specs.length,
      skippedEmptyCount: serialized.skippedEmptyCount,
      highlightCount,
    };
  }, [rows]);

  const missingInActivePack = useMemo(
    () =>
      activeCategoryPack.specs.filter(
        (p) => !existingNormalizedKeys.has(normalizeSpecKey(p.key))
      ).length,
    [activeCategoryPack, existingNormalizedKeys]
  );

  const updateRow = (
    idx: number,
    patch: Partial<SpecRowDraft> | ((row: SpecRowDraft) => SpecRowDraft)
  ) => {
    onChange((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        return typeof patch === 'function' ? patch(row) : { ...row, ...patch };
      })
    );
  };

  const handleAddEmptyRow = () => {
    onChange((prev) => [
      ...prev,
      {
        id: `spec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        key: '',
        value: '',
        valueBn: '',
        isHighlight: false,
        customMode: false,
      },
    ]);
  };

  const handleMove = (from: number, to: number) => {
    onChange((prev) => reorderSpecRows(prev, from, to));
  };

  return (
    <div>
      {/* Header Row */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Wrench className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
          <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
            {isBangla ? 'গ্যাজেট স্পেসিফিকেশন' : 'Gadget Specifications'}
          </h3>
          <span className="rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-xs font-semibold text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
            {isBangla
              ? `${formatNumberLocalized(summary.validCount, true)}টি স্পেক`
              : `${summary.validCount} specs`}
            {summary.highlightCount > 0
              ? ` • ${formatNumberLocalized(summary.highlightCount, isBangla)} ★`
              : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
            transition={MT_SPRING_SNAPPY}
            onClick={() => setShowAllBangla((v) => !v)}
            title={
              isBangla
                ? 'সব সারিতে বাংলা মান ইনপুট দেখান'
                : 'Show Bangla value inputs on all rows'
            }
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition ${
              showAllBangla
                ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B]/75 dark:bg-[#DC2626]/18 dark:text-white'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400 dark:hover:border-white/25 dark:hover:text-zinc-100'
            }`}
          >
            <Languages className="h-3 w-3" />
            <span>BN</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
            transition={MT_SPRING_SNAPPY}
            onClick={handleAddEmptyRow}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DC2626] bg-[#DC2626] px-2.5 py-1 text-xs font-bold text-white transition hover:border-[#B91C1C] hover:bg-[#B91C1C]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isBangla ? 'নতুন সারি' : 'Add Row'}</span>
          </motion.button>
        </div>
      </div>

      {/* Compact Category Preset & Quick-Add Bar */}
      <div className="mb-3 rounded-xl border border-[#E2E8F0] bg-white p-2.5 dark:border-white/10 dark:bg-[#08080A]">
        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileTap={
              prefersReducedMotion || missingInActivePack === 0
                ? undefined
                : { scale: 0.96 }
            }
            transition={MT_SPRING_SNAPPY}
            disabled={missingInActivePack === 0}
            onClick={() =>
              onChange((prev) =>
                mergePresetSpecsWithoutDuplicates(prev, activeCategoryPack.specs)
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DC2626] bg-[#DC2626] px-3 py-1 text-xs font-bold text-white transition-colors hover:border-[#B91C1C] hover:bg-[#B91C1C] disabled:cursor-default disabled:border-[#E2E8F0] disabled:bg-[#F8FAFC] disabled:text-[#475569] dark:disabled:border-white/10 dark:disabled:bg-[#141419] dark:disabled:text-zinc-300"
          >
            {missingInActivePack === 0 ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#E8262B]" />
                <span>
                  {isBangla
                    ? `${activeCategoryPack.label} যুক্ত হয়েছে`
                    : `${activeCategoryPack.label} Applied`}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {isBangla
                    ? `${activeCategoryPack.label} কুইক-ফিল (+${formatNumberLocalized(missingInActivePack, true)})`
                    : `Quick-Fill ${activeCategoryPack.label} (+${missingInActivePack})`}
                </span>
              </>
            )}
          </motion.button>

          <button
            type="button"
            onClick={() => setShowOtherPacks((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#475569] transition hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
          >
            <span>{isBangla ? 'অন্যান্য প্যাক' : 'Other Packs'}</span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${
                showOtherPacks ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        <AnimatedCollapse open={showOtherPacks}>
          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-2.5 dark:border-white/10">
            {CATEGORY_SPEC_PACKS.map((pack) => {
              const missingCount = pack.specs.filter(
                (s) => !existingNormalizedKeys.has(normalizeSpecKey(s.key))
              ).length;
              return (
                <button
                  key={pack.label}
                  type="button"
                  disabled={missingCount === 0}
                  onClick={() =>
                    onChange((prev) =>
                      mergePresetSpecsWithoutDuplicates(prev, pack.specs)
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#18181B] transition hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-default disabled:opacity-55 dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B] dark:hover:text-white"
                >
                  {missingCount === 0 ? (
                    <Check className="h-3 w-3 text-[#DC2626]" />
                  ) : (
                    <Plus className="h-3 w-3 text-[#64748B] dark:text-zinc-400" />
                  )}
                  <span>{pack.label}</span>
                </button>
              );
            })}
          </div>
        </AnimatedCollapse>

        {/* Quick-Add Individual Spec Chips */}
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-2.5 dark:border-white/10">
          {UNIVERSAL_QUICK_ADD_SPECS.map((preset) => {
            const alreadyAdded = existingNormalizedKeys.has(
              normalizeSpecKey(preset.key)
            );
            return (
              <button
                key={preset.key}
                type="button"
                disabled={alreadyAdded}
                onClick={() =>
                  onChange((prev) =>
                    mergePresetSpecsWithoutDuplicates(prev, [preset])
                  )
                }
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                  alreadyAdded
                    ? 'cursor-default border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:border-[#E8262B] dark:hover:text-white'
                }`}
              >
                {alreadyAdded ? (
                  <Check className="h-2.5 w-2.5 text-[#DC2626]" />
                ) : (
                  <span className="text-[#64748B] dark:text-zinc-500">+</span>
                )}
                <span>{preset.key}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gentle Duplicate Key Warning */}
      {duplicateKeys.size > 0 && (
        <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B] dark:border-[#DC2626]/45 dark:bg-[#DC2626]/12 dark:text-zinc-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
          <span>
            {isBangla ? 'ডুপ্লিকেট স্পেক কী পাওয়া গেছে (' : 'Duplicate spec key detected ('}
            <strong className="font-semibold text-[#09090B] dark:text-white">
              {Array.from(duplicateKeys).join(', ')}
            </strong>
            {isBangla
              ? ')। ডুপ্লিকেট মুছুন অথবা সর্বশেষ পূরণকৃত মানটি সংরক্ষিত হবে।'
              : '). Remove duplicates or only the latest filled entry will be saved.'}
          </span>
        </div>
      )}

      {/* Autocomplete Key Datalist */}
      <datalist id="miles-tech-spec-keys">
        {SUGGESTED_SPEC_KEYS.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>

      {/* Spec Rows List */}
      <div className="space-y-2">
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-4 text-center text-xs text-[#64748B] dark:border-white/15 dark:bg-[#08080A] dark:text-zinc-400">
            {isBangla ? (
              <>
                এখনও কোনো স্পেসিফিকেশন যোগ করা হয়নি। উপরের ক্যাটাগরি প্যাক ব্যবহার করুন অথবা{' '}
                <strong className="text-[#09090B] dark:text-white">নতুন সারি</strong>-এ ক্লিক করুন।
              </>
            ) : (
              <>
                No specifications added yet. Use a category preset pack above or click{' '}
                <strong className="text-[#09090B] dark:text-white">Add Row</strong>.
              </>
            )}
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {rows.map((row, idx) => {
              const normKey = normalizeSpecKey(row.key);
              const isDuplicate = Boolean(normKey && duplicateKeys.has(normKey));
              const presetValues = getPresetValuesForKey(row.key);
              const isValueInPresets = Boolean(
                presetValues && row.value.trim() && presetValues.includes(row.value)
              );
              const useDropdown = Boolean(
                presetValues &&
                  !row.customMode &&
                  (!row.value.trim() || isValueInPresets)
              );
              const showBnRow =
                showAllBangla ||
                Boolean(expandedBanglaIds[row.id]) ||
                Boolean(row.valueBn.trim());
              const isBeingDragged = dragIdx === idx;
              const isDropTarget = dragOverIdx === idx && dragIdx !== null && dragIdx !== idx;

              return (
                <motion.div
                  key={row.id}
                  layout={!prefersReducedMotion ? 'position' : undefined}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.97, transition: { duration: 0.16, ease: MT_EASE_OUT } }
                  }
                  transition={MT_SPRING_SMOOTH}
                >
                  <div
                    draggable
                    onDragStart={(e) => {
                      setDragIdx(idx);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIdx !== idx) setDragOverIdx(idx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null && dragIdx !== idx) {
                        handleMove(dragIdx, idx);
                      }
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    className={`group rounded-xl border p-2 transition ${
                      isDropTarget
                        ? 'border-[#DC2626] bg-[#FEF2F2] dark:bg-[#DC2626]/12'
                        : isDuplicate
                          ? 'border-[#DC2626]/65 bg-[#FEF2F2]/60 dark:bg-[#DC2626]/[0.08]'
                          : row.isHighlight
                            ? 'border-[#DC2626]/45 bg-white dark:border-[#DC2626]/45 dark:bg-[#141419]'
                            : 'border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]'
                    } ${isBeingDragged ? 'opacity-50' : ''}`}
                  >
                <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
                  {/* Subtle Drag Grip + Up/Down Reorder Controls */}
                  <div className="flex shrink-0 items-center gap-0.5 opacity-55 transition-opacity group-hover:opacity-100">
                    <span
                      title="Drag to reorder"
                      className="hidden cursor-grab text-[#94A3B8] hover:text-[#475569] active:cursor-grabbing sm:inline-flex dark:text-zinc-600 dark:hover:text-zinc-300"
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>
                    <div className="flex flex-col">
                      <button
                        type="button"
                        aria-label="Move spec up"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, idx - 1)}
                        className="flex h-3.5 w-4 cursor-pointer items-center justify-center rounded text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#09090B] disabled:cursor-default disabled:opacity-25 dark:text-zinc-500 dark:hover:bg-[#141419] dark:hover:text-white"
                      >
                        <ChevronUp className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move spec down"
                        disabled={idx === rows.length - 1}
                        onClick={() => handleMove(idx, idx + 1)}
                        className="flex h-3.5 w-4 cursor-pointer items-center justify-center rounded text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#09090B] disabled:cursor-default disabled:opacity-25 dark:text-zinc-500 dark:hover:bg-[#141419] dark:hover:text-white"
                      >
                        <ChevronDown className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </div>

                  {/* Spec Key Input */}
                  <input
                    type="text"
                    list="miles-tech-spec-keys"
                    value={row.key}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      const nextPresets = getPresetValuesForKey(nextKey);
                      updateRow(idx, (curr) => ({
                        ...curr,
                        key: nextKey,
                        customMode:
                          nextPresets &&
                          curr.value.trim() &&
                          !nextPresets.includes(curr.value)
                            ? true
                            : false,
                      }));
                    }}
                    placeholder={
                      isBangla
                        ? 'স্পেক লেবেল (যেমন Battery)'
                        : 'Spec label (e.g. Battery)'
                    }
                    className={`h-9 w-[42%] min-w-[125px] rounded-lg border bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#09090B] placeholder:text-[#64748B] outline-none sm:w-[32%] dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] ${
                      isDuplicate
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-[#E2E8F0] focus:border-[#DC2626] dark:border-white/10 dark:focus:border-[#E8262B]'
                    }`}
                  />

                  {/* Smart Preset Dropdown OR Custom Editable Input */}
                  <div className="flex min-w-[155px] flex-1 items-center gap-1.5">
                    {useDropdown && presetValues ? (
                      <select
                        value={row.value}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === CUSTOM_SENTINEL) {
                            updateRow(idx, { customMode: true });
                          } else {
                            updateRow(idx, { value: val, customMode: false });
                          }
                        }}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:focus:border-[#E8262B]"
                      >
                        <option value="">
                          {isBangla
                            ? `${row.key.trim()} প্রিসেট নির্বাচন করুন...`
                            : `Select ${row.key.trim()} preset...`}
                        </option>
                        {presetValues.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                        <option value={CUSTOM_SENTINEL}>
                          {isBangla ? 'কাস্টম মান লিখুন...' : 'Custom value...'}
                        </option>
                      </select>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={row.value}
                          onChange={(e) =>
                            updateRow(idx, { value: e.target.value })
                          }
                          placeholder={
                            presetValues
                              ? isBangla
                                ? `কাস্টম ${row.key.trim()} মান...`
                                : `Custom ${row.key.trim()} value...`
                              : isBangla
                                ? 'মান লিখুন (যেমন 38 Hours with Case)'
                                : 'Value (e.g. 38 Hours with Case)'
                          }
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                        />
                        {presetValues && (
                          <button
                            type="button"
                            title={
                              isBangla
                                ? 'প্রিসেট তালিকা দেখান'
                                : 'Switch back to preset dropdown'
                            }
                            onClick={() =>
                              updateRow(idx, (curr) => ({
                                ...curr,
                                customMode: false,
                                value: presetValues.includes(curr.value)
                                  ? curr.value
                                  : '',
                              }))
                            }
                            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs font-bold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B] dark:hover:text-white"
                          >
                            <ListFilter className="h-3.5 w-3.5 text-[#DC2626]" />
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Clean Right Action Cluster: Star + BN Toggle + Remove */}
                  <div className="flex shrink-0 items-center gap-1">
                    <motion.button
                      type="button"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                      transition={MT_SPRING_SNAPPY}
                      aria-label={
                        row.isHighlight
                          ? isBangla
                            ? 'হাইলাইট সরান'
                            : 'Remove spec highlight'
                          : isBangla
                            ? 'প্রোডাক্ট কার্ডে হাইলাইট করুন'
                            : 'Highlight key spec on product cards & details'
                      }
                      title={
                        row.isHighlight
                          ? isBangla
                            ? 'হাইলাইট করা স্পেক (সরাতে ক্লিক করুন)'
                            : 'Highlighted key spec (click to unstar)'
                          : isBangla
                            ? 'কার্ড ও বিস্তারিত পেজে হাইলাইট করতে স্টার দিন'
                            : 'Star to highlight on product cards & details'
                      }
                      onClick={() =>
                        updateRow(idx, { isHighlight: !row.isHighlight })
                      }
                      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition ${
                        row.isHighlight
                          ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B]/70 dark:bg-[#DC2626]/18 dark:text-[#E8262B]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-500 dark:hover:border-white/25 dark:hover:text-zinc-200'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          row.isHighlight ? 'fill-current' : ''
                        }`}
                      />
                    </motion.button>

                    {!showAllBangla && (
                      <button
                        type="button"
                        title={
                          isBangla
                            ? 'ঐচ্ছিক বাংলা মান যোগ করুন (valueBn)'
                            : 'Add optional Bangla value (valueBn)'
                        }
                        onClick={() =>
                          setExpandedBanglaIds((prev) => ({
                            ...prev,
                            [row.id]: !prev[row.id],
                          }))
                        }
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border text-xs font-bold transition ${
                          showBnRow
                            ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B]/70 dark:bg-[#DC2626]/18 dark:text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-500 dark:hover:border-white/25 dark:hover:text-zinc-200'
                        }`}
                      >
                        BN
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={isBangla ? 'সারি মুছুন' : 'Remove spec row'}
                      onClick={() =>
                        onChange((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:bg-[#DC2626]/18 dark:hover:text-[#E8262B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Optional Bangla Spec Value Input */}
                <AnimatedCollapse open={showBnRow}>
                  <div className="mt-2 flex items-center gap-2 pl-6 sm:pl-9">
                    <span className="shrink-0 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-xs font-bold text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
                      BN
                    </span>
                    <input
                      type="text"
                      value={row.valueBn}
                      onChange={(e) =>
                        updateRow(idx, { valueBn: e.target.value })
                      }
                      placeholder={
                        isBangla
                          ? `${row.key.trim() || 'এই স্পেক'}-এর ঐচ্ছিক বাংলা মান (যেমন ব্লুটুথ ৫.৪)`
                          : `Optional Bangla value for ${row.key.trim() || 'this spec'} (e.g. ব্লুটুথ ৫.৪)`
                      }
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                    />
                  </div>
                </AnimatedCollapse>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};
