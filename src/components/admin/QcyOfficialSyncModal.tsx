import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Glasses,
  Headphones,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  Watch,
  X,
} from 'lucide-react';
import type { Product } from '../../types/models';
import type { AdminProductPayload } from '../../context/StoreContext';
import {
  resolveImageUploadConfig,
  uploadProductImageFile,
  uploadRemoteImageUrl,
} from '../../services/imageUploadService';
import { calculateDiscountPercent } from '../../utils/productEditorUtils';
import { formatPrice } from '../../utils/priceFormatter';
import {
  calculateQcyUsdToBdtPricing,
  DEFAULT_QCY_PRICING_CONFIG,
  fetchQcyOfficialCatalog,
  parseQcyProductsToDrafts,
  type QcyImportDraft,
  type QcyPricingConfig,
  type ShopifyQcyProduct,
} from '../../utils/qcySyncUtils';
import {
  buildMultiBrandPresetDrafts,
  type MultiBrandPresetType,
} from '../../utils/multiBrandCatalogUtils';
import {
  MT_EASE_OUT,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import { MilesTechButton } from '../ui/MilesTechButton';
import { TransparentProductImage } from '../product/TransparentProductImage';

interface QcyOfficialSyncModalProps {
  open: boolean;
  existingProducts: Product[];
  initialPreset?: MultiBrandPresetType | null;
  onCreateProduct: (
    payload: AdminProductPayload
  ) => Promise<{ ok: boolean; id?: string; error?: string }>;
  onUpdateProduct: (
    id: string,
    patch: Partial<AdminProductPayload>
  ) => Promise<{ ok: boolean; error?: string }>;
  onSavedSuccess?: () => void;
  onClose: () => void;
}

type FilterView = 'all' | 'priority' | 'new' | 'existing';
type ActiveSourceMode = 'qcy' | MultiBrandPresetType | null;

const PRESET_LABELS: Record<MultiBrandPresetType, string> = {
  earbuds_16plus: 'Multi-Brand Earbuds Lineup (17 Models)',
  smartglasses: 'Smart Glasses Lineup (3 Models)',
  wearables: 'Smartwatches Lineup (3 Models)',
  powerbanks: 'Power Banks Lineup (4 Models)',
};

export const QcyOfficialSyncModal: React.FC<QcyOfficialSyncModalProps> = ({
  open,
  existingProducts,
  initialPreset = null,
  onCreateProduct,
  onUpdateProduct,
  onSavedSuccess,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const uploadConfig = useMemo(() => resolveImageUploadConfig(), []);
  const canRehostImgbb = uploadConfig.provider === 'imgbb';

  const [pricingConfig, setPricingConfig] = useState<QcyPricingConfig>(
    DEFAULT_QCY_PRICING_CONFIG
  );
  const [activeSourceMode, setActiveSourceMode] = useState<ActiveSourceMode>(null);
  const [rawShopifyProducts, setRawShopifyProducts] = useState<
    ShopifyQcyProduct[]
  >([]);
  const [drafts, setDrafts] = useState<QcyImportDraft[]>([]);
  const [filterView, setFilterView] = useState<FilterView>('all');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');

  const [isFetching, setIsFetching] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [usedFallbackCatalog, setUsedFallbackCatalog] = useState(false);
  const [loadStatusMessage, setLoadStatusMessage] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchWarnings, setFetchWarnings] = useState<string[]>([]);
  const [fetchedAtLabel, setFetchedAtLabel] = useState<string | null>(null);
  const [rehostingDraftId, setRehostingDraftId] = useState<string | null>(null);

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState<string | null>(null);
  const [publishSummary, setPublishSummary] = useState<{
    created: number;
    updated: number;
    skipped: number;
    errors: string[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPublishing) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, isPublishing, onClose]);

  const handleLoadMultiBrandPreset = (preset: MultiBrandPresetType) => {
    setFetchError(null);
    setFetchWarnings([]);
    setUsedFallbackCatalog(false);
    setPublishSummary(null);
    setActiveSourceMode(preset);
    setHasFetched(true);
    setRawShopifyProducts([]);
    setFetchedAtLabel(new Date().toLocaleTimeString());
    const generated = buildMultiBrandPresetDrafts(
      preset,
      existingProducts,
      pricingConfig
    );
    const dupCount = generated.filter((d) => d.duplicate.isDuplicate).length;
    const readyCount = generated.length - dupCount;
    setDrafts(generated);
    setFilterView('all');
    setBrandFilter('ALL');
    setLoadStatusMessage(
      `Loaded ${PRESET_LABELS[preset]} • ${readyCount} new ready, ${dupCount} already in Firestore (skipped)`
    );
  };

  useEffect(() => {
    if (!open || !initialPreset) return;
    handleLoadMultiBrandPreset(initialPreset);
    // Intentionally load preset once per open when triggered from /admin shortcut
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPreset]);

  const handleFetchOfficialQcy = async () => {
    setIsFetching(true);
    setFetchError(null);
    setFetchWarnings([]);
    setUsedFallbackCatalog(false);
    setLoadStatusMessage(null);
    setPublishSummary(null);

    const res = await fetchQcyOfficialCatalog();
    setIsFetching(false);

    if (!res.ok) {
      setFetchError(
        res.error || 'Could not fetch official QCY earbuds catalog.'
      );
      return;
    }

    setActiveSourceMode('qcy');
    setHasFetched(true);
    setUsedFallbackCatalog(Boolean(res.usedFallbackCatalog));
    setRawShopifyProducts(res.products);
    setFetchWarnings(res.warnings ?? []);
    setFetchedAtLabel(
      res.fetchedAt ? new Date(res.fetchedAt).toLocaleTimeString() : null
    );
    const parsed = parseQcyProductsToDrafts(
      res.products,
      existingProducts,
      pricingConfig
    );
    const dupCount = parsed.filter((d) => d.duplicate.isDuplicate).length;
    const readyCount = parsed.length - dupCount;
    setDrafts(parsed);
    setFilterView('all');
    setBrandFilter('ALL');
    setLoadStatusMessage(
      `Synced ${parsed.length} Official QCY Earbuds (incl. HT08, HT05, HT15, T13 ANC) • ${readyCount} new ready, ${dupCount} already in Firestore`
    );
  };

  const handleRecalculatePricing = () => {
    if (hasFetched && activeSourceMode) {
      // Preserve user action choices & ImgBB re-hosted images while updating USD->BDT math
      const actionByKey = new Map(drafts.map((d) => [d.sourceKey, d.action]));
      const imgByKey = new Map(
        drafts
          .filter((d) => d.isImgbbRehosted)
          .map((d) => [d.sourceKey, { imageUrl: d.imageUrl, galleryUrls: d.galleryUrls }])
      );
      const baseList =
        activeSourceMode === 'qcy'
          ? parseQcyProductsToDrafts(
              rawShopifyProducts,
              existingProducts,
              pricingConfig
            )
          : buildMultiBrandPresetDrafts(
              activeSourceMode,
              existingProducts,
              pricingConfig
            );

      const recalculated = baseList.map((d) => {
        const savedAction = actionByKey.get(d.sourceKey);
        const savedImg = imgByKey.get(d.sourceKey);
        return {
          ...d,
          action: savedAction ?? d.action,
          ...(savedImg
            ? {
                imageUrl: savedImg.imageUrl,
                galleryUrls: savedImg.galleryUrls,
                isImgbbRehosted: true,
              }
            : {}),
        };
      });
      setDrafts(recalculated);
      return;
    }

    setDrafts((prev) =>
      prev.map((d) => {
        const nextPricing = calculateQcyUsdToBdtPricing(
          [d.minUsd, d.maxUsd],
          pricingConfig
        );
        return {
          ...d,
          minPrice: nextPricing.minPrice,
          mainPrice: nextPricing.mainPrice,
          maxPrice: nextPricing.maxPrice,
          profitAmount: nextPricing.profitAmount,
          profitPercent: nextPricing.profitPercent,
        };
      })
    );
  };

  const updateDraftAction = (
    draftId: string,
    action: QcyImportDraft['action']
  ) => {
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, action } : d))
    );
  };

  const handleBulkAction = (mode: 'new' | 'update_existing' | 'skip_all') => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (mode === 'skip_all') return { ...d, action: 'skip' };
        if (mode === 'new') {
          return d.duplicate.isDuplicate
            ? { ...d, action: 'skip' }
            : { ...d, action: 'import' };
        }
        // update_existing
        if (d.duplicate.isDuplicate && d.duplicate.matchedProductId) {
          return { ...d, action: 'merge' };
        }
        return d;
      })
    );
  };

  const handleRehostImageToImgbb = async (draft: QcyImportDraft) => {
    if (!canRehostImgbb || !draft.imageUrl) return;
    setRehostingDraftId(draft.draftId);
    setFetchError(null);
    try {
      let hostedUrl = '';
      try {
        const remoteRes = await uploadRemoteImageUrl(draft.imageUrl, {
          name: draft.sku.toLowerCase(),
          config: uploadConfig,
        });
        hostedUrl = remoteRes.url;
      } catch {
        // Fallback to direct blob download + multipart file upload if remote host blocks ImgBB URL fetch
        const resp = await fetch(draft.imageUrl);
        if (!resp.ok) throw new Error(`Image download HTTP ${resp.status}`);
        const blob = await resp.blob();
        const ext = blob.type.includes('png')
          ? 'png'
          : blob.type.includes('webp')
            ? 'webp'
            : 'jpg';
        const file = new File([blob], `${draft.sku.toLowerCase()}.${ext}`, {
          type: blob.type || 'image/jpeg',
        });
        const uploaded = await uploadProductImageFile(file, {
          config: uploadConfig,
        });
        hostedUrl = uploaded.url;
      }
      setDrafts((prev) =>
        prev.map((d) =>
          d.draftId === draft.draftId
            ? { ...d, imageUrl: hostedUrl, isImgbbRehosted: true }
            : d
        )
      );
    } catch (err) {
      setFetchError(
        `ImgBB re-host failed for ${draft.title}: ${
          err instanceof Error ? err.message : 'CORS or upload error'
        }. Official HTTPS image URL is still ready to publish.`
      );
    } finally {
      setRehostingDraftId(null);
    }
  };

  const stats = useMemo(() => {
    const priorityCount = drafts.filter((d) => d.isPriorityModel).length;
    const newCount = drafts.filter((d) => !d.duplicate.isDuplicate).length;
    const existingCount = drafts.filter((d) => d.duplicate.isDuplicate).length;
    const readyImport = drafts.filter((d) => d.action === 'import').length;
    const readyMerge = drafts.filter((d) => d.action === 'merge').length;
    return {
      total: drafts.length,
      priorityCount,
      newCount,
      existingCount,
      readyImport,
      readyMerge,
      readyTotal: readyImport + readyMerge,
    };
  }, [drafts]);

  const availableBrands = useMemo(
    () => Array.from(new Set(drafts.map((d) => d.brand))),
    [drafts]
  );

  const visibleDrafts = useMemo(() => {
    let list = drafts;
    if (brandFilter !== 'ALL') {
      list = list.filter((d) => d.brand === brandFilter);
    }
    if (filterView === 'priority') return list.filter((d) => d.isPriorityModel);
    if (filterView === 'new') return list.filter((d) => !d.duplicate.isDuplicate);
    if (filterView === 'existing') return list.filter((d) => d.duplicate.isDuplicate);
    return list;
  }, [drafts, filterView, brandFilter]);

  const handlePublishSelected = async () => {
    const actionable = drafts.filter(
      (d) => d.action === 'import' || d.action === 'merge'
    );
    if (actionable.length === 0) return;

    setIsPublishing(true);
    setPublishSummary(null);
    let created = 0;
    let updated = 0;
    const errors: string[] = [];
    const succeededIds = new Set<string>();

    for (let i = 0; i < actionable.length; i++) {
      const draft = actionable[i];
      setPublishProgress(
        `Publishing ${i + 1} / ${actionable.length}: ${draft.title}`
      );

      const finalMax = Math.max(draft.maxPrice, draft.mainPrice, draft.minPrice, 1);
      const specMap: Record<string, string> = {};
      draft.specs.forEach((sp) => {
        if (sp.key.trim() && sp.value.trim()) {
          specMap[sp.key.trim()] = sp.value.trim();
        }
      });

      const discountPercent = calculateDiscountPercent(
        finalMax,
        draft.originalPrice
      );

      const payload: AdminProductPayload = {
        sku: draft.sku,
        sourceKey: draft.sourceKey,
        title: draft.title,
        titleBn: draft.titleBn || undefined,
        description: draft.description,
        brand: draft.brand,
        categoryId: draft.categoryId,
        categoryName: draft.categoryName,
        basePrice: finalMax,
        minPrice: draft.minPrice,
        mainPrice: draft.mainPrice,
        maxPrice: finalMax,
        profitAmount: Math.round(draft.mainPrice - draft.minPrice),
        profitPercent:
          draft.minPrice > 0
            ? Math.round(((draft.mainPrice - draft.minPrice) / draft.minPrice) * 100)
            : 0,
        originalPrice:
          draft.originalPrice && draft.originalPrice > finalMax
            ? draft.originalPrice
            : undefined,
        discountPercent,
        imageUrl: draft.imageUrl,
        galleryUrls: draft.galleryUrls,
        images: [draft.imageUrl, ...draft.galleryUrls].filter(Boolean),
        variants: draft.variants.map((v) => ({
          ...v,
          price: Math.max(v.price || finalMax, 1),
        })),
        isImportedFromChina: false,
        estimatedDeliveryDays: draft.estimatedDeliveryDays,
        warranty: draft.warranty,
        specifications: specMap,
        specs: draft.specs,
        searchKeywords: draft.searchKeywords,
        inStock: draft.variants.some((v) => v.stockQuantity > 0),
        isFlashSale: false,
        isBestSeller: false,
        isNewArrival: true,
        isActive: true,
      };

      if (draft.action === 'merge' && draft.duplicate.matchedProductId) {
        const res = await onUpdateProduct(
          draft.duplicate.matchedProductId,
          payload
        );
        if (res.ok) {
          updated++;
          succeededIds.add(draft.draftId);
        } else {
          errors.push(`${draft.title}: ${res.error || 'Update failed'}`);
        }
      } else {
        const res = await onCreateProduct(payload);
        if (res.ok) {
          created++;
          succeededIds.add(draft.draftId);
        } else {
          errors.push(`${draft.title}: ${res.error || 'Create failed'}`);
        }
      }
    }

    setIsPublishing(false);
    setPublishProgress(null);

    const skipped = drafts.filter((d) => d.action === 'skip').length;
    setPublishSummary({ created, updated, skipped, errors });

    if (created > 0 || updated > 0) {
      onSavedSuccess?.();
      // Keep only failed or skipped items visible if errors occurred, otherwise mark synced items as skipped/synced
      setDrafts((prev) =>
        prev.map((d) =>
          succeededIds.has(d.draftId)
            ? {
                ...d,
                duplicate: {
                  isDuplicate: true,
                  matchReason: 'sourceKey',
                  matchedTitle: d.title,
                },
                action: 'skip',
              }
            : d
        )
      );
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sync Official QCY Earbuds"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
        >
          {/* Backdrop */}
          <motion.div
            key="qcy-sync-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.08 : 0.18 }}
            onClick={() => !isPublishing && onClose()}
            className="fixed inset-0 bg-black/55 backdrop-blur-md dark:bg-black/80"
          />

          {/* Modal Surface — Strict Light (#FFFFFF) / Dark (#08080A) Polarity */}
          <motion.div
            key="qcy-sync-panel"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 8, scale: 0.97 }
            }
            transition={
              prefersReducedMotion ? { duration: 0.1 } : MT_SPRING_SWITCH
            }
            className="relative z-10 flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-white/12 dark:bg-[#08080A]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-white/10">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#DC2626]/25 bg-[#DC2626]/10 text-[#DC2626] dark:border-[#E8262B]/30 dark:bg-[#E8262B]/15 dark:text-[#E8262B]">
                  <Headphones className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-bold text-[#09090B] dark:text-white">
                      Multi-Brand Catalog Sync &amp; Importer
                    </h2>
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-[#E8262B]">
                      4 Accessory Categories
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#64748B] dark:text-zinc-400">
                    Sync official QCY earbuds or load our 17-model multi-brand earbuds, Smart Glasses, Smartwatches &amp; Power Banks lineup
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                transition={MT_SPRING_SNAPPY}
                disabled={isPublishing}
                onClick={onClose}
                aria-label="Close QCY Sync Modal"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40 dark:border-white/12 dark:bg-[#0E0E12] dark:text-white dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>

            {/* One-Click Catalog Source Loaders */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] bg-white px-5 py-2.5 dark:border-white/10 dark:bg-[#08080A]">
              <button
                type="button"
                disabled={isFetching || isPublishing}
                onClick={() => handleLoadMultiBrandPreset('earbuds_16plus')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  activeSourceMode === 'earbuds_16plus'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-white dark:hover:border-[#E8262B]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Load Multi-Brand Earbuds Lineup (17 Models)</span>
              </button>

              <button
                type="button"
                disabled={isFetching || isPublishing}
                onClick={handleFetchOfficialQcy}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  activeSourceMode === 'qcy'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-white dark:hover:border-[#E8262B]'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Sync QCY Official</span>
              </button>

              <button
                type="button"
                disabled={isFetching || isPublishing}
                onClick={() => handleLoadMultiBrandPreset('smartglasses')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  activeSourceMode === 'smartglasses'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B]'
                }`}
              >
                <Glasses className="h-3.5 w-3.5" />
                <span>Smart Glasses (3)</span>
              </button>

              <button
                type="button"
                disabled={isFetching || isPublishing}
                onClick={() => handleLoadMultiBrandPreset('wearables')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  activeSourceMode === 'wearables'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B]'
                }`}
              >
                <Watch className="h-3.5 w-3.5" />
                <span>Smartwatches (3)</span>
              </button>

              <button
                type="button"
                disabled={isFetching || isPublishing}
                onClick={() => handleLoadMultiBrandPreset('powerbanks')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  activeSourceMode === 'powerbanks'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B]'
                }`}
              >
                <BatteryCharging className="h-3.5 w-3.5" />
                <span>Power Banks (4)</span>
              </button>
            </div>

            {/* Editable USD -> BDT Pricing Bar + One-Click Fetch */}
            <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 dark:border-white/10 dark:bg-[#0E0E12]">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#475569] dark:text-zinc-400">
                    USD → BDT Rate
                  </label>
                  <input
                    type="number"
                    min={80}
                    max={250}
                    value={pricingConfig.usdToBdtRate}
                    onChange={(e) =>
                      setPricingConfig((p) => ({
                        ...p,
                        usdToBdtRate: Number(e.target.value) || 0,
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:focus:border-[#E8262B]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#475569] dark:text-zinc-400">
                    Shipping / Duty (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={pricingConfig.shippingDutyBdt}
                    onChange={(e) =>
                      setPricingConfig((p) => ({
                        ...p,
                        shippingDutyBdt: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:focus:border-[#E8262B]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#475569] dark:text-zinc-400">
                    Profit Margin (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={pricingConfig.targetMarginPercent}
                    onChange={(e) =>
                      setPricingConfig((p) => ({
                        ...p,
                        targetMarginPercent: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:focus:border-[#E8262B]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#475569] dark:text-zinc-400">
                    Round Step (৳)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={pricingConfig.roundToNearest}
                    onChange={(e) =>
                      setPricingConfig((p) => ({
                        ...p,
                        roundToNearest: Math.max(1, Number(e.target.value) || 10),
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:focus:border-[#E8262B]"
                  />
                </div>

                <div className="col-span-2 flex gap-2 sm:col-span-1">
                  {drafts.length > 0 ? (
                    <MilesTechButton
                      variant="outlined"
                      size="sm"
                      fullWidth
                      onClick={handleRecalculatePricing}
                      className="h-10"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Recalculate</span>
                    </MilesTechButton>
                  ) : (
                    <MilesTechButton
                      size="sm"
                      fullWidth
                      isLoading={isFetching}
                      onClick={handleFetchOfficialQcy}
                      className="h-10"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Fetch QCY</span>
                    </MilesTechButton>
                  )}
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {fetchError && (
                <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[#DC2626]/40 bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] dark:border-[#E8262B]/45 dark:bg-[#DC2626]/12 dark:text-[#FCA5A5]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <span>{fetchError}</span>
                </div>
              )}

              {loadStatusMessage && (
                <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#09090B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#E8262B]" />
                  <span>{loadStatusMessage}</span>
                </div>
              )}

              {usedFallbackCatalog && (
                <div className="mb-4 rounded-2xl border border-[#DC2626]/30 bg-[#FEF2F2] p-3 text-xs text-[#991B1B] dark:border-[#E8262B]/35 dark:bg-[#DC2626]/10 dark:text-[#FCA5A5]">
                  Live QCY storefront endpoints were unreachable in this environment —
                  loaded our 4 guaranteed flagship priority models (HT08, HT05, HT15,
                  T13 ANC) with complete specs, variants, and verified images.
                </div>
              )}

              {fetchWarnings.length > 0 && !usedFallbackCatalog && (
                <div className="mb-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                  Partial fetch notice: {fetchWarnings.join(' · ')}
                </div>
              )}

              {publishSummary && (
                <div className="mb-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/12 dark:bg-[#0E0E12]">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#09090B] dark:text-white">
                    <CheckCircle2 className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                    <span>
                      Sync Complete — Created {publishSummary.created} · Updated{' '}
                      {publishSummary.updated} · Skipped {publishSummary.skipped}
                    </span>
                  </div>
                  {publishSummary.errors.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
                      {publishSummary.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {drafts.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-12 text-center dark:border-white/10 dark:bg-[#0E0E12]">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-[#E8262B]">
                    <Headphones className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#09090B] dark:text-white">
                    Choose a Catalog Lineup to Preview &amp; Sync
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#64748B] dark:text-zinc-400">
                    Load our curated 17-model Multi-Brand Wireless Earbuds lineup (QCY,
                    SoundPEATS, Soundcore, Baseus, CMF, Edifier, Moondrop, Haylou),
                    fetch QCY&apos;s live official catalog, or load Smart Glasses,
                    Smartwatches &amp; Power Banks—complete with specs, color variants,
                    verified images, BDT profit math, and duplicate checks.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                    <MilesTechButton
                      pill
                      onClick={() => handleLoadMultiBrandPreset('earbuds_16plus')}
                    >
                      <Layers className="h-4 w-4" />
                      <span>Load Multi-Brand Earbuds Lineup (17 Models)</span>
                    </MilesTechButton>
                    <MilesTechButton
                      variant="outlined"
                      isLoading={isFetching}
                      pill
                      onClick={handleFetchOfficialQcy}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Sync All QCY Official Earbuds</span>
                    </MilesTechButton>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Filter Tabs + Bulk Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <LayoutGroup id="mt-qcy-sync-filter">
                      <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1 dark:border-white/10 dark:bg-[#0E0E12]">
                        {(
                          [
                            { id: 'all', label: `All (${stats.total})` },
                            {
                              id: 'priority',
                              label: `Flagship Priority (${stats.priorityCount})`,
                            },
                            { id: 'new', label: `New (${stats.newCount})` },
                            {
                              id: 'existing',
                              label: `Existing (${stats.existingCount})`,
                            },
                          ] as { id: FilterView; label: string }[]
                        ).map((tabItem) => {
                          const active = filterView === tabItem.id;
                          return (
                            <button
                              key={tabItem.id}
                              type="button"
                              onClick={() => setFilterView(tabItem.id)}
                              className={`relative cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                                active
                                  ? 'text-white'
                                  : 'text-[#475569] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="mt-qcy-filter-pill"
                                  transition={
                                    prefersReducedMotion
                                      ? { duration: 0.1 }
                                      : MT_SPRING_SWITCH
                                  }
                                  className="pointer-events-none absolute inset-0 rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                                />
                              )}
                              <span className="relative z-10">{tabItem.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </LayoutGroup>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {fetchedAtLabel && (
                        <span className="text-[#64748B] dark:text-zinc-500">
                          Fetched {fetchedAtLabel}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleBulkAction('new')}
                        className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B]"
                      >
                        Select New ({stats.newCount})
                      </button>
                      {stats.existingCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleBulkAction('update_existing')}
                          className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200 dark:hover:border-[#E8262B]"
                        >
                          Update Existing
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleBulkAction('skip_all')}
                        className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#64748B] hover:text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-400 dark:hover:text-white"
                      >
                        Skip All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeSourceMode && activeSourceMode !== 'qcy') {
                            handleLoadMultiBrandPreset(activeSourceMode);
                          } else {
                            handleFetchOfficialQcy();
                          }
                        }}
                        disabled={isFetching}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#DC2626] hover:border-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-[#E8262B]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
                        />
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>

                  {/* Brand Filter Chips when multiple brands are present */}
                  {availableBrands.length > 1 && (
                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => setBrandFilter('ALL')}
                        className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          brandFilter === 'ALL'
                            ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#09090B]/40 dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300'
                        }`}
                      >
                        All Brands ({drafts.length})
                      </button>
                      {availableBrands.map((b) => {
                        const cnt = drafts.filter((d) => d.brand === b).length;
                        const active = brandFilter === b;
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setBrandFilter(b)}
                            className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                                : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300'
                            }`}
                          >
                            {b} ({cnt})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Earbud Cards */}
                  <div className="space-y-3">
                    {visibleDrafts.map((draft) => {
                      const isSkipped = draft.action === 'skip';
                      const isRehosting = rehostingDraftId === draft.draftId;
                      return (
                        <motion.div
                          key={draft.draftId}
                          layout={!prefersReducedMotion ? 'position' : undefined}
                          initial={
                            prefersReducedMotion ? false : { opacity: 0, y: 6 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, ease: MT_EASE_OUT }}
                          className={`rounded-2xl border p-4 transition-colors ${
                            isSkipped
                              ? 'border-[#E2E8F0] bg-[#F8FAFC]/60 opacity-75 dark:border-white/8 dark:bg-[#0E0E12]/60'
                              : 'border-[#E2E8F0] bg-white dark:border-white/12 dark:bg-[#0E0E12]'
                          }`}
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                            {/* Studio Thumbnail */}
                            <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col">
                              <div className="product-image-well flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl p-2">
                                {draft.imageUrl ? (
                                  <TransparentProductImage
                                    src={draft.imageUrl}
                                    alt={draft.title}
                                    loading="lazy"
                                    className="h-full w-full rounded-lg object-contain"
                                  />
                                ) : (
                                  <Headphones className="h-6 w-6 text-[#64748B]" />
                                )}
                              </div>
                              <div className="flex flex-col items-start gap-1 sm:items-center">
                                <span className="font-mono-tech text-xs text-[#64748B] dark:text-zinc-400">
                                  {draft.galleryUrls.length + (draft.imageUrl ? 1 : 0)}{' '}
                                  photo(s)
                                </span>
                                {canRehostImgbb && (
                                  <button
                                    type="button"
                                    disabled={isRehosting || draft.isImgbbRehosted}
                                    onClick={() => handleRehostImageToImgbb(draft)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-default disabled:opacity-60 dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200"
                                  >
                                    {isRehosting ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <UploadCloud className="h-3 w-3" />
                                    )}
                                    <span>
                                      {draft.isImgbbRehosted
                                        ? 'ImgBB Hosted'
                                        : 'Re-host ImgBB'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Details + Specs + Admin Pricing */}
                            <div className="min-w-0 flex-1 space-y-2.5">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <h3 className="text-sm font-bold text-[#09090B] dark:text-white">
                                      {draft.title}
                                    </h3>
                                    {draft.isPriorityModel && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/35 bg-[#DC2626]/10 px-2.5 py-0.5 text-xs font-semibold text-[#DC2626] dark:border-[#E8262B]/40 dark:bg-[#E8262B]/15 dark:text-[#E8262B]">
                                        <Sparkles className="h-3 w-3" />
                                        <span>
                                          {draft.priorityBadge || 'Flagship Priority'}
                                        </span>
                                      </span>
                                    )}
                                    <a
                                      href={draft.sourceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-0.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:text-[#E8262B]"
                                      title="View official QCY page"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#64748B] dark:text-zinc-400">
                                    <span className="font-mono-tech rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 dark:border-white/10 dark:bg-[#141419]">
                                      {draft.brand}
                                    </span>
                                    <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 dark:border-white/10 dark:bg-[#141419]">
                                      {draft.categoryName}
                                    </span>
                                    <span className="font-mono-tech rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 dark:border-white/10 dark:bg-[#141419]">
                                      {draft.sourceKey}
                                    </span>
                                    <span>
                                      {draft.variants.length} color variant(s)
                                    </span>
                                  </div>
                                </div>

                                {/* Action Selector */}
                                <div className="flex shrink-0 items-center gap-1.5">
                                  {draft.duplicate.isDuplicate ? (
                                    <>
                                      <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/35 bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#B91C1C] dark:border-[#E8262B]/40 dark:bg-[#DC2626]/12 dark:text-[#FCA5A5]">
                                        <ShieldAlert className="h-3.5 w-3.5" />
                                        <span>Duplicate</span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateDraftAction(
                                            draft.draftId,
                                            draft.action === 'merge' ? 'skip' : 'merge'
                                          )
                                        }
                                        disabled={!draft.duplicate.matchedProductId}
                                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-40 ${
                                          draft.action === 'merge'
                                            ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                                            : 'border-[#E2E8F0] bg-white text-[#09090B] hover:border-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200'
                                        }`}
                                      >
                                        {draft.action === 'merge'
                                          ? 'Will Update'
                                          : 'Update Existing'}
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateDraftAction(
                                          draft.draftId,
                                          draft.action === 'import' ? 'skip' : 'import'
                                        )
                                      }
                                      className={`cursor-pointer rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                                        draft.action === 'import'
                                          ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#09090B]/30 dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300'
                                      }`}
                                    >
                                      {draft.action === 'import'
                                        ? 'Selected'
                                        : 'Skipped'}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Admin-Only USD -> BDT Pricing & Exact Profit Breakdown */}
                              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs sm:grid-cols-5 dark:border-white/10 dark:bg-[#141419]">
                                <div>
                                  <span className="block text-[#64748B] dark:text-zinc-400">
                                    Official USD
                                  </span>
                                  <span className="font-mono-tech font-bold text-[#09090B] dark:text-white">
                                    ${draft.minUsd.toFixed(2)}
                                    {draft.maxUsd > draft.minUsd
                                      ? `–$${draft.maxUsd.toFixed(2)}`
                                      : ''}
                                  </span>
                                </div>
                                <div>
                                  <span className="block text-[#64748B] dark:text-zinc-400">
                                    Min Cost (Admin)
                                  </span>
                                  <span className="font-mono-tech font-bold text-[#09090B] dark:text-white">
                                    {formatPrice(draft.minPrice)}
                                  </span>
                                </div>
                                <div>
                                  <span className="block text-[#64748B] dark:text-zinc-400">
                                    Main Price
                                  </span>
                                  <span className="font-mono-tech font-bold text-[#09090B] dark:text-white">
                                    {formatPrice(draft.mainPrice)}
                                  </span>
                                </div>
                                <div>
                                  <span className="block text-[#64748B] dark:text-zinc-400">
                                    Customer (Max)
                                  </span>
                                  <span className="font-mono-tech font-bold text-[#DC2626] dark:text-[#E8262B]">
                                    {formatPrice(draft.maxPrice)}
                                  </span>
                                </div>
                                <div className="col-span-2 sm:col-span-1">
                                  <span className="block text-[#64748B] dark:text-zinc-400">
                                    Profit (Admin)
                                  </span>
                                  <span className="font-mono-tech font-bold text-[#09090B] dark:text-white">
                                    +{formatPrice(draft.profitAmount)} (
                                    {draft.profitPercent}%)
                                  </span>
                                </div>
                              </div>

                              {/* Extracted Technical Specs & Color Variants */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {draft.specs.slice(0, 6).map((sp) => (
                                  <span
                                    key={sp.key}
                                    className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-xs text-[#475569] dark:border-white/10 dark:bg-[#08080A] dark:text-zinc-300"
                                  >
                                    <span className="font-semibold text-[#09090B] dark:text-white">
                                      {sp.key}:
                                    </span>{' '}
                                    {sp.value}
                                  </span>
                                ))}
                                {draft.variants.slice(0, 4).map((v) => (
                                  <span
                                    key={v.variantId}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300"
                                  >
                                    <span
                                      className="h-2.5 w-2.5 rounded-full border border-black/15 dark:border-white/20"
                                      style={{ backgroundColor: v.colorHex || '#18181B' }}
                                    />
                                    <span>{v.name}</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 dark:border-white/10 dark:bg-[#0E0E12]">
              <div className="text-xs text-[#475569] dark:text-zinc-400">
                {publishProgress ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-[#09090B] dark:text-white">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DC2626]" />
                    {publishProgress}
                  </span>
                ) : (
                  <span>
                    Ready to publish:{' '}
                    <strong className="text-[#09090B] dark:text-white">
                      {stats.readyImport} new
                    </strong>
                    {stats.readyMerge > 0 ? (
                      <>
                        {' '}
                        ·{' '}
                        <strong className="text-[#09090B] dark:text-white">
                          {stats.readyMerge} update(s)
                        </strong>
                      </>
                    ) : null}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <MilesTechButton
                  variant="outlined"
                  size="sm"
                  pill
                  disabled={isPublishing}
                  onClick={onClose}
                >
                  Close
                </MilesTechButton>
                <MilesTechButton
                  size="sm"
                  pill
                  isLoading={isPublishing}
                  disabled={stats.readyTotal === 0 || isPublishing}
                  onClick={handlePublishSelected}
                >
                  <CloudUpload className="h-4 w-4" />
                  <span>
                    Publish Selected ({stats.readyTotal}) to Firestore
                  </span>
                </MilesTechButton>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
