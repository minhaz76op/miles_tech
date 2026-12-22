import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  Ban,
  BatteryCharging,
  Calculator,
  CheckCircle2,
  CopyX,
  GitMerge,
  Glasses,
  Headphones,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  UploadCloud,
  Watch,
  X,
} from 'lucide-react';
import type { Category, Product } from '../../types/models';
import {
  useStore,
  type AdminProductPayload,
} from '../../context/StoreContext';
import {
  ALLOWED_ACCESSORY_CATEGORIES,
  calculateTaobaoBdtPricing,
  computeAdminPricingSummary,
  DEFAULT_TAOBAO_PRICING_CONFIG,
  findDuplicateProduct,
  parseTaobaoListingsToDrafts,
  type AllowedAccessoryCategoryId,
  type TaobaoImportDraft,
  type TaobaoPricingConfig,
} from '../../utils/taobaoImporterUtils';
import {
  buildTaobaoCatalogPresetDrafts,
  TAOBAO_PRESET_COUNTS,
  type TaobaoCatalogPresetScope,
} from '../../utils/taobaoCatalogPresets';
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
  resolveImageUploadConfig,
  uploadProductImageFile,
  uploadRemoteImageUrl,
  validateImageFile,
} from '../../services/imageUploadService';
import {
  MT_EASE_OUT,
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
} from '../motion/MotionPrimitives';
import { TransparentProductImage } from '../product/TransparentProductImage';
import { GlassModal } from '../ui/GlassDialog';
import { MilesTechButton } from '../ui/MilesTechButton';

interface TaobaoSmartImporterModalProps {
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

export const TaobaoSmartImporterModal: React.FC<
  TaobaoSmartImporterModalProps
> = ({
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
  const uploadConfig = useMemo(() => resolveImageUploadConfig(), []);
  const canRehostImgbb = uploadConfig.provider === 'imgbb';

  const [rawInput, setRawInput] = useState('');
  const [config, setConfig] = useState<TaobaoPricingConfig>(
    DEFAULT_TAOBAO_PRICING_CONFIG
  );
  const [activePresetScope, setActivePresetScope] =
    useState<TaobaoCatalogPresetScope | null>(null);
  const [previewCategoryFilter, setPreviewCategoryFilter] =
    useState<TaobaoCatalogPresetScope>('all');
  const [loadedBanner, setLoadedBanner] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<TaobaoImportDraft[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishSummary, setPublishSummary] = useState<string | null>(null);
  const [publishErrors, setPublishErrors] = useState<string[]>([]);
  const [uploadingDraftId, setUploadingDraftId] = useState<string | null>(null);
  const [rehostingDraftId, setRehostingDraftId] = useState<string | null>(null);
  const [newSpecDraftKey, setNewSpecDraftKey] = useState<Record<string, string>>({});
  const [newSpecDraftVal, setNewSpecDraftVal] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadDraftRef = useRef<string | null>(null);

  const handleLoadCatalogPreset = (scope: TaobaoCatalogPresetScope) => {
    setPublishSummary(null);
    setPublishErrors([]);
    setActivePresetScope(scope);
    setPreviewCategoryFilter('all');
    const generated = buildTaobaoCatalogPresetDrafts(
      scope,
      existingProducts,
      config
    );
    setDrafts(generated);
    const dupCount = generated.filter((d) => d.duplicate.isDuplicate).length;
    const newCount = generated.length - dupCount;
    const msg = isBangla
      ? `${formatNumberLocalized(generated.length, true)}টি মডেল লোড হয়েছে • ${formatNumberLocalized(newCount, true)}টি নতুন, ${formatNumberLocalized(dupCount, true)}টি ডুপ্লিকেট (বাদ দেওয়া হয়েছে)`
      : `Loaded ${generated.length} Taobao gadget model(s) • ${newCount} new ready, ${dupCount} existing in Firestore (skipped)`;
    setLoadedBanner(msg);
    showToast(msg);
  };

  const handleRecalculateFormula = () => {
    if (drafts.length === 0) return;
    setDrafts((prev) =>
      prev.map((d) => {
        const cnyMin = d.cnyMin && d.cnyMin > 0 ? d.cnyMin : 100;
        const cnyMax = d.cnyMax && d.cnyMax >= cnyMin ? d.cnyMax : cnyMin;
        const nextPricing = calculateTaobaoBdtPricing(cnyMin, cnyMax, config);
        return {
          ...d,
          minPrice: nextPricing.minPrice,
          mainPrice: nextPricing.mainPrice,
          maxPrice: nextPricing.maxPrice,
          profitAmount: nextPricing.profitAmount,
          profitPercent: nextPricing.profitPercent,
          variants: d.variants.map((v) => ({
            ...v,
            price: nextPricing.maxPrice,
          })),
        };
      })
    );
    showToast(
      isBangla
        ? 'CNY → টাকা (BDT) মূল্য ও লাভ পুনরায় হিসাব করা হয়েছে'
        : 'Recalculated BDT pricing & profit margins across all items'
    );
  };

  const handleAnalyze = () => {
    setPublishSummary(null);
    setPublishErrors([]);
    setActivePresetScope(null);
    setPreviewCategoryFilter('all');
    setLoadedBanner(null);
    const parsed = parseTaobaoListingsToDrafts(
      rawInput,
      existingProducts,
      config
    );
    setDrafts(parsed);
    if (parsed.length === 0) {
      showToast(
        isBangla
          ? 'বিশ্লেষণের জন্য তাওবাও/১৬৮৮ লিস্টিং টেক্সট পেস্ট করুন'
          : 'Paste Taobao / 1688 listing text to analyze'
      );
    }
  };

  const updateDraft = (
    draftId: string,
    updater: (draft: TaobaoImportDraft) => TaobaoImportDraft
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
      showToast(
        isBangla
          ? 'ছবি ImgBB-তে আপলোড সম্পন্ন'
          : 'Image uploaded to ImgBB'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingDraftId(null);
    }
  };

  const handleRehostDraftImage = async (draft: TaobaoImportDraft) => {
    if (!canRehostImgbb || !draft.imageUrl) return;
    setRehostingDraftId(draft.draftId);
    try {
      const uploaded = await uploadRemoteImageUrl(draft.imageUrl, {
        name: draft.sku.toLowerCase(),
        config: uploadConfig,
      });
      updateDraft(draft.draftId, (d) => ({ ...d, imageUrl: uploaded.url }));
      showToast(
        isBangla
          ? `${draft.title}-এর ছবি ImgBB-তে হোস্ট হয়েছে`
          : `Re-hosted ${draft.title} image to ImgBB`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Could not re-host remote URL to ImgBB.'
      );
    } finally {
      setRehostingDraftId(null);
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

  const filteredPreviewDrafts = useMemo(() => {
    if (previewCategoryFilter === 'all') return drafts;
    return drafts.filter((d) => d.categoryId === previewCategoryFilter);
  }, [drafts, previewCategoryFilter]);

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
        errors.push(
          isBangla
            ? 'একটি পণ্যের নাম কমপক্ষে ২ অক্ষরের হতে হবে।'
            : 'Every product title must be at least 2 characters.'
        );
        continue;
      }

      const finalCustomerPrice = Math.round(
        Math.max(Number(draft.maxPrice) || 0, Number(draft.mainPrice) || 0)
      );
      if (!Number.isFinite(finalCustomerPrice) || finalCustomerPrice <= 0) {
        errors.push(
          isBangla
            ? `"${cleanTitle}"-এর বিক্রয় মূল্য ৳ ০-এর বেশি হতে হবে।`
            : `"${cleanTitle}" must have a selling price above ৳ 0.`
        );
        continue;
      }

      // Live in-batch duplicate protection (prevents two edited drafts colliding before onSnapshot updates)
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
            isBangla
              ? `ডুপ্লিকেট ব্লকড: "${cleanTitle}" (${liveDup.matchedTitle})`
              : `Duplicate blocked: "${cleanTitle}" matches "${liveDup.matchedTitle}" (${liveDup.matchReason})`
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
            : Math.max(Math.round(v.price) || finalCustomerPrice, Math.round(draft.mainPrice) || finalCustomerPrice),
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
        ? `ফায়ারস্টোরে সেভ সম্পন্ন: ${formatNumberLocalized(createdCount, true)}টি নতুন প্রকাশিত, ${formatNumberLocalized(mergedCount, true)}টি আপডেট/মার্জ। এখন স্টোরফ্রন্ট ও অ্যাডমিনে লাইভ দেখা যাচ্ছে।`
        : `Saved live to Cloud Firestore: ${createdCount} published, ${mergedCount} merged/updated. Now live on Storefront & /admin.`;
      setPublishSummary(summaryText);
      showToast(summaryText);
      onSavedSuccess?.();

      // Remove only succeeded drafts so any failed/blocked items remain editable for retry
      setDrafts((prev) => prev.filter((d) => !succeededDraftIds.has(d.draftId)));
      if (errors.length === 0) {
        setRawInput('');
      }
    } else if (errors.length > 0) {
      showToast(errors[0]);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={() => {
        if (!isPublishing) onClose();
      }}
      variant="sheet"
      extraWide
      title={
        isBangla
          ? 'তাওবাও → টাকা (BDT) স্মার্ট ইমপোর্টার'
          : 'Taobao-to-BDT Smart Importer'
      }
      subtitle={
        isBangla
          ? 'জিরো-কস্ট পার্সার • শুধুমাত্র ৪টি এক্সেসরিজ ক্যাটাগরি • অটো ডুপ্লিকেট প্রতিরোধ ও লাভ হিসাব'
          : 'Zero-cost parser • Strict 4 accessory categories • Anti-duplicate protection & exact profit math'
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
                  {isBangla ? 'মোট সম্ভাব্য লাভ:' : 'Est. Batch Profit:'}{' '}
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
              disabled={isPublishing}
            >
              {isBangla ? 'বন্ধ করুন' : 'Close'}
            </MilesTechButton>
            {drafts.length === 0 && rawInput.trim().length > 0 ? (
              <MilesTechButton onClick={handleAnalyze}>
                <Sparkles className="h-4 w-4" />
                <span>
                  {isBangla
                    ? 'প্রথমে বিশ্লেষণ করুন'
                    : 'Analyze Pasted Listing First'}
                </span>
              </MilesTechButton>
            ) : (
              <MilesTechButton
                isLoading={isPublishing}
                disabled={batchSummary.totalActionable === 0 || isPublishing}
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

        {/* 1. Zero-Cost CNY -> BDT Landed Pricing Settings */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
              <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                {isBangla
                  ? 'CNY → টাকা (BDT) ল্যান্ডেড কস্ট ও লাভের সূত্র'
                  : 'CNY → BDT Landed Cost & Profit Formula'}
              </h3>
            </div>
            <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
              {isBangla
                ? 'ক্রেতা শুধুমাত্র সর্বোচ্চ বিক্রয় মূল্য দেখবেন'
                : 'Customers see Max Price only'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:items-end">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'CNY রেট (৳)' : 'CNY Rate (৳)'}
              </label>
              <input
                type="number"
                step="0.1"
                min={1}
                value={config.exchangeRate}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    exchangeRate: Number(e.target.value) || 17.5,
                  }))
                }
                className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'শিপিং / পিস (৳)' : 'Shipping / Unit (৳)'}
              </label>
              <input
                type="number"
                min={0}
                value={config.shippingBdt}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    shippingBdt: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'কাস্টমস / বাফার (৳)' : 'Buffer / Pack (৳)'}
              </label>
              <input
                type="number"
                min={0}
                value={config.bufferBdt}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    bufferBdt: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'টার্গেট মার্জিন (%)' : 'Target Margin (%)'}
              </label>
              <input
                type="number"
                min={0}
                value={config.targetMarginPercent}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    targetMarginPercent: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="font-mono-tech h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <button
                type="button"
                disabled={drafts.length === 0}
                onClick={handleRecalculateFormula}
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/10 dark:bg-[#141419] dark:text-white dark:hover:border-[#E8262B]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isBangla ? 'হিসাব আপডেট' : 'Recalculate'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 1.5 One-Click Multi-Brand & All-Category Taobao Catalog Loader (38 Models) */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
              <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                {isBangla
                  ? '১-ক্লিক মাল্টি-ব্র্যান্ড তাওবাও ক্যাটালগ লোডার (৪ ক্যাটাগরি)'
                  : '1-Click Multi-Brand Taobao Catalog Loader (All 4 Categories)'}
              </h3>
            </div>
            <span className="text-xs text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'ক্লিক করার আগে স্টোরফ্রন্টে কোনো পণ্য যোগ হয় না'
                : 'Zero auto-seed • Loads to preview only'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadCatalogPreset('all')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activePresetScope === 'all'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-white dark:hover:border-[#E8262B]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                {isBangla
                  ? `সব ৪ ক্যাটাগরি (${formatNumberLocalized(TAOBAO_PRESET_COUNTS.all, true)}টি গ্যাজেট)`
                  : `Load All 4 Categories (${TAOBAO_PRESET_COUNTS.all} Gadgets)`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLoadCatalogPreset('audio')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activePresetScope === 'audio'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300'
              }`}
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>
                {isBangla
                  ? `ইয়ারবাড (${formatNumberLocalized(TAOBAO_PRESET_COUNTS.audio, true)})`
                  : `Load Earbuds (${TAOBAO_PRESET_COUNTS.audio})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLoadCatalogPreset('wearables')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activePresetScope === 'wearables'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300'
              }`}
            >
              <Watch className="h-3.5 w-3.5" />
              <span>
                {isBangla
                  ? `স্মার্টওয়াচ (${formatNumberLocalized(TAOBAO_PRESET_COUNTS.wearables, true)})`
                  : `Load Smartwatches (${TAOBAO_PRESET_COUNTS.wearables})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLoadCatalogPreset('powerbanks')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activePresetScope === 'powerbanks'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300'
              }`}
            >
              <BatteryCharging className="h-3.5 w-3.5" />
              <span>
                {isBangla
                  ? `পাওয়ার ব্যাংক (${formatNumberLocalized(TAOBAO_PRESET_COUNTS.powerbanks, true)})`
                  : `Load Power Banks (${TAOBAO_PRESET_COUNTS.powerbanks})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLoadCatalogPreset('smartglasses')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activePresetScope === 'smartglasses'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300'
              }`}
            >
              <Glasses className="h-3.5 w-3.5" />
              <span>
                {isBangla
                  ? `স্মার্ট গ্লাস (${formatNumberLocalized(TAOBAO_PRESET_COUNTS.smartglasses, true)})`
                  : `Load Smart Glasses (${TAOBAO_PRESET_COUNTS.smartglasses})`}
              </span>
            </button>
          </div>

          {loadedBanner && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#E8262B]" />
              <span>{loadedBanner}</span>
            </div>
          )}
        </section>

        {/* 2. Paste Taobao / 1688 Listing Text (Single or Multi-Item Batch) */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#09090B] dark:text-white">
              {isBangla
                ? 'তাওবাও / ১৬৮৮ পণ্যের লিংক ও বিবরণ পেস্ট করুন'
                : 'Paste Taobao / 1688 Listing Text, Specs & URLs'}
            </label>
            <span className="text-xs text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'একাধিক পণ্যের মাঝে --- দিন'
                : 'Separate multiple items with ---'}
            </span>
          </div>

          <textarea
            rows={5}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={
              isBangla
                ? 'তাওবাও/১৬৮৮ থেকে পণ্যের নাম, ¥ দাম, লিংক (item.taobao.com/item.htm?id=...), স্পেক (45dB Hybrid ANC, 12mm Driver, BT 5.4, 20000mAh, 65W PD, AMOLED, IPX5, TR90) এবং Colors: ... পেস্ট করুন।'
                : 'Paste title, ¥ price (e.g. ¥89-118), Taobao/1688 URL, specs (45dB Hybrid ANC, 12mm Driver, BT 5.4, 20000mAh, 65W PD, AMOLED, IPX5, TR90), and Colors: Obsidian Black, Silver...'
            }
            className="w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs leading-relaxed text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'শুধুমাত্র Wireless Earbuds, Smart Glasses, Smartwatches এবং Power Banks অনুমোদিত। স্মার্টফোন/ল্যাপটপ স্বয়ংক্রিয়ভাবে ব্লক হবে।'
                : 'Only Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks are accepted. Smartphones & heavy electronics are auto-blocked.'}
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
                  disabled={!rawInput.trim()}
                  onClick={handleAnalyze}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isBangla
                      ? 'বিশ্লেষণ ও স্পেক এক্সট্র্যাক্ট করুন'
                      : 'Analyze & Extract Specs'}
                  </span>
                </MilesTechButton>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 3. Editable Parsed Review Queue */}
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
                    : `Review & Edit Extracted Items (${drafts.length})`}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {drafts.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              !d.blockedReason && !d.duplicate.isDuplicate
                                ? { ...d, action: 'import' }
                                : d
                            )
                          )
                        }
                        className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 font-semibold text-[#09090B] hover:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200"
                      >
                        {isBangla ? 'নতুন সব সিলেক্ট' : 'Select New'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) =>
                            prev.map((d) => ({ ...d, action: 'skip' }))
                          )
                        }
                        className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 font-semibold text-[#64748B] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400"
                      >
                        {isBangla ? 'সব স্কিপ' : 'Skip All'}
                      </button>
                    </>
                  )}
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

              {/* Category Filter Strip across loaded preview items */}
              {drafts.length > 4 && (
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: 'all', label: isBangla ? 'সব' : 'All' },
                      {
                        id: 'audio',
                        label: isBangla ? 'ওয়্যারলেস ইয়ারবাড' : 'Wireless Earbuds',
                      },
                      {
                        id: 'wearables',
                        label: isBangla ? 'স্মার্টওয়াচ' : 'Smartwatches',
                      },
                      {
                        id: 'powerbanks',
                        label: isBangla ? 'পাওয়ার ব্যাংক' : 'Power Banks',
                      },
                      {
                        id: 'smartglasses',
                        label: isBangla ? 'স্মার্ট গ্লাস' : 'Smart Glasses',
                      },
                    ] as { id: TaobaoCatalogPresetScope; label: string }[]
                  ).map((catChip) => {
                    const count =
                      catChip.id === 'all'
                        ? drafts.length
                        : drafts.filter((d) => d.categoryId === catChip.id).length;
                    if (catChip.id !== 'all' && count === 0) return null;
                    const active = previewCategoryFilter === catChip.id;
                    return (
                      <button
                        key={catChip.id}
                        type="button"
                        onClick={() => setPreviewCategoryFilter(catChip.id)}
                        className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300'
                        }`}
                      >
                        {catChip.label} ({formatNumberLocalized(count, isBangla)})
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredPreviewDrafts.map((draft) => {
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
                    {/* Top Status Banner for Blocked or Duplicate Items */}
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

                        {/* Row 1: Image + Title + Category + Brand + Remove */}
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
                            {canRehostImgbb && /^https?:\/\//i.test(draft.imageUrl) && (
                              <button
                                type="button"
                                disabled={rehostingDraftId === draft.draftId}
                                onClick={() => void handleRehostDraftImage(draft)}
                                className="inline-flex w-20 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1 text-xs font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-50 dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200"
                              >
                                {rehostingDraftId === draft.draftId ? (
                                  <Loader2 className="h-3 w-3 animate-spin text-[#DC2626]" />
                                ) : (
                                  <UploadCloud className="h-3 w-3" />
                                )}
                                <span>ImgBB</span>
                              </button>
                            )}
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
                                placeholder={
                                  isBangla ? 'পণ্যের নাম' : 'Product Title'
                                }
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
                                {!isDuplicate && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDraft(draft.draftId, (d) => ({
                                        ...d,
                                        action: d.action === 'import' ? 'skip' : 'import',
                                      }))
                                    }
                                    className={`h-9 shrink-0 cursor-pointer rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                                      draft.action === 'import'
                                        ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#09090B]/30 dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400'
                                    }`}
                                  >
                                    {draft.action === 'import'
                                      ? isBangla
                                        ? 'নির্বাচিত'
                                        : 'Selected'
                                      : isBangla
                                        ? 'স্কিপ'
                                        : 'Skipped'}
                                  </button>
                                )}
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

                            {/* Row 2: Admin Pricing & Profit Transparency (Min Cost, Main Price, Max Price, Exact Profit) */}
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 dark:border-white/10 dark:bg-[#0E0E12]">
                                <label className="block text-xs text-[#64748B] dark:text-zinc-400">
                                  {isBangla ? 'সর্বনিম্ন খরচ (৳)' : 'Min Cost (৳)'}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.minPrice}
                                  onChange={(e) =>
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      minPrice: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="font-mono-tech mt-0.5 w-full bg-transparent text-xs font-bold text-[#09090B] outline-none dark:text-white"
                                />
                              </div>

                              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 dark:border-white/10 dark:bg-[#0E0E12]">
                                <label className="block text-xs text-[#64748B] dark:text-zinc-400">
                                  {isBangla ? 'মূল মূল্য (৳)' : 'Main Price (৳)'}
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

                            {/* Row 3: Extracted Technical Specifications & Variants (Editable) */}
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

                              {/* Quick Inline Add Spec */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="text"
                                  value={newSpecDraftKey[draft.draftId] ?? ''}
                                  onChange={(e) =>
                                    setNewSpecDraftKey((p) => ({
                                      ...p,
                                      [draft.draftId]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    isBangla
                                      ? 'স্পেক নাম (যেমন mAh / ANC)'
                                      : 'Add spec key (e.g. ANC / mAh)'
                                  }
                                  className="h-8 w-36 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white"
                                />
                                <input
                                  type="text"
                                  value={newSpecDraftVal[draft.draftId] ?? ''}
                                  onChange={(e) =>
                                    setNewSpecDraftVal((p) => ({
                                      ...p,
                                      [draft.draftId]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    isBangla ? 'মান লিখুন' : 'Spec value'
                                  }
                                  className="h-8 min-w-[130px] flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const k = (
                                      newSpecDraftKey[draft.draftId] ?? ''
                                    ).trim();
                                    const v = (
                                      newSpecDraftVal[draft.draftId] ?? ''
                                    ).trim();
                                    if (!k || !v) return;
                                    updateDraft(draft.draftId, (d) => ({
                                      ...d,
                                      specs: [
                                        ...d.specs,
                                        { key: k, value: v, isHighlight: true },
                                      ],
                                    }));
                                    setNewSpecDraftKey((p) => ({
                                      ...p,
                                      [draft.draftId]: '',
                                    }));
                                    setNewSpecDraftVal((p) => ({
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
