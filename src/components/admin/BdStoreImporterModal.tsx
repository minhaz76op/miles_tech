import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  Ban,
  Calculator,
  CheckCircle2,
  ClipboardList,
  CopyX,
  GitMerge,
  Globe,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Category, Product } from '../../types/models';
import {
  useStore,
  type AdminProductPayload,
} from '../../context/StoreContext';
import {
  buildBdDraftFromMetadata,
  calculateBdSourcePricing,
  DEFAULT_BD_PRICING_CONFIG,
  fetchBdProductUrl,
  parseBdListingsToDrafts,
  type BdImportDraft,
  type BdPricingConfig,
} from '../../utils/bdStoreImporterUtils';
import {
  ALLOWED_ACCESSORY_CATEGORIES,
  computeAdminPricingSummary,
  findDuplicateProduct,
  type AllowedAccessoryCategoryId,
} from '../../utils/taobaoImporterUtils';
import {
  calculateDiscountPercent,
  generateProductSku,
} from '../../utils/productEditorUtils';
import {
  formatNumberLocalized,
  formatPrice,
} from '../../utils/priceFormatter';
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  uploadProductImageFile,
  validateImageFile,
} from '../../services/imageUploadService';
import {
  MT_EASE_OUT,
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import { GlassModal } from '../ui/GlassDialog';
import { MilesTechButton } from '../ui/MilesTechButton';
import { TransparentProductImage } from '../product/TransparentProductImage';

interface BdStoreImporterModalProps {
  open: boolean;
  categories: Category[];
  existingProducts: Product[];
  onCreateProduct: (
    payload: AdminProductPayload
  ) => Promise<{ ok: boolean; error?: string; id?: string }>;
  onUpdateProduct: (
    productId: string,
    payload: Partial<AdminProductPayload>
  ) => Promise<{ ok: boolean; error?: string }>;
  onSavedSuccess?: () => void;
  onClose: () => void;
}

type ImportMode = 'url' | 'paste';

export const BdStoreImporterModal: React.FC<BdStoreImporterModalProps> = ({
  open,
  categories,
  existingProducts,
  onCreateProduct,
  onUpdateProduct,
  onSavedSuccess,
  onClose,
}) => {
  const { isBangla, showToast } = useStore();
  const prefersReducedMotion = useReducedMotion();

  const [mode, setMode] = useState<ImportMode>('url');
  const [urlInput, setUrlInput] = useState('');
  const [pasteInput, setPasteInput] = useState('');
  const [config, setConfig] = useState<BdPricingConfig>(
    DEFAULT_BD_PRICING_CONFIG
  );
  const [drafts, setDrafts] = useState<BdImportDraft[]>([]);
  const [isFetchingUrls, setIsFetchingUrls] = useState(false);
  const [fetchProgressText, setFetchProgressText] = useState<string | null>(null);
  const [fetchNotices, setFetchNotices] = useState<
    { url: string; message: string; botBlocked?: boolean }[]
  >([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishSummary, setPublishSummary] = useState<string | null>(null);
  const [publishErrors, setPublishErrors] = useState<string[]>([]);
  const [uploadingDraftId, setUploadingDraftId] = useState<string | null>(null);
  const [newSpecKey, setNewSpecKey] = useState<Record<string, string>>({});
  const [newSpecVal, setNewSpecVal] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadDraftRef = useRef<string | null>(null);

  const handleFetchUrls = async () => {
    const urls = urlInput
      .split(/[\r\n,]+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u));

    if (urls.length === 0) {
      showToast(
        isBangla
          ? 'অন্তত একটি সঠিক https:// BD স্টোর লিংক দিন'
          : 'Enter at least one valid https:// BD store product URL'
      );
      return;
    }

    setIsFetchingUrls(true);
    setPublishSummary(null);
    setPublishErrors([]);
    setFetchNotices([]);

    const collectedDrafts: BdImportDraft[] = [...drafts];
    const notices: { url: string; message: string; botBlocked?: boolean }[] = [];

    for (let i = 0; i < urls.length; i++) {
      const targetUrl = urls[i];
      setFetchProgressText(
        isBangla
          ? `URL পড়া হচ্ছে (${formatNumberLocalized(i + 1, true)} / ${formatNumberLocalized(urls.length, true)})...`
          : `Fetching URL ${i + 1} of ${urls.length}...`
      );
      const res = await fetchBdProductUrl(targetUrl);
      if (res.ok) {
        const draft = buildBdDraftFromMetadata(
          res,
          existingProducts,
          collectedDrafts,
          config
        );
        collectedDrafts.push(draft);
      } else {
        notices.push({
          url: targetUrl,
          message:
            res.error ||
            'Could not read metadata from this URL. Use Quick Batch Paste instead.',
          botBlocked: res.blockedByBotProtection,
        });
      }
    }

    setDrafts(collectedDrafts);
    setFetchNotices(notices);
    setFetchProgressText(null);
    setIsFetchingUrls(false);
  };

  const handleParsePaste = () => {
    setPublishSummary(null);
    setPublishErrors([]);
    setFetchNotices([]);
    const parsed = parseBdListingsToDrafts(pasteInput, existingProducts, config);
    if (parsed.length === 0) {
      showToast(
        isBangla
          ? 'পার্স করার জন্য BD স্টোরের পণ্যের তথ্য বা JSON পেস্ট করুন'
          : 'Paste BD store product text or JSON batch to parse'
      );
      return;
    }
    setDrafts(parsed);
  };

  const handleRecalculateAllPricing = () => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.minPrice <= 0) return d;
        const pricing = calculateBdSourcePricing(d.minPrice, config);
        return {
          ...d,
          mainPrice: pricing.mainPrice,
          maxPrice: pricing.maxPrice,
          profitAmount: pricing.profitAmount,
          profitPercent: pricing.profitPercent,
        };
      })
    );
    showToast(
      isBangla
        ? 'সব খসড়া পণ্যের বিক্রয় মূল্য ও লাভ পুনরায় হিসাব করা হয়েছে'
        : 'Recalculated selling prices & profit across all drafts'
    );
  };

  const updateDraft = (
    draftId: string,
    updater: (draft: BdImportDraft) => BdImportDraft
  ) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.draftId !== draftId) return d;
        const next = updater(d);
        const pricing = computeAdminPricingSummary({
          basePrice: next.mainPrice,
          minPrice: next.minPrice > 0 ? next.minPrice : undefined,
          mainPrice: next.mainPrice,
          maxPrice: next.maxPrice,
          variants: next.variants,
        });
        const duplicate = findDuplicateProduct(
          {
            title: next.title,
            sku: next.sku,
            sourceKey: next.sourceKey,
            categoryId: next.categoryId,
          },
          existingProducts
        );
        return {
          ...next,
          mainPrice: pricing.mainPrice,
          maxPrice: pricing.maxPrice,
          profitAmount: pricing.profitAmount ?? 0,
          profitPercent: pricing.profitPercent ?? 0,
          duplicate,
        };
      })
    );
  };

  const handleDraftImageUpload = async (file: File, draftId: string) => {
    const check = validateImageFile(file, MAX_IMAGE_FILE_SIZE_BYTES);
    if (!check.valid) {
      showToast(check.error ?? 'Invalid image file');
      return;
    }
    setUploadingDraftId(draftId);
    try {
      const uploaded = await uploadProductImageFile(file);
      updateDraft(draftId, (d) => ({ ...d, imageUrl: uploaded.url }));
      showToast(isBangla ? 'ছবি ImgBB-তে আপলোড সম্পন্ন' : 'Image uploaded to ImgBB');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingDraftId(null);
    }
  };

  const batchSummary = useMemo(() => {
    const readyImport = drafts.filter(
      (d) => !d.blockedReason && d.categoryId && d.action === 'import'
    );
    const readyMerge = drafts.filter(
      (d) =>
        !d.blockedReason &&
        d.categoryId &&
        d.action === 'merge' &&
        Boolean(d.duplicate.matchedProductId)
    );
    const blockedCount = drafts.filter((d) => Boolean(d.blockedReason)).length;
    const duplicateCount = drafts.filter(
      (d) => !d.blockedReason && d.duplicate.isDuplicate
    ).length;
    const totalExpectedProfit = [...readyImport, ...readyMerge].reduce(
      (sum, d) => sum + d.profitAmount,
      0
    );
    return {
      readyImport,
      readyMerge,
      blockedCount,
      duplicateCount,
      totalActionable: readyImport.length + readyMerge.length,
      totalExpectedProfit,
    };
  }, [drafts]);

  const handlePublishBatch = async () => {
    if (batchSummary.totalActionable === 0 || isPublishing) return;
    setIsPublishing(true);
    setPublishSummary(null);
    setPublishErrors([]);

    let createdCount = 0;
    let mergedCount = 0;
    const errors: string[] = [];
    const succeededDraftIds = new Set<string>();
    const savedInThisBatch: Product[] = [];

    for (const draft of drafts) {
      if (draft.blockedReason || !draft.categoryId || draft.action === 'skip') {
        continue;
      }

      const cleanTitle = draft.title.trim().slice(0, 200);
      if (cleanTitle.length < 2) {
        errors.push('Every product title must be at least 2 characters.');
        continue;
      }

      const finalCustomerPrice = Math.round(
        Math.max(Number(draft.maxPrice) || 0, Number(draft.mainPrice) || 0)
      );
      if (!Number.isFinite(finalCustomerPrice) || finalCustomerPrice <= 0) {
        errors.push(`"${cleanTitle}" must have a selling price above ৳ 0.`);
        continue;
      }

      if (draft.action === 'import') {
        const liveDup = findDuplicateProduct(
          {
            title: cleanTitle,
            sku: draft.sku,
            sourceKey: draft.sourceKey,
            categoryId: draft.categoryId,
          },
          [...existingProducts, ...savedInThisBatch]
        );
        if (liveDup.isDuplicate) {
          errors.push(
            `Duplicate blocked: "${cleanTitle}" matches "${liveDup.matchedTitle}" (${liveDup.matchReason}).`
          );
          continue;
        }
      }

      const catMeta = ALLOWED_ACCESSORY_CATEGORIES[draft.categoryId];
      const specRecord: Record<string, string> = {};
      draft.specs.forEach((sp) => {
        if (sp.key.trim() && sp.value.trim()) {
          specRecord[sp.key.trim()] = sp.value.trim();
        }
      });

      const syncedVariants = draft.variants.map((v) => ({
        ...v,
        price:
          draft.variants.length <= 1
            ? finalCustomerPrice
            : Math.max(
                Math.round(v.price) || finalCustomerPrice,
                Math.round(draft.mainPrice) || finalCustomerPrice
              ),
      }));

      const payload: AdminProductPayload = {
        sku:
          draft.sku.trim().toUpperCase() ||
          generateProductSku(draft.brand, draft.categoryId, cleanTitle),
        sourceKey: draft.sourceKey?.trim() || undefined,
        title: cleanTitle,
        titleBn: draft.titleBn.trim() || undefined,
        description: draft.description.trim() || `${draft.brand} ${cleanTitle}`,
        brand: draft.brand.trim() || 'Miles TECH',
        categoryId: draft.categoryId,
        categoryName: catMeta.nameEn,
        basePrice: finalCustomerPrice,
        minPrice: draft.minPrice > 0 ? Math.round(draft.minPrice) : undefined,
        mainPrice: Math.round(draft.mainPrice) || finalCustomerPrice,
        maxPrice: finalCustomerPrice,
        profitAmount: Math.round(draft.profitAmount),
        profitPercent: Math.round(draft.profitPercent),
        originalPrice:
          draft.originalPrice && draft.originalPrice > finalCustomerPrice
            ? Math.round(draft.originalPrice)
            : undefined,
        discountPercent: calculateDiscountPercent(
          finalCustomerPrice,
          draft.originalPrice
        ),
        imageUrl: draft.imageUrl.trim() || catMeta.defaultImageUrl,
        images: [
          draft.imageUrl.trim() || catMeta.defaultImageUrl,
          ...draft.galleryUrls,
        ],
        galleryUrls: draft.galleryUrls,
        variants: syncedVariants,
        specifications: specRecord,
        specs: draft.specs.filter((sp) => sp.key.trim() && sp.value.trim()),
        searchKeywords: draft.searchKeywords,
        warranty: draft.warranty || '6 Months Official Warranty',
        estimatedDeliveryDays: draft.estimatedDeliveryDays || '2-3 Days',
        isImportedFromChina: false,
        inStock: true,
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
          mergedCount += 1;
          succeededDraftIds.add(draft.draftId);
        } else {
          errors.push(
            `${cleanTitle}: ${res.error ?? 'Failed to update existing product in Firestore.'}`
          );
        }
      } else {
        const res = await onCreateProduct(payload);
        if (res.ok) {
          createdCount += 1;
          succeededDraftIds.add(draft.draftId);
          savedInThisBatch.push({
            id: res.id ?? draft.draftId,
            sku: payload.sku,
            sourceKey: payload.sourceKey,
            title: payload.title,
            description: payload.description,
            brand: payload.brand,
            categoryId: payload.categoryId,
            categoryName: payload.categoryName,
            basePrice: payload.basePrice,
            discountPercent: payload.discountPercent,
            imageUrl: payload.imageUrl,
            images: payload.images,
            variants: payload.variants,
            isImportedFromChina: false,
            isPreOrder: false,
            estimatedDeliveryDays: payload.estimatedDeliveryDays,
            warranty: payload.warranty,
            specifications: payload.specifications,
            ratingAvg: 5,
            ratingCount: 0,
            salesCount: 0,
            inStock: true,
            isFeatured: false,
            isFlashSale: false,
            isBestSeller: false,
            isNewArrival: true,
            isActive: true,
            createdAtMillis: Date.now(),
          });
        } else {
          errors.push(
            `${cleanTitle}: ${res.error ?? 'Failed to publish product to Firestore.'}`
          );
        }
      }
    }

    setIsPublishing(false);
    setPublishErrors(errors);

    if (createdCount > 0 || mergedCount > 0) {
      const summaryText = isBangla
        ? `ফায়ারস্টোরে সেভ সম্পন্ন: ${formatNumberLocalized(createdCount, true)}টি নতুন প্রকাশিত, ${formatNumberLocalized(mergedCount, true)}টি আপডেট/মার্জ।`
        : `Saved live to Cloud Firestore: ${createdCount} published, ${mergedCount} merged/updated. Now live on Storefront & /admin.`;
      setPublishSummary(summaryText);
      showToast(summaryText);
      onSavedSuccess?.();
      setDrafts((prev) => prev.filter((d) => !succeededDraftIds.has(d.draftId)));
      if (errors.length === 0) {
        setUrlInput('');
        setPasteInput('');
      }
    } else if (errors.length > 0) {
      showToast(errors[0]);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={() => {
        if (!isPublishing && !isFetchingUrls) onClose();
      }}
      variant="sheet"
      extraWide
      title={
        isBangla
          ? 'BD স্টোর URL ও কুইক ব্যাচ ইমপোর্টার (৳)'
          : 'BD Store URL & Quick Batch Importer (৳)'
      }
      subtitle={
        isBangla
          ? 'সরাসরি বাংলাদেশি টাকা (৳) সোর্সিং • ৪টি এক্সেসরিজ ক্যাটাগরি • অটো লাভ হিসাব ও ডুপ্লিকেট প্রতিরোধ'
          : 'Direct BDT (৳) sourcing • Strict 4 accessory categories • Auto profit math & anti-duplicate guard'
      }
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-zinc-400">
            <span>
              {isBangla ? 'ইমপোর্ট:' : 'Import:'}{' '}
              <strong className="font-mono-tech text-[#09090B] dark:text-white">
                {formatNumberLocalized(batchSummary.readyImport.length, isBangla)}
              </strong>
            </span>
            <span>•</span>
            <span>
              {isBangla ? 'মার্জ:' : 'Merge:'}{' '}
              <strong className="font-mono-tech text-[#09090B] dark:text-white">
                {formatNumberLocalized(batchSummary.readyMerge.length, isBangla)}
              </strong>
            </span>
            {batchSummary.totalActionable > 0 && (
              <>
                <span>•</span>
                <span className="font-semibold text-[#DC2626] dark:text-[#E8262B]">
                  {isBangla ? 'সম্ভাব্য লাভ:' : 'Est. Profit:'}{' '}
                  <span className="font-mono-tech">
                    +{formatPrice(batchSummary.totalExpectedProfit, isBangla)}
                  </span>
                </span>
              </>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <MilesTechButton
              variant="outlined"
              onClick={onClose}
              disabled={isPublishing || isFetchingUrls}
            >
              {isBangla ? 'বন্ধ করুন' : 'Close'}
            </MilesTechButton>
            {drafts.length === 0 &&
            ((mode === 'url' && urlInput.trim().length > 0) ||
              (mode === 'paste' && pasteInput.trim().length > 0)) ? (
              <MilesTechButton
                isLoading={isFetchingUrls}
                onClick={mode === 'url' ? handleFetchUrls : handleParsePaste}
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {mode === 'url'
                    ? isBangla
                      ? 'URL থেকে তথ্য আনুন'
                      : 'Fetch URL Metadata'
                    : isBangla
                      ? 'ব্যাচ বিশ্লেষণ করুন'
                      : 'Parse BDT Batch'}
                </span>
              </MilesTechButton>
            ) : (
              <MilesTechButton
                isLoading={isPublishing}
                disabled={
                  batchSummary.totalActionable === 0 ||
                  isPublishing ||
                  isFetchingUrls
                }
                onClick={handlePublishBatch}
              >
                <ArrowDownToLine className="h-4 w-4" />
                <span>
                  {isBangla
                    ? `${formatNumberLocalized(batchSummary.totalActionable, true)}টি পণ্য ফায়ারস্টোরে সেভ করুন`
                    : `Save ${batchSummary.totalActionable} Item(s) to Firestore`}
                </span>
              </MilesTechButton>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const draftId = pendingUploadDraftRef.current;
            pendingUploadDraftRef.current = null;
            if (file && draftId) {
              void handleDraftImageUpload(file, draftId);
            }
            e.target.value = '';
          }}
        />

        {publishSummary && (
          <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#09090B] dark:border-white/15 dark:bg-[#141419] dark:text-white">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#E8262B]" />
            <span>{publishSummary}</span>
          </div>
        )}

        {publishErrors.length > 0 && (
          <div className="space-y-1 rounded-xl border border-[#DC2626]/50 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] dark:border-[#E8262B]/55 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
            <div className="flex items-center justify-between gap-2 font-bold text-[#09090B] dark:text-white">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
                <span>
                  {isBangla
                    ? 'ফায়ারস্টোর প্রকাশে সমস্যা হয়েছে'
                    : 'Firestore Publish Error'}
                </span>
              </span>
              <button
                type="button"
                aria-label="Dismiss errors"
                onClick={() => setPublishErrors([])}
                className="cursor-pointer text-[#64748B] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="list-disc space-y-0.5 pl-5">
              {publishErrors.map((errMsg, i) => (
                <li key={i}>{errMsg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 1. Direct BDT Sourcing -> Selling Markup Formula */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
              <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                {isBangla
                  ? 'BDT (৳) সোর্সিং → বিক্রয় মূল্য ও লাভের নিয়ম'
                  : 'BDT (৳) Sourcing → Selling Price & Profit Rule'}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
                {isBangla
                  ? 'ক্রেতা শুধুমাত্র সর্বোচ্চ মূল্য দেখবেন'
                  : 'Customers see Max Price only'}
              </span>
              {drafts.length > 0 && (
                <button
                  type="button"
                  onClick={handleRecalculateAllPricing}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#DC2626]/40 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] dark:bg-[#141419] dark:text-[#E8262B]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{isBangla ? 'পুনরায় হিসাব' : 'Recalculate'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'মার্জিন ধরন' : 'Markup Mode'}
              </label>
              <select
                value={config.markupMode}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    markupMode: e.target.value as 'percent' | 'fixed',
                  }))
                }
                className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              >
                <option value="percent">
                  {isBangla ? 'শতাংশ (%)' : 'Percentage (%)'}
                </option>
                <option value="fixed">
                  {isBangla ? 'নির্দিষ্ট (+৳)' : 'Fixed Add (+৳)'}
                </option>
              </select>
            </div>

            {config.markupMode === 'percent' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla ? 'টার্গেট মার্জিন (%)' : 'Target Markup (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={config.markupPercent}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      markupPercent: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla ? 'নির্দিষ্ট লাভ (+৳)' : 'Flat Profit (+৳)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={config.fixedMarkupBdt}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      fixedMarkupBdt: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'প্যাকেজিং বাফার (৳)' : 'Handling Buffer (৳)'}
              </label>
              <input
                type="number"
                min={0}
                value={config.packagingBufferBdt}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    packagingBufferBdt: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'রাউন্ডিং (৳)' : 'Round To (৳)'}
              </label>
              <input
                type="number"
                min={1}
                value={config.roundToNearest}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    roundToNearest: Math.max(1, Number(e.target.value) || 10),
                  }))
                }
                className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>
          </div>
        </section>

        {/* 2. Mode Switcher (Product URL Fetch vs Quick Batch Paste / JSON) */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
          <LayoutGroup id="mt-bd-import-mode">
            <div className="mb-3 inline-flex rounded-full border border-[#E2E8F0] bg-white p-1 dark:border-white/10 dark:bg-[#08080A]">
              {(
                [
                  {
                    id: 'url' as const,
                    label: isBangla ? 'BD প্রোডাক্ট URL' : 'Product URL Fetch',
                    icon: Link2,
                  },
                  {
                    id: 'paste' as const,
                    label: isBangla
                      ? 'কুইক ব্যাচ পেস্ট / JSON'
                      : 'Quick Batch Paste / JSON',
                    icon: ClipboardList,
                  },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={`relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                      active
                        ? 'text-white'
                        : 'text-[#475569] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mt-bd-import-mode-pill"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.01 }
                            : MT_SPRING_SWITCH
                        }
                        className="pointer-events-none absolute inset-0 rounded-full bg-[#DC2626] dark:bg-[#E8262B]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          {mode === 'url' ? (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={
                  isBangla
                    ? 'এক বা একাধিক BD স্টোরের প্রোডাক্ট URL পেস্ট করুন (প্রতি লাইনে একটি):\nhttps://example-bd-store.com/product/oraimo-spacebuds-anc-earbuds'
                    : 'Paste 1 or more Bangladeshi store product URLs (one per line):\nhttps://example-bd-store.com/product/oraimo-spacebuds-anc-earbuds'
                }
                className="font-mono-tech w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs leading-relaxed text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#64748B] dark:text-zinc-400">
                  {fetchProgressText ||
                    (isBangla
                      ? 'OpenGraph ও JSON-LD মেটাডাটা থেকে নাম, ৳ দাম, ছবি এবং স্পেক অটো-ফিল হয়।'
                      : 'Reads OpenGraph & JSON-LD product metadata to auto-fill title, BDT price, image & specs.')}
                </span>
                <motion.div
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={MT_SPRING_SNAPPY}
                >
                  <MilesTechButton
                    size="sm"
                    pill
                    isLoading={isFetchingUrls}
                    disabled={!urlInput.trim() || isFetchingUrls}
                    onClick={handleFetchUrls}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>
                      {isBangla ? 'URL থেকে তথ্য আনুন' : 'Fetch URL Metadata'}
                    </span>
                  </MilesTechButton>
                </motion.div>
              </div>

              {fetchNotices.length > 0 && (
                <div className="space-y-2 rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] p-3 text-xs text-[#991B1B] dark:border-[#E8262B]/45 dark:bg-[#DC2626]/12 dark:text-[#FCA5A5]">
                  {fetchNotices.map((n, i) => (
                    <div key={i} className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono-tech font-bold text-[#09090B] dark:text-white">
                          {n.url}
                        </p>
                        <p className="mt-0.5">{n.message}</p>
                      </div>
                      {n.botBlocked && (
                        <button
                          type="button"
                          onClick={() => setMode('paste')}
                          className="shrink-0 cursor-pointer rounded-lg border border-[#DC2626] bg-white px-2.5 py-1 text-xs font-bold text-[#DC2626] dark:bg-[#141419] dark:text-[#E8262B]"
                        >
                          {isBangla
                            ? 'কুইক পেস্টে যান'
                            : 'Switch to Quick Paste'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={5}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder={
                  isBangla
                    ? 'যেকোনো BD স্টোর থেকে কপি করা পণ্যের বিবরণ বা JSON অ্যারে পেস্ট করুন (একাধিক পণ্যের মাঝে --- দিন):\nTitle: Anker Soundcore R50i NC Wireless Earbuds\nPrice: ৳ 2,450\n42dB Hybrid ANC, 10mm Driver, Bluetooth 5.4, 45H Playback, IP54\nColors: Obsidian Black, White'
                    : 'Paste copied BD store product text or a JSON array (separate multiple items with ---):\nTitle: Anker Soundcore R50i NC Wireless Earbuds\nPrice: ৳ 2,450\n42dB Hybrid ANC, 10mm Driver, Bluetooth 5.4, 45H Playback, IP54\nColors: Obsidian Black, White'
                }
                className="w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs leading-relaxed text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#64748B] dark:text-zinc-400">
                  {isBangla
                    ? 'শুধুমাত্র Wireless Earbuds, Smart Glasses, Smartwatches এবং Power Banks অনুমোদিত।'
                    : 'Only Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks are allowed.'}
                </p>
                <div className="flex items-center gap-2">
                  {drafts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDrafts([])}
                      className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{isBangla ? 'রিসেট' : 'Clear'}</span>
                    </button>
                  )}
                  <motion.div
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                    transition={MT_SPRING_SNAPPY}
                  >
                    <MilesTechButton
                      size="sm"
                      pill
                      disabled={!pasteInput.trim()}
                      onClick={handleParsePaste}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {isBangla
                          ? 'BDT লিস্টিং পার্স করুন'
                          : 'Parse BDT Listings'}
                      </span>
                    </MilesTechButton>
                  </motion.div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 3. Editable Extracted Review Cards */}
        <AnimatePresence initial={false}>
          {drafts.length > 0 && (
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: MT_EASE_OUT }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                  {isBangla
                    ? `প্রিভিউ ও সম্পাদনা (${formatNumberLocalized(drafts.length, true)}টি আইটেম)`
                    : `Review & Edit BD Listings (${drafts.length})`}
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {batchSummary.blockedCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/40 bg-[#FEF2F2] px-2.5 py-0.5 font-semibold text-[#991B1B] dark:border-[#E8262B]/45 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
                      <Ban className="h-3 w-3" />
                      <span>
                        {formatNumberLocalized(batchSummary.blockedCount, isBangla)}{' '}
                        {isBangla ? 'ব্লক' : 'blocked'}
                      </span>
                    </span>
                  )}
                  {batchSummary.duplicateCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/40 bg-[#FEF2F2] px-2.5 py-0.5 font-semibold text-[#991B1B] dark:border-[#E8262B]/45 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
                      <CopyX className="h-3 w-3" />
                      <span>
                        {formatNumberLocalized(
                          batchSummary.duplicateCount,
                          isBangla
                        )}{' '}
                        {isBangla ? 'ডুপ্লিকেট' : 'duplicate'}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              {drafts.map((draft) => {
                const isBlocked = Boolean(draft.blockedReason);
                const isDuplicate = draft.duplicate.isDuplicate;
                const canMerge =
                  isDuplicate && Boolean(draft.duplicate.matchedProductId);

                return (
                  <motion.div
                    key={draft.draftId}
                    layout={!prefersReducedMotion ? 'position' : undefined}
                    transition={MT_SPRING_SMOOTH}
                    className={`space-y-3 rounded-2xl border p-4 ${
                      isBlocked || draft.action === 'skip'
                        ? 'border-[#E2E8F0] bg-[#F8FAFC]/80 opacity-85 dark:border-white/10 dark:bg-[#0E0E12]/70'
                        : 'border-[#E2E8F0] bg-white dark:border-white/12 dark:bg-[#08080A]'
                    }`}
                  >
                    {isBlocked ? (
                      <div className="flex items-start justify-between gap-2 rounded-xl border border-[#DC2626]/45 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B] dark:border-[#E8262B]/50 dark:bg-[#DC2626]/15 dark:text-[#FCA5A5]">
                        <div className="flex items-start gap-2">
                          <Ban className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                          <div>
                            <p className="font-bold text-[#09090B] dark:text-white">
                              {draft.title}
                            </p>
                            <p className="mt-0.5">{draft.blockedReason}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={() =>
                            setDrafts((prev) =>
                              prev.filter((x) => x.draftId !== draft.draftId)
                            )
                          }
                          className="shrink-0 cursor-pointer rounded p-1 text-[#64748B] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        {isDuplicate && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DC2626]/45 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B] dark:border-[#E8262B]/50 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                              <span>
                                {isBangla ? 'ডুপ্লিকেট সনাক্ত:' : 'Duplicate detected:'}{' '}
                                <strong className="text-[#09090B] dark:text-white">
                                  {draft.duplicate.matchedTitle}
                                </strong>{' '}
                                ({draft.duplicate.matchReason})
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft(draft.draftId, (d) => ({
                                    ...d,
                                    action: 'skip',
                                  }))
                                }
                                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold ${
                                  draft.action === 'skip'
                                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                                    : 'border-[#E2E8F0] bg-white text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200'
                                }`}
                              >
                                {isBangla ? 'বাদ দিন (নিরাপদ)' : 'Skip (Safe)'}
                              </button>
                              {canMerge && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      action: 'merge',
                                    }))
                                  }
                                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                                    draft.action === 'merge'
                                      ? 'border-[#DC2626] bg-[#DC2626] text-white'
                                      : 'border-[#E2E8F0] bg-white text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-200'
                                  }`}
                                >
                                  <GitMerge className="h-3 w-3" />
                                  <span>
                                    {isBangla ? 'বিদ্যমান আপডেট' : 'Merge Existing'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[84px_1fr]">
                          <div className="flex flex-col items-center gap-1.5">
                            <div className="product-image-well flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl p-2">
                              <TransparentProductImage
                                src={draft.imageUrl}
                                alt={draft.title}
                                className="h-full w-full rounded-lg object-contain"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={uploadingDraftId === draft.draftId}
                              onClick={() => {
                                pendingUploadDraftRef.current = draft.draftId;
                                fileInputRef.current?.click();
                              }}
                              className="inline-flex w-20 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1 text-xs font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200"
                            >
                              {uploadingDraftId === draft.draftId ? (
                                <Loader2 className="h-3 w-3 animate-spin text-[#DC2626]" />
                              ) : (
                                <Upload className="h-3 w-3" />
                              )}
                              <span>{isBangla ? 'ছবি' : 'Photo'}</span>
                            </button>
                          </div>

                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                              <input
                                type="text"
                                value={draft.title}
                                onChange={(e) =>
                                  updateDraft(draft.draftId, (d) => ({
                                    ...d,
                                    title: e.target.value,
                                  }))
                                }
                                placeholder={isBangla ? 'পণ্যের নাম' : 'Product Title'}
                                className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] sm:col-span-6 dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:focus:border-[#E8262B]"
                              />
                              <select
                                value={draft.categoryId ?? 'audio'}
                                onChange={(e) => {
                                  const nextCat =
                                    e.target.value as AllowedAccessoryCategoryId;
                                  const meta =
                                    ALLOWED_ACCESSORY_CATEGORIES[nextCat];
                                  updateDraft(draft.draftId, (d) => ({
                                    ...d,
                                    categoryId: nextCat,
                                    categoryName: meta.nameEn,
                                  }));
                                }}
                                className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#09090B] outline-none focus:border-[#DC2626] sm:col-span-3 dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:focus:border-[#E8262B]"
                              >
                                {categories.slice(0, 4).map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {isBangla ? c.nameBn : c.nameEn}
                                  </option>
                                ))}
                              </select>
                              <div className="flex gap-1.5 sm:col-span-3">
                                <input
                                  type="text"
                                  value={draft.brand}
                                  onChange={(e) =>
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      brand: e.target.value,
                                    }))
                                  }
                                  placeholder={isBangla ? 'ব্র্যান্ড' : 'Brand'}
                                  className="h-9 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:focus:border-[#E8262B]"
                                />
                                <button
                                  type="button"
                                  aria-label="Remove item"
                                  onClick={() =>
                                    setDrafts((prev) =>
                                      prev.filter((x) => x.draftId !== draft.draftId)
                                    )
                                  }
                                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Admin BDT Pricing & Exact Profit Row */}
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 dark:border-white/10 dark:bg-[#0E0E12]">
                                <label className="block text-xs text-[#64748B] dark:text-zinc-400">
                                  {isBangla
                                    ? 'BD সোর্স খরচ (৳)'
                                    : 'Min / BD Source (৳)'}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.minPrice}
                                  onChange={(e) => {
                                    const nextCost = Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    );
                                    const recalc = calculateBdSourcePricing(
                                      nextCost,
                                      config
                                    );
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      minPrice: nextCost,
                                      mainPrice:
                                        recalc.mainPrice > 0
                                          ? recalc.mainPrice
                                          : d.mainPrice,
                                      maxPrice:
                                        recalc.maxPrice > 0
                                          ? recalc.maxPrice
                                          : d.maxPrice,
                                    }));
                                  }}
                                  className="font-mono-tech mt-0.5 w-full bg-transparent text-xs font-bold text-[#09090B] outline-none dark:text-white"
                                />
                              </div>

                              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 dark:border-white/10 dark:bg-[#0E0E12]">
                                <label className="block text-xs text-[#64748B] dark:text-zinc-400">
                                  {isBangla ? 'মূল বিক্রয় (৳)' : 'Main Price (৳)'}
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={draft.mainPrice}
                                  onChange={(e) =>
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      mainPrice: Math.max(
                                        1,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="font-mono-tech mt-0.5 w-full bg-transparent text-xs font-bold text-[#09090B] outline-none dark:text-white"
                                />
                              </div>

                              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 dark:border-white/10 dark:bg-[#0E0E12]">
                                <label className="block text-xs text-[#64748B] dark:text-zinc-400">
                                  {isBangla ? 'সর্বোচ্চ (ক্রেতা ৳)' : 'Max (Customer ৳)'}
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={draft.maxPrice}
                                  onChange={(e) =>
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      maxPrice: Math.max(
                                        1,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="font-mono-tech mt-0.5 w-full bg-transparent text-xs font-bold text-[#09090B] outline-none dark:text-white"
                                />
                              </div>

                              <div className="flex flex-col justify-center rounded-lg border border-[#DC2626]/35 bg-[#FEF2F2] px-2.5 py-1.5 dark:border-[#E8262B]/45 dark:bg-[#DC2626]/14">
                                <span className="text-xs text-[#991B1B] dark:text-zinc-300">
                                  {isBangla ? 'লাভ (অ্যাডমিন)' : 'Exact Profit'}
                                </span>
                                <span className="font-mono-tech mt-0.5 text-xs font-extrabold text-[#DC2626] dark:text-white">
                                  {draft.profitAmount >= 0 ? '+' : ''}
                                  {formatPrice(draft.profitAmount, isBangla)} (
                                  {formatNumberLocalized(
                                    draft.profitPercent,
                                    isBangla
                                  )}
                                  %)
                                </span>
                              </div>
                            </div>

                            {/* Editable Specs & Variants Chips */}
                            <div className="space-y-2 border-t border-[#E2E8F0] pt-2.5 dark:border-white/10">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {draft.specs.map((sp, spIdx) => (
                                  <span
                                    key={`${sp.key}-${spIdx}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200"
                                  >
                                    <span className="text-[#64748B] dark:text-zinc-400">
                                      {sp.key}:
                                    </span>
                                    <span className="font-semibold">
                                      {sp.value}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Remove ${sp.key}`}
                                      onClick={() =>
                                        updateDraft(draft.draftId, (d) => ({
                                          ...d,
                                          specs: d.specs.filter(
                                            (_, idx) => idx !== spIdx
                                          ),
                                        }))
                                      }
                                      className="cursor-pointer opacity-60 hover:text-[#DC2626] hover:opacity-100"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                ))}
                                {draft.variants.map((v) => (
                                  <span
                                    key={v.variantId}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/30 bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-medium text-[#991B1B] dark:border-[#E8262B]/40 dark:bg-[#DC2626]/12 dark:text-zinc-200"
                                  >
                                    {v.colorHex && (
                                      <span
                                        className="h-2.5 w-2.5 rounded-full border border-black/20"
                                        style={{ backgroundColor: v.colorHex }}
                                      />
                                    )}
                                    <span>{v.name}</span>
                                  </span>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="text"
                                  value={newSpecKey[draft.draftId] ?? ''}
                                  onChange={(e) =>
                                    setNewSpecKey((p) => ({
                                      ...p,
                                      [draft.draftId]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    isBangla
                                      ? 'স্পেক নাম (যেমন ANC / mAh)'
                                      : 'Add spec key (e.g. ANC / mAh)'
                                  }
                                  className="h-8 w-36 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white"
                                />
                                <input
                                  type="text"
                                  value={newSpecVal[draft.draftId] ?? ''}
                                  onChange={(e) =>
                                    setNewSpecVal((p) => ({
                                      ...p,
                                      [draft.draftId]: e.target.value,
                                    }))
                                  }
                                  placeholder={isBangla ? 'মান লিখুন' : 'Spec value'}
                                  className="h-8 min-w-[130px] flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const k = (newSpecKey[draft.draftId] ?? '').trim();
                                    const v = (newSpecVal[draft.draftId] ?? '').trim();
                                    if (!k || !v) return;
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      specs: [
                                        ...d.specs,
                                        { key: k, value: v, isHighlight: true },
                                      ],
                                    }));
                                    setNewSpecKey((p) => ({
                                      ...p,
                                      [draft.draftId]: '',
                                    }));
                                    setNewSpecVal((p) => ({
                                      ...p,
                                      [draft.draftId]: '',
                                    }));
                                  }}
                                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-white"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>{isBangla ? 'স্পেক' : 'Spec'}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </motion.div>
                );
              })}
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </GlassModal>
  );
};
