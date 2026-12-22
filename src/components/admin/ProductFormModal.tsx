import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileText,
  Image as ImageIcon,
  ImageOff,
  ImagePlus,
  Layers,
  LayoutList,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import {
  AnimatedCollapse,
  MT_EASE_OUT,
  MT_SPRING_HOVER,
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import type {
  Category,
  Product,
  ProductVariant,
  VariantType,
} from '../../types/models';
import {
  useStore,
  type AdminProductPayload,
} from '../../context/StoreContext';
import { TransparentProductImage } from '../product/TransparentProductImage';
import {
  formatNumberLocalized,
  formatPrice,
} from '../../utils/priceFormatter';
import {
  buildSearchKeywords,
  calculateDiscountPercent,
  computeVariantFinalPrice,
  generateProductSku,
  generateVariantSku,
  isValidImageUrl,
} from '../../utils/productEditorUtils';
import {
  computeAdminPricingSummary,
  findDuplicateProduct,
} from '../../utils/taobaoImporterUtils';
import {
  hydrateSpecRows,
  serializeSpecRows,
  type SpecRowDraft,
} from '../../utils/specPresets';
import {
  formatFileSize,
  getImageUploadProviderLabel,
  MAX_IMAGE_FILE_SIZE_BYTES,
  uploadProductImageFile,
  validateImageFile,
} from '../../services/imageUploadService';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { GlassModal } from '../ui/GlassDialog';
import { Input } from '../ui/input';
import { MilesTechButton } from '../ui/MilesTechButton';
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs';
import { GadgetSpecsBuilder } from './GadgetSpecsBuilder';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: Category[];
  isSaving: boolean;
  saveError?: string | null;
  onSave: (payload: AdminProductPayload) => Promise<void>;
  onClose: () => void;
}

type VariantPriceMode = 'base' | 'override' | 'offset';

interface EditableVariant {
  variantId: string;
  name: string;
  variantType: VariantType;
  colorHex: string;
  specs: string;
  priceMode: VariantPriceMode;
  overridePrice: string;
  priceOffset: string;
  stockQuantity: string;
  sku: string;
  imageUrl: string;
}

interface ImageUploadTask {
  id: string;
  target: 'primary' | 'gallery' | 'variant';
  variantIndex?: number;
  fileName: string;
  previewUrl: string;
  stage: 'compressing' | 'uploading' | 'error';
  progress: number;
  error?: string;
}

type EditorSectionId = 'media' | 'identity' | 'variants' | 'specs' | 'details';

const EDITOR_SECTION_ORDER: readonly EditorSectionId[] = [
  'media',
  'identity',
  'variants',
  'specs',
  'details',
] as const;

const VARIANT_TYPES: VariantType[] = ['Color', 'Edition', 'Storage', 'Other'];

function createEditableVariant(
  productSku: string,
  index: number
): EditableVariant {
  const defaultName = index === 0 ? 'Space Black' : `Edition ${index + 1}`;
  return {
    variantId: `v_${Date.now()}_${index}`,
    name: defaultName,
    variantType: 'Color',
    colorHex: index === 0 ? '#141419' : '#dc2626',
    specs: '',
    priceMode: 'base',
    overridePrice: '',
    priceOffset: '',
    stockQuantity: '10',
    sku: generateVariantSku(productSku, defaultName, index),
    imageUrl: '',
  };
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  categories,
  isSaving,
  saveError,
  onSave,
  onClose,
}) => {
  const { isBangla, products } = useStore();
  const prefersReducedMotion = useReducedMotion();

  // Core Identity & Pricing
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [brand, setBrand] = useState('Miles TECH');
  const [categoryId, setCategoryId] = useState('audio');
  const [sku, setSku] = useState('');
  const [sourceKey, setSourceKey] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');

  // Gallery & Image Validation + Device Gallery Upload Queue
  const [primaryImageUrl, setPrimaryImageUrl] = useState('');
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [galleryInput, setGalleryInput] = useState('');
  const [galleryInputError, setGalleryInputError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [uploadTasks, setUploadTasks] = useState<ImageUploadTask[]>([]);
  const [uploadBannerError, setUploadBannerError] = useState<string | null>(null);
  const primaryFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const variantFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingVariantUploadIdxRef = useRef<number | null>(null);
  const uploadAbortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const uploadProviderLabel = useMemo(() => getImageUploadProviderLabel(), []);
  const activeUploadTasks = useMemo(
    () => uploadTasks.filter((t) => t.stage !== 'error'),
    [uploadTasks]
  );
  const isUploadingImages = activeUploadTasks.length > 0;
  const activePrimaryUpload = useMemo(
    () => uploadTasks.find((t) => t.target === 'primary' && t.stage !== 'error'),
    [uploadTasks]
  );
  const galleryUploadTasks = useMemo(
    () => uploadTasks.filter((t) => t.target === 'gallery'),
    [uploadTasks]
  );

  const revokePreviewUrl = useCallback((url: string) => {
    if (objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  }, []);

  const clearAllUploads = useCallback(() => {
    uploadAbortControllersRef.current.forEach((ctrl) => ctrl.abort());
    uploadAbortControllersRef.current.clear();
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
    setUploadTasks([]);
    setUploadBannerError(null);
  }, []);

  useEffect(() => {
    return () => {
      clearAllUploads();
    };
  }, [clearAllUploads]);

  // Descriptions & Warranty
  const [description, setDescription] = useState('');
  const [descriptionBn, setDescriptionBn] = useState('');
  const [warranty, setWarranty] = useState('6 Months Official Warranty');
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState('2-3 Days');

  // Storefront Flags
  const [inStock, setInStock] = useState(true);
  const [isFlashSale, setIsFlashSale] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);

  // Advanced Variants, Specs & Search Keywords
  const [variants, setVariants] = useState<EditableVariant[]>([]);
  const [specRows, setSpecRows] = useState<SpecRowDraft[]>([]);
  const [customKeywords, setCustomKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState('');

  // Validation, Focused Step Nav, Expand-All Toggle & Progressive Disclosures
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [activeSection, setActiveSection] = useState<EditorSectionId>('media');
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [hoveredStepId, setHoveredStepId] = useState<EditorSectionId | null>(null);
  const [isPrimaryDragActive, setIsPrimaryDragActive] = useState(false);
  const [isGalleryDragActive, setIsGalleryDragActive] = useState(false);
  const [expandAllSections, setExpandAllSections] = useState(false);
  const [showBanglaAndSku, setShowBanglaAndSku] = useState(false);
  const [expandedVariantIds, setExpandedVariantIds] = useState<
    Record<string, boolean>
  >({});
  const [showSearchKeywords, setShowSearchKeywords] = useState(false);
  const [showBanglaDesc, setShowBanglaDesc] = useState(false);
  const initialSnapshotRef = useRef<string>('');
  const prevTotalStockRef = useRef<number>(10);

  const isSectionVisible = (id: EditorSectionId) =>
    expandAllSections || activeSection === id;

  const jumpToSection = (id: EditorSectionId) => {
    const currentIdx = EDITOR_SECTION_ORDER.indexOf(activeSection);
    const nextIdx = EDITOR_SECTION_ORDER.indexOf(id);
    if (nextIdx !== currentIdx) {
      setStepDirection(nextIdx > currentIdx ? 1 : -1);
    }
    setActiveSection(id);
    if (expandAllSections) {
      const el = document.getElementById(`mt-editor-sec-${id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const serializeState = useCallback(
    () =>
      JSON.stringify({
        title,
        titleBn,
        brand,
        categoryId,
        sku,
        sellingPrice,
        originalPrice,
        primaryImageUrl,
        galleryUrls,
        description,
        descriptionBn,
        warranty,
        estimatedDeliveryDays,
        inStock,
        isFlashSale,
        isBestSeller,
        isNewArrival,
        variants,
        specRows,
        customKeywords,
      }),
    [
      title,
      titleBn,
      brand,
      categoryId,
      sku,
      sellingPrice,
      originalPrice,
      primaryImageUrl,
      galleryUrls,
      description,
      descriptionBn,
      warranty,
      estimatedDeliveryDays,
      inStock,
      isFlashSale,
      isBestSeller,
      isNewArrival,
      variants,
      specRows,
      customKeywords,
    ]
  );

  // Initialize form whenever modal opens
  useEffect(() => {
    if (!open) {
      clearAllUploads();
      return;
    }

    clearAllUploads();
    setFieldErrors({});
    setGalleryInput('');
    setGalleryInputError(null);
    setKeywordInput('');
    setBrokenImages({});
    setShowDiscardConfirm(false);
    setActiveSection('media');
    setStepDirection(1);
    setHoveredStepId(null);
    setIsPrimaryDragActive(false);
    setIsGalleryDragActive(false);
    setExpandAllSections(false);
    setShowBanglaAndSku(Boolean(editingProduct?.titleBn));
    setShowBanglaDesc(Boolean(editingProduct?.descriptionBn));
    setShowSearchKeywords(false);
    setExpandedVariantIds({});

    if (editingProduct) {
      const pSku =
        editingProduct.sku ||
        generateProductSku(
          editingProduct.brand,
          editingProduct.categoryId,
          editingProduct.title
        );
      const primaryImg =
        editingProduct.imageUrl || editingProduct.images[0] || '';
      const mergedGallery = Array.from(
        new Set([
          ...(editingProduct.galleryUrls ?? []),
          ...editingProduct.images,
        ])
      );
      const extraImgs = mergedGallery.filter(
        (u) => u.trim() && u !== primaryImg
      );

      const mappedVariants: EditableVariant[] =
        editingProduct.variants.length > 0
          ? editingProduct.variants.map((v, idx) => {
              let priceMode: VariantPriceMode = 'base';
              let overridePrice = '';
              let priceOffset = '';
              if (typeof v.priceOffset === 'number' && v.priceOffset !== 0) {
                priceMode = 'offset';
                priceOffset = String(v.priceOffset);
              } else if (v.price !== editingProduct.basePrice) {
                priceMode = 'override';
                overridePrice = String(v.price);
              }
              return {
                variantId: v.variantId || `v_${idx + 1}`,
                name: v.name,
                variantType: v.variantType ?? 'Color',
                colorHex: v.colorHex ?? '#141419',
                specs: v.specs ?? v.edition ?? '',
                priceMode,
                overridePrice,
                priceOffset,
                stockQuantity: String(v.stockQuantity),
                sku: v.sku || generateVariantSku(pSku, v.name, idx),
                imageUrl: v.imageUrl ?? '',
              };
            })
          : [createEditableVariant(pSku, 0)];

      const initialSpecs = hydrateSpecRows(editingProduct);

      setTitle(editingProduct.title);
      setTitleBn(editingProduct.titleBn ?? '');
      setBrand(editingProduct.brand);
      setCategoryId(editingProduct.categoryId || 'audio');
      setSku(pSku);
      setSourceKey(editingProduct.sourceKey ?? '');
      setMinPrice(
        editingProduct.minPrice ? String(editingProduct.minPrice) : ''
      );
      setSellingPrice(
        String(editingProduct.mainPrice ?? editingProduct.basePrice)
      );
      setMaxPrice(
        editingProduct.maxPrice ? String(editingProduct.maxPrice) : ''
      );
      setOriginalPrice(
        editingProduct.originalPrice ? String(editingProduct.originalPrice) : ''
      );
      setPrimaryImageUrl(primaryImg);
      setGalleryUrls(extraImgs);
      setDescription(editingProduct.description);
      setDescriptionBn(editingProduct.descriptionBn ?? '');
      setWarranty(editingProduct.warranty);
      setEstimatedDeliveryDays(editingProduct.estimatedDeliveryDays);
      setInStock(editingProduct.inStock);
      setIsFlashSale(editingProduct.isFlashSale);
      setIsBestSeller(editingProduct.isBestSeller);
      setIsNewArrival(editingProduct.isNewArrival);
      setVariants(mappedVariants);
      setSpecRows(initialSpecs);
      setCustomKeywords(editingProduct.searchKeywords ?? []);

      const totalSt = mappedVariants.reduce(
        (s, v) => s + (Number(v.stockQuantity) || 0),
        0
      );
      prevTotalStockRef.current = totalSt;

      initialSnapshotRef.current = JSON.stringify({
        title: editingProduct.title,
        titleBn: editingProduct.titleBn ?? '',
        brand: editingProduct.brand,
        categoryId: editingProduct.categoryId || 'audio',
        sku: pSku,
        sellingPrice: String(editingProduct.basePrice),
        originalPrice: editingProduct.originalPrice
          ? String(editingProduct.originalPrice)
          : '',
        primaryImageUrl: primaryImg,
        galleryUrls: extraImgs,
        description: editingProduct.description,
        descriptionBn: editingProduct.descriptionBn ?? '',
        warranty: editingProduct.warranty,
        estimatedDeliveryDays: editingProduct.estimatedDeliveryDays,
        inStock: editingProduct.inStock,
        isFlashSale: editingProduct.isFlashSale,
        isBestSeller: editingProduct.isBestSeller,
        isNewArrival: editingProduct.isNewArrival,
        variants: mappedVariants,
        specRows: initialSpecs,
        customKeywords: editingProduct.searchKeywords ?? [],
      });
    } else {
      const initCat = categories[0]?.id ?? 'audio';
      const initSku = generateProductSku('Miles TECH', initCat, 'Gadget');
      const initVariants = [createEditableVariant(initSku, 0)];
      const initSpecs: SpecRowDraft[] = [
        {
          id: 'spec_0',
          key: 'Battery',
          value: '',
          valueBn: '',
          isHighlight: true,
          customMode: false,
        },
        {
          id: 'spec_1',
          key: 'Connectivity',
          value: 'Bluetooth 5.4',
          valueBn: '',
          isHighlight: true,
          customMode: false,
        },
        {
          id: 'spec_2',
          key: 'Warranty',
          value: '6 Months Official Warranty',
          valueBn: '',
          isHighlight: false,
          customMode: false,
        },
      ];

      setTitle('');
      setTitleBn('');
      setBrand('Miles TECH');
      setCategoryId(initCat);
      setSku(initSku);
      setSourceKey('');
      setMinPrice('');
      setSellingPrice('');
      setMaxPrice('');
      setOriginalPrice('');
      setPrimaryImageUrl('');
      setGalleryUrls([]);
      setDescription('');
      setDescriptionBn('');
      setWarranty('6 Months Official Warranty');
      setEstimatedDeliveryDays('2-3 Days');
      setInStock(true);
      setIsFlashSale(false);
      setIsBestSeller(false);
      setIsNewArrival(true);
      setVariants(initVariants);
      setSpecRows(initSpecs);
      setCustomKeywords([]);
      prevTotalStockRef.current = 10;

      initialSnapshotRef.current = JSON.stringify({
        title: '',
        titleBn: '',
        brand: 'Miles TECH',
        categoryId: initCat,
        sku: initSku,
        sellingPrice: '',
        originalPrice: '',
        primaryImageUrl: '',
        galleryUrls: [],
        description: '',
        descriptionBn: '',
        warranty: '6 Months Official Warranty',
        estimatedDeliveryDays: '2-3 Days',
        inStock: true,
        isFlashSale: false,
        isBestSeller: false,
        isNewArrival: true,
        variants: initVariants,
        specRows: initSpecs,
        customKeywords: [],
      });
    }
  }, [open, editingProduct, categories]);

  const isDirty = useMemo(() => {
    if (!open || !initialSnapshotRef.current) return false;
    return serializeState() !== initialSnapshotRef.current;
  }, [open, serializeState]);

  // Derived Pricing, Profit & Anti-Duplicate Preview
  const parsedMinPrice = Number(minPrice) || 0;
  const parsedSellingPrice = Number(sellingPrice) || 0;
  const parsedMaxPrice = Number(maxPrice) || 0;
  const parsedOriginalPrice = Number(originalPrice) || 0;
  const adminPricing = useMemo(
    () =>
      computeAdminPricingSummary({
        basePrice: parsedSellingPrice,
        minPrice: parsedMinPrice > 0 ? parsedMinPrice : undefined,
        mainPrice: parsedSellingPrice > 0 ? parsedSellingPrice : undefined,
        maxPrice: parsedMaxPrice > 0 ? parsedMaxPrice : undefined,
      }),
    [parsedMinPrice, parsedSellingPrice, parsedMaxPrice]
  );
  const customerFinalPrice = Math.max(
    adminPricing.maxPrice,
    adminPricing.mainPrice,
    parsedSellingPrice
  );
  const discountPercent = calculateDiscountPercent(
    customerFinalPrice,
    parsedOriginalPrice
  );
  const savingsAmount =
    parsedOriginalPrice > customerFinalPrice && customerFinalPrice > 0
      ? Math.round(parsedOriginalPrice - customerFinalPrice)
      : 0;

  const duplicateCheck = useMemo(
    () =>
      title.trim().length >= 3 || sourceKey.trim().length >= 3
        ? findDuplicateProduct(
            {
              title,
              sku,
              sourceKey: sourceKey.trim() || undefined,
              categoryId,
              ignoreProductId: editingProduct?.id,
            },
            products
          )
        : { isDuplicate: false },
    [title, sku, sourceKey, categoryId, editingProduct?.id, products]
  );

  // Derived Total Stock & automatic inStock synchronization
  const totalVariantStock = useMemo(
    () =>
      variants.reduce(
        (sum, v) => sum + Math.max(0, Number(v.stockQuantity) || 0),
        0
      ),
    [variants]
  );

  useEffect(() => {
    if (!open) return;
    if (totalVariantStock === 0 && inStock) {
      setInStock(false);
    } else if (prevTotalStockRef.current === 0 && totalVariantStock > 0) {
      setInStock(true);
    }
    prevTotalStockRef.current = totalVariantStock;
  }, [totalVariantStock, open, inStock]);

  // Unified gallery list (Primary + Additional thumbnails)
  const allPreviewImages = useMemo(() => {
    const list: string[] = [];
    if (primaryImageUrl.trim()) list.push(primaryImageUrl.trim());
    galleryUrls.forEach((u) => {
      const t = u.trim();
      if (t && !list.includes(t)) list.push(t);
    });
    return list;
  }, [primaryImageUrl, galleryUrls]);

  // Live Normalized Search Keywords Preview
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId),
    [categories, categoryId]
  );

  const serializedSpecs = useMemo(() => serializeSpecRows(specRows), [specRows]);

  const generatedKeywords = useMemo(
    () =>
      buildSearchKeywords({
        title,
        titleBn,
        brand,
        categoryId,
        categoryName: selectedCategory?.nameEn ?? '',
        sku,
        variants: variants.map((v) => ({
          name: v.name,
          variantType: v.variantType,
          specs: v.specs,
          sku: v.sku,
        })),
        specifications: serializedSpecs.specifications,
        customKeywords: [
          ...customKeywords,
          ...serializedSpecs.specs
            .map((s) => s.valueBn)
            .filter((v): v is string => Boolean(v)),
        ],
      }),
    [
      title,
      titleBn,
      brand,
      categoryId,
      selectedCategory,
      sku,
      variants,
      serializedSpecs,
      customKeywords,
    ]
  );

  const dismissUploadTask = useCallback(
    (taskId: string) => {
      const ctrl = uploadAbortControllersRef.current.get(taskId);
      if (ctrl) {
        ctrl.abort();
        uploadAbortControllersRef.current.delete(taskId);
      }
      setUploadTasks((prev) => {
        const target = prev.find((t) => t.id === taskId);
        if (target) revokePreviewUrl(target.previewUrl);
        return prev.filter((t) => t.id !== taskId);
      });
    },
    [revokePreviewUrl]
  );

  const handleUploadFiles = useCallback(
    async (
      fileList: FileList | null,
      target: 'primary' | 'gallery' | 'variant',
      variantIndex?: number
    ) => {
      if (!fileList || fileList.length === 0) return;
      const files =
        target === 'gallery' ? Array.from(fileList) : [fileList[0]];

      setUploadBannerError(null);
      setGalleryInputError(null);

      const validationErrors: string[] = [];
      const validFiles: File[] = [];

      for (const file of files) {
        const check = validateImageFile(file, MAX_IMAGE_FILE_SIZE_BYTES);
        if (!check.valid) {
          validationErrors.push(check.error || `${file.name} is invalid.`);
        } else {
          validFiles.push(file);
        }
      }

      if (validationErrors.length > 0) {
        const combined = validationErrors.join(' ');
        if (target === 'primary') {
          setFieldErrors((prev) => ({ ...prev, primaryImageUrl: combined }));
        } else {
          setUploadBannerError(combined);
        }
      }

      if (validFiles.length === 0) return;

      await Promise.all(
        validFiles.map(async (file, idx) => {
          const taskId = `upl_${Date.now()}_${idx}_${Math.random()
            .toString(36)
            .slice(2, 6)}`;
          const previewUrl = URL.createObjectURL(file);
          objectUrlsRef.current.add(previewUrl);

          const controller = new AbortController();
          uploadAbortControllersRef.current.set(taskId, controller);

          setUploadTasks((prev) => [
            ...prev,
            {
              id: taskId,
              target,
              variantIndex,
              fileName: file.name,
              previewUrl,
              stage: 'compressing',
              progress: 4,
            },
          ]);

          try {
            const result = await uploadProductImageFile(file, {
              signal: controller.signal,
              onStageChange: (stage) => {
                setUploadTasks((prev) =>
                  prev.map((t) => (t.id === taskId ? { ...t, stage } : t))
                );
              },
              onProgress: (progress) => {
                setUploadTasks((prev) =>
                  prev.map((t) => (t.id === taskId ? { ...t, progress } : t))
                );
              },
            });

            uploadAbortControllersRef.current.delete(taskId);

            if (target === 'primary') {
              setPrimaryImageUrl(result.url);
              setBrokenImages((prev) => ({ ...prev, [result.url]: false }));
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next.primaryImageUrl;
                return next;
              });
            } else if (target === 'gallery') {
              setGalleryUrls((prev) =>
                prev.includes(result.url) ||
                result.url === primaryImageUrl.trim()
                  ? prev
                  : [...prev, result.url]
              );
              setBrokenImages((prev) => ({ ...prev, [result.url]: false }));
            } else if (target === 'variant' && typeof variantIndex === 'number') {
              setVariants((prev) =>
                prev.map((item, i) =>
                  i === variantIndex ? { ...item, imageUrl: result.url } : item
                )
              );
              setBrokenImages((prev) => ({ ...prev, [result.url]: false }));
            }

            setUploadTasks((prev) => prev.filter((t) => t.id !== taskId));
            revokePreviewUrl(previewUrl);
          } catch (err) {
            uploadAbortControllersRef.current.delete(taskId);
            const message =
              err instanceof Error ? err.message : 'Image upload failed.';
            if (target === 'primary') {
              setFieldErrors((prev) => ({ ...prev, primaryImageUrl: message }));
              setUploadTasks((prev) => prev.filter((t) => t.id !== taskId));
              revokePreviewUrl(previewUrl);
            } else if (target === 'variant') {
              setUploadBannerError(message);
              setUploadTasks((prev) => prev.filter((t) => t.id !== taskId));
              revokePreviewUrl(previewUrl);
            } else {
              setUploadBannerError(message);
              setUploadTasks((prev) =>
                prev.map((t) =>
                  t.id === taskId
                    ? { ...t, stage: 'error', error: message }
                    : t
                )
              );
            }
          }
        })
      );
    },
    [primaryImageUrl, revokePreviewUrl]
  );

  const handleRequestClose = () => {
    if (isSaving || isUploadingImages) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  const handleAddGalleryUrl = () => {
    const candidates = galleryInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (candidates.length === 0) return;

    const invalid = candidates.find((u) => !isValidImageUrl(u));
    if (invalid) {
      setGalleryInputError(
        'Enter valid https:// image URLs (or /assets/... paths).'
      );
      return;
    }

    setGalleryInputError(null);
    if (!primaryImageUrl.trim()) {
      setPrimaryImageUrl(candidates[0]);
      setGalleryUrls((prev) => [
        ...prev,
        ...candidates.slice(1).filter((u) => !prev.includes(u)),
      ]);
    } else {
      setGalleryUrls((prev) => [
        ...prev,
        ...candidates.filter(
          (u) => u !== primaryImageUrl.trim() && !prev.includes(u)
        ),
      ]);
    }
    setGalleryInput('');
  };

  const handlePromoteToPrimary = (url: string) => {
    const prevPrimary = primaryImageUrl.trim();
    setPrimaryImageUrl(url);
    setGalleryUrls((prev) => {
      const withoutPromoted = prev.filter((u) => u !== url);
      return prevPrimary && prevPrimary !== url
        ? [prevPrimary, ...withoutPromoted]
        : withoutPromoted;
    });
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.primaryImageUrl;
      return next;
    });
  };

  const handleRemoveImage = (url: string) => {
    if (url === primaryImageUrl.trim()) {
      const [nextPrimary, ...rest] = galleryUrls;
      setPrimaryImageUrl(nextPrimary ?? '');
      setGalleryUrls(rest);
    } else {
      setGalleryUrls((prev) => prev.filter((u) => u !== url));
    }
  };

  const handleReorderGalleryImage = (
    url: string,
    direction: 'left' | 'right'
  ) => {
    setGalleryUrls((prev) => {
      const idx = prev.indexOf(url);
      if (idx === -1) return prev;
      const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handlePrimaryDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPrimaryDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleUploadFiles(e.dataTransfer.files, 'primary');
    }
  };

  const handleGalleryDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsGalleryDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleUploadFiles(e.dataTransfer.files, 'gallery');
    }
  };

  const handleAddCustomKeyword = () => {
    const clean = keywordInput.trim().toLowerCase();
    if (!clean) return;
    if (!customKeywords.includes(clean)) {
      setCustomKeywords((prev) => [...prev, clean]);
    }
    setKeywordInput('');
  };

  const executeSubmit = async () => {
    if (isSaving) return;
    if (isUploadingImages) {
      setUploadBannerError(
        isBangla
          ? 'নির্বাচিত গ্যালারি ছবিগুলো আপলোড শেষ হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন।'
          : 'Please wait for your selected gallery photos to finish uploading.'
      );
      return;
    }
    const errors: Record<string, string> = {};

    if (title.trim().length < 2) {
      errors.title = isBangla
        ? 'পণ্যের নাম আবশ্যক (কমপক্ষে ২টি অক্ষর)।'
        : 'Product title is required (at least 2 characters).';
    } else if (duplicateCheck.isDuplicate) {
      errors.title = isBangla
        ? `ডুপ্লিকেট পণ্য সনাক্ত হয়েছে: "${duplicateCheck.matchedTitle}" ইতিমধ্যেই ফায়ারস্টোরে আছে।`
        : `Duplicate detected: "${duplicateCheck.matchedTitle}" already exists in Firestore.`;
    }
    if (!Number.isFinite(parsedSellingPrice) || parsedSellingPrice <= 0) {
      errors.sellingPrice = isBangla
        ? 'বিক্রয় মূল্য ৳ ০-এর বেশি হতে হবে।'
        : 'Selling price must be greater than ৳ 0.';
    }
    if (
      originalPrice.trim() &&
      (!Number.isFinite(parsedOriginalPrice) ||
        parsedOriginalPrice <= parsedSellingPrice)
    ) {
      errors.originalPrice = isBangla
        ? 'ছাড় দেখাতে পূর্বের মূল্য বিক্রয় মূল্যের চেয়ে বেশি হতে হবে।'
        : 'Original price must be higher than selling price to show a discount.';
    }
    const cleanPrimaryUrl = primaryImageUrl.trim();
    if (!cleanPrimaryUrl) {
      errors.primaryImageUrl = isBangla
        ? 'প্রধান ছবির URL বা আপলোড আবশ্যক।'
        : 'Primary image URL is required.';
    } else if (!isValidImageUrl(cleanPrimaryUrl)) {
      errors.primaryImageUrl = isBangla
        ? 'সঠিক http(s):// ছবির URL অথবা /assets/... পাথ দিন।'
        : 'Please enter a valid http(s):// image URL or /assets/... path.';
    } else if (brokenImages[cleanPrimaryUrl]) {
      errors.primaryImageUrl = isBangla
        ? 'প্রধান ছবিটি লোড হয়নি। URL ঠিক করুন বা অন্য গ্যালারি ছবি প্রধান করুন।'
        : 'Primary image failed to load. Please fix the URL or promote a working gallery image.';
    }

    if (variants.length === 0) {
      errors.variants = isBangla
        ? 'কমপক্ষে একটি প্রোডাক্ট ভ্যারিয়েন্ট যোগ করুন।'
        : 'Add at least one product variant.';
    } else {
      for (let i = 0; i < variants.length; i++) {
        const v = variants[i];
        if (!v.name.trim()) {
          errors.variants = isBangla
            ? `ভ্যারিয়েন্ট #${formatNumberLocalized(i + 1, true)}-এর নাম দিন (যেমন Space Black)।`
            : `Variant #${i + 1} needs a name (e.g. Space Black).`;
          break;
        }
        if (v.imageUrl.trim() && !isValidImageUrl(v.imageUrl.trim())) {
          errors.variants = isBangla
            ? `"${v.name}" ভ্যারিয়েন্টের ছবির URL সঠিক নয়।`
            : `Variant "${v.name}" has an invalid image URL.`;
          break;
        }
        const computed = computeVariantFinalPrice(
          parsedSellingPrice,
          v.priceMode === 'override' ? Number(v.overridePrice) : null,
          v.priceMode === 'offset' ? Number(v.priceOffset) : null
        );
        if (computed <= 0) {
          errors.variants = isBangla
            ? `"${v.name}" ভ্যারিয়েন্টের চূড়ান্ত মূল্য ৳ ০-এর বেশি হতে হবে।`
            : `Variant "${v.name}" must have a final price above ৳ 0.`;
          break;
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.primaryImageUrl) jumpToSection('media');
      else if (errors.title || errors.sellingPrice || errors.originalPrice)
        jumpToSection('identity');
      else if (errors.variants) jumpToSection('variants');
      return;
    }

    setFieldErrors({});
    const cleanSku =
      sku.trim().toUpperCase() ||
      generateProductSku(brand, categoryId, title.trim());

    const finalVariants: ProductVariant[] = variants.map((v, idx) => {
      const overrideNum =
        v.priceMode === 'override' && Number(v.overridePrice) > 0
          ? Number(v.overridePrice)
          : null;
      const offsetNum =
        v.priceMode === 'offset' && Number.isFinite(Number(v.priceOffset))
          ? Number(v.priceOffset)
          : null;
      const finalPrice = computeVariantFinalPrice(
        parsedSellingPrice,
        overrideNum,
        offsetNum
      );

      return {
        variantId: v.variantId || `v_${idx + 1}`,
        name: v.name.trim(),
        variantType: v.variantType,
        colorHex: v.variantType === 'Color' ? v.colorHex : undefined,
        edition: v.variantType === 'Edition' ? v.name.trim() : undefined,
        specs: v.specs.trim() || undefined,
        price: finalPrice,
        priceOffset: offsetNum ?? undefined,
        stockQuantity: Math.max(0, Math.round(Number(v.stockQuantity) || 0)),
        sku: v.sku.trim().toUpperCase() || generateVariantSku(cleanSku, v.name, idx),
        imageUrl: v.imageUrl.trim() || undefined,
      };
    });

    const computedTotalStock = finalVariants.reduce(
      (s, v) => s + v.stockQuantity,
      0
    );
    const effectiveInStock = computedTotalStock > 0 && inStock;

    const cleanGalleryUrls = galleryUrls
      .map((u) => u.trim())
      .filter((u) => u && u !== cleanPrimaryUrl);

    const finalPricing = computeAdminPricingSummary({
      basePrice: customerFinalPrice,
      minPrice: parsedMinPrice > 0 ? parsedMinPrice : undefined,
      mainPrice: parsedSellingPrice > 0 ? parsedSellingPrice : undefined,
      maxPrice: parsedMaxPrice > 0 ? parsedMaxPrice : undefined,
      variants: finalVariants,
    });
    const syncedCustomerBasePrice = Math.max(
      finalPricing.maxPrice,
      finalPricing.mainPrice,
      Math.round(parsedSellingPrice)
    );

    await onSave({
      sku: cleanSku,
      sourceKey: sourceKey.trim() || undefined,
      title: title.trim(),
      titleBn: titleBn.trim() || undefined,
      description: description.trim() || 'Premium Miles TECH smart gadget.',
      descriptionBn: descriptionBn.trim() || undefined,
      brand: brand.trim() || 'Miles TECH',
      categoryId,
      categoryName: selectedCategory?.nameEn ?? 'Wireless Earbuds',
      basePrice: Math.round(syncedCustomerBasePrice),
      minPrice: finalPricing.minPrice,
      mainPrice: finalPricing.mainPrice,
      maxPrice: finalPricing.maxPrice,
      profitAmount: finalPricing.profitAmount,
      profitPercent: finalPricing.profitPercent,
      originalPrice:
        parsedOriginalPrice > syncedCustomerBasePrice
          ? Math.round(parsedOriginalPrice)
          : undefined,
      discountPercent: calculateDiscountPercent(
        syncedCustomerBasePrice,
        parsedOriginalPrice
      ),
      imageUrl: cleanPrimaryUrl,
      images: allPreviewImages,
      galleryUrls: cleanGalleryUrls,
      variants: finalVariants,
      specifications: serializedSpecs.specifications,
      specs: serializedSpecs.specs,
      searchKeywords: generatedKeywords,
      warranty: warranty.trim() || '6 Months Official Warranty',
      estimatedDeliveryDays: estimatedDeliveryDays.trim() || '2-3 Days',
      isImportedFromChina: false,
      inStock: effectiveInStock,
      isFlashSale,
      isBestSeller,
      isNewArrival,
      isActive: true,
    });
  };

  const sectionNavItems: {
    id: EditorSectionId;
    step: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
    hasError?: boolean;
  }[] = [
    {
      id: 'media',
      step: formatNumberLocalized('01', isBangla),
      label: isBangla ? 'মিডিয়া' : 'Media',
      icon: ImageIcon,
      badge:
        allPreviewImages.length > 0
          ? formatNumberLocalized(allPreviewImages.length, isBangla)
          : undefined,
      hasError: Boolean(fieldErrors.primaryImageUrl),
    },
    {
      id: 'identity',
      step: formatNumberLocalized('02', isBangla),
      label: isBangla ? 'পরিচিতি ও দাম' : 'Identity & Pricing',
      icon: Tag,
      hasError: Boolean(
        fieldErrors.title || fieldErrors.sellingPrice || fieldErrors.originalPrice
      ),
    },
    {
      id: 'variants',
      step: formatNumberLocalized('03', isBangla),
      label: isBangla ? 'ভ্যারিয়েন্ট' : 'Variants',
      icon: Layers,
      badge: formatNumberLocalized(variants.length, isBangla),
      hasError: Boolean(fieldErrors.variants),
    },
    {
      id: 'specs',
      step: formatNumberLocalized('04', isBangla),
      label: isBangla ? 'স্পেক ও ট্যাগ' : 'Specs & Tags',
      icon: Wrench,
      badge: formatNumberLocalized(serializedSpecs.specs.length, isBangla),
    },
    {
      id: 'details',
      step: formatNumberLocalized('05', isBangla),
      label: isBangla ? 'বিস্তারিত' : 'Details',
      icon: FileText,
    },
  ];

  const activeStepIndex = sectionNavItems.findIndex(
    (nav) => nav.id === activeSection
  );
  const prevStep =
    activeStepIndex > 0 ? sectionNavItems[activeStepIndex - 1] : null;
  const nextStep =
    activeStepIndex >= 0 && activeStepIndex < sectionNavItems.length - 1
      ? sectionNavItems[activeStepIndex + 1]
      : null;

  const stepMotionProps = (id: EditorSectionId) =>
    prefersReducedMotion
      ? {
          initial: { opacity: 1 },
          animate: { opacity: 1 },
          exit: { opacity: 1 },
          transition: { duration: 0.01 },
        }
      : expandAllSections
        ? {
            initial: { opacity: 0, y: 8 },
            animate: { opacity: 1, y: 0 },
            transition: {
              duration: 0.22,
              delay: EDITOR_SECTION_ORDER.indexOf(id) * 0.03,
              ease: MT_EASE_OUT,
            },
          }
        : {
            initial: { opacity: 0, x: stepDirection * 18 },
            animate: { opacity: 1, x: 0 },
            exit: { opacity: 0, x: stepDirection * -14 },
            transition: { duration: 0.2, ease: MT_EASE_OUT },
          };

  return (
    <>
      <GlassModal
        open={open}
        onClose={handleRequestClose}
        variant="sheet"
        extraWide
        title={
          editingProduct
            ? isBangla
              ? 'গ্যাজেট পণ্য সম্পাদনা করুন'
              : 'Edit Gadget Product'
            : isBangla
              ? 'নতুন গ্যাজেট পণ্য যোগ করুন'
              : 'Add New Gadget Product'
        }
        subtitle={
          isBangla
            ? 'ক্লাউড ফায়ারস্টোর products কালেকশন • Miles TECH ওয়েব ও অ্যান্ড্রয়েডে লাইভ সিঙ্ক'
            : 'Cloud Firestore products collection • Synced live with Miles TECH Web & Android'
        }
        headerAction={
          isDirty ? (
            <Badge
              variant="outline"
              className="hidden h-auto gap-1.5 rounded-full border-[#DC2626]/40 bg-[#FEF2F2] px-2.5 py-1 text-xs font-bold text-[#991B1B] sm:inline-flex dark:border-[#DC2626]/45 dark:bg-[#DC2626]/14 dark:text-zinc-100"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
              <span>{isBangla ? 'অসংরক্ষিত' : 'Unsaved'}</span>
            </Badge>
          ) : null
        }
        subHeader={
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <LayoutGroup id="mt-product-editor-steps">
                <Tabs
                  value={expandAllSections ? '__all__' : activeSection}
                  onValueChange={(v) => {
                    if (v && v !== '__all__') {
                      jumpToSection(v as EditorSectionId);
                    }
                  }}
                  className="min-w-0 flex-1 gap-0"
                >
                  <TabsList
                    onPointerLeave={() => setHoveredStepId(null)}
                    className="no-scrollbar flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1 dark:border-white/10 dark:bg-[#0E0E12]"
                  >
                    {sectionNavItems.map((nav) => {
                      const Icon = nav.icon;
                      const isActive =
                        !expandAllSections && activeSection === nav.id;
                      const isHovered =
                        !expandAllSections &&
                        hoveredStepId === nav.id &&
                        !isActive;
                      return (
                        <TabsTrigger
                          key={nav.id}
                          value={nav.id}
                          onPointerEnter={() => setHoveredStepId(nav.id)}
                          className={`relative h-auto flex-none shrink-0 cursor-pointer gap-1.5 rounded-lg border-0 px-2.5 py-1.5 text-xs font-bold shadow-none transition-colors data-active:bg-transparent data-active:shadow-none dark:data-active:bg-transparent ${
                            isActive
                              ? 'text-white data-active:text-white dark:data-active:text-white'
                              : 'text-[#475569] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white'
                          }`}
                        >
                          {isHovered && !prefersReducedMotion && (
                            <motion.span
                              layoutId="mt-editor-step-hover"
                              transition={MT_SPRING_HOVER}
                              className="pointer-events-none absolute inset-0 rounded-lg bg-white dark:bg-[#18181F]"
                            />
                          )}
                          {isActive && (
                            <motion.span
                              layoutId="mt-editor-step-tab"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0.01 }
                                  : MT_SPRING_SWITCH
                              }
                              className="pointer-events-none absolute inset-0 rounded-lg bg-[#DC2626]"
                            />
                          )}
                          <span
                            className={`font-mono-tech relative z-10 text-xs ${
                              isActive
                                ? 'text-white/85'
                                : 'text-[#64748B] dark:text-zinc-500'
                            }`}
                          >
                            {nav.step}
                          </span>
                          <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                          <span className="relative z-10">{nav.label}</span>
                          {nav.badge && (
                            <span
                              className={`relative z-10 rounded-full px-1.5 py-0.2 text-xs font-bold ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-white text-[#475569] dark:bg-[#141419] dark:text-zinc-300'
                              }`}
                            >
                              {nav.badge}
                            </span>
                          )}
                          {nav.hasError && (
                            <span className="relative z-10 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-[#F1F5F9] dark:ring-[#0E0E12]" />
                          )}
                        </TabsTrigger>
                      );
                    })}
                  </TabsList>
                </Tabs>
              </LayoutGroup>

              {/* Expand All / Step View Toggle */}
              <motion.div
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                transition={MT_SPRING_SNAPPY}
              >
                <Button
                  type="button"
                  variant={expandAllSections ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setExpandAllSections((v) => !v)}
                  title={
                    expandAllSections
                      ? isBangla
                        ? 'ধাপে ধাপে ভিউতে ফিরুন'
                        : 'Switch to focused step-by-step view'
                      : isBangla
                        ? '৫টি ধাপ একসাথে দেখুন'
                        : 'Expand all 5 sections at once'
                  }
                  className={`h-9 shrink-0 gap-1.5 rounded-xl px-2.5 text-xs font-bold ${
                    expandAllSections
                      ? 'border-[#DC2626] bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white'
                  }`}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {expandAllSections
                      ? isBangla
                        ? 'ধাপে ধাপে'
                        : 'Step View'
                      : isBangla
                        ? 'সব দেখুন'
                        : 'Expand All'}
                  </span>
                </Button>
              </motion.div>
            </div>

            {/* Precision Step Progress Rail (Focused Step View) */}
            {!expandAllSections && (
              <div className="h-0.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-[#DC2626]"
                  initial={false}
                  animate={{
                    width: `${
                      ((Math.max(0, activeStepIndex) + 1) /
                        sectionNavItems.length) *
                      100
                    }%`,
                  }}
                  transition={
                    prefersReducedMotion ? { duration: 0.01 } : MT_SPRING_SMOOTH
                  }
                />
              </div>
            )}
          </div>
        }
        footer={
          <div className="space-y-2.5">
            {(saveError || Object.values(fieldErrors)[0]) && (
              <div className="flex items-start gap-2 rounded-xl border border-[#DC2626]/45 bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B] dark:border-[#E8262B]/55 dark:bg-[#DC2626]/16 dark:text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
                <span>{saveError || Object.values(fieldErrors)[0]}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              {/* Clean Left Navigation (Step Pager in Focused View / Quiet Summary in Expand All) */}
              <div className="flex items-center gap-2">
                {!expandAllSections ? (
                  <>
                    {prevStep && (
                      <motion.div
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        transition={MT_SPRING_SNAPPY}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => jumpToSection(prevStep.id)}
                          className="h-9 gap-1 rounded-xl border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#475569] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>{prevStep.label}</span>
                        </Button>
                      </motion.div>
                    )}
                    {nextStep && (
                      <motion.div
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        transition={MT_SPRING_SNAPPY}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => jumpToSection(nextStep.id)}
                          className="h-9 gap-1 rounded-xl border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#09090B] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:hover:border-[#E8262B]"
                        >
                          <span>
                            {isBangla
                              ? `পরবর্তী: ${nextStep.label}`
                              : `Next: ${nextStep.label}`}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </motion.div>
                    )}
                  </>
                ) : (
                  <span className="font-mono-tech text-xs font-semibold text-[#475569] dark:text-zinc-400">
                    {parsedSellingPrice > 0
                      ? formatPrice(parsedSellingPrice, isBangla)
                      : '৳ —'}
                    {discountPercent > 0
                      ? ` (-${formatNumberLocalized(discountPercent, isBangla)}%)`
                      : ''}{' '}
                    •{' '}
                    {isBangla
                      ? `${formatNumberLocalized(totalVariantStock, true)} টি স্টকে`
                      : `${totalVariantStock} in stock`}
                  </span>
                )}
              </div>

              {/* Clean Primary & Cancel Footer Actions (direct programmatic submit for 100% Dialog/WebView reliability) */}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                <MilesTechButton
                  variant="outlined"
                  onClick={handleRequestClose}
                  disabled={isSaving || isUploadingImages}
                >
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </MilesTechButton>
                <MilesTechButton
                  type="button"
                  onClick={() => {
                    void executeSubmit();
                  }}
                  isLoading={isSaving || isUploadingImages}
                  disabled={isUploadingImages}
                  className="sm:min-w-[195px]"
                >
                  {isUploadingImages ? (
                    <span>
                      {isBangla ? 'ছবি আপলোড হচ্ছে...' : 'Uploading Images...'}
                    </span>
                  ) : editingProduct ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {isBangla ? 'পরিবর্তন সংরক্ষণ' : 'Save Changes'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {isBangla
                          ? 'পণ্য লাইভ প্রকাশ করুন'
                          : 'Publish Product Live'}
                      </span>
                    </>
                  )}
                </MilesTechButton>
              </div>
            </div>
          </div>
        }
      >
        <form
          id="miles-product-editor-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void executeSubmit();
          }}
          className="space-y-4"
        >
          {/* Hidden Device Gallery File Inputs (Always Mounted Across All Steps) */}
          <input
            ref={primaryFileInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const files = e.target.files;
              void handleUploadFiles(files, 'primary');
              e.target.value = '';
            }}
          />
          <input
            ref={galleryFileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              const files = e.target.files;
              void handleUploadFiles(files, 'gallery');
              e.target.value = '';
            }}
          />
          <input
            ref={variantFileInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const files = e.target.files;
              const vIdx = pendingVariantUploadIdxRef.current;
              pendingVariantUploadIdxRef.current = null;
              if (vIdx !== null) {
                void handleUploadFiles(files, 'variant', vIdx);
              }
              e.target.value = '';
            }}
          />

          {/* Firestore Write Error Banner */}
          {saveError && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#DC2626]/45 bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] dark:border-[#DC2626]/55 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <div>
                <p className="font-bold text-[#09090B] dark:text-white">
                  {isBangla ? 'ফায়ারস্টোর সংরক্ষণ ত্রুটি' : 'Firestore Save Error'}
                </p>
                <p className="mt-0.5">{saveError}</p>
              </div>
            </div>
          )}

          <AnimatePresence mode={expandAllSections ? 'sync' : 'wait'} initial={false}>
          {/* ================= 1. GALLERY & IMAGE PREVIEW ================= */}
          {isSectionVisible('media') && (
          <motion.section
            key="mt-editor-sec-media"
            id="mt-editor-sec-media"
            {...stepMotionProps('media')}
            onFocusCapture={() => expandAllSections && setActiveSection('media')}
            className="scroll-mt-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 dark:border-white/10 dark:bg-[#0E0E12]"
          >

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                  {isBangla ? 'পণ্যের ছবি ও গ্যালারি' : 'Product Images & Gallery'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {uploadProviderLabel ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
                    <span>
                      {uploadProviderLabel} • {isBangla ? 'সর্বোচ্চ' : 'Max'}{' '}
                      {formatFileSize(MAX_IMAGE_FILE_SIZE_BYTES)}
                    </span>
                  </span>
                ) : (
                  <span className="rounded-full border border-[#DC2626]/35 bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] dark:border-[#DC2626]/40 dark:bg-[#DC2626]/12 dark:text-zinc-200">
                    {isBangla
                      ? 'গ্যালারি আপলোডের জন্য VITE_IMGBB_API_KEY সেট করুন'
                      : 'Set VITE_IMGBB_API_KEY to enable gallery uploads'}
                  </span>
                )}
                <span className="text-xs text-[#475569] dark:text-zinc-400">
                  {isBangla
                    ? `${formatNumberLocalized(allPreviewImages.length, true)}টি ছবি`
                    : `${allPreviewImages.length} image(s)`}
                </span>
              </div>
            </div>

            {uploadBannerError && (
              <div className="mb-3 flex items-start justify-between gap-2 rounded-xl border border-[#DC2626]/45 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B] dark:border-[#DC2626]/50 dark:bg-[#DC2626]/12 dark:text-[#FCA5A5]">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
                  <span>{uploadBannerError}</span>
                </div>
                <button
                  type="button"
                  aria-label={isBangla ? 'আপলোড ত্রুটি বন্ধ করুন' : 'Dismiss upload error'}
                  onClick={() => setUploadBannerError(null)}
                  className="shrink-0 cursor-pointer text-[#64748B] hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Primary Image Drag-Drop Preview + Device Gallery Picker + URL Input */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[128px_1fr]">
              <motion.div
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                transition={MT_SPRING_HOVER}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isPrimaryDragActive) setIsPrimaryDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsPrimaryDragActive(false);
                }}
                onDrop={handlePrimaryDrop}
                onClick={() => {
                  if (!activePrimaryUpload && !primaryImageUrl.trim()) {
                    primaryFileInputRef.current?.click();
                  }
                }}
                className={`relative flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 p-2 transition-colors ${
                  isPrimaryDragActive
                    ? 'border-dashed border-[#DC2626] bg-[#FEF2F2] dark:border-[#E8262B] dark:bg-[#DC2626]/15'
                    : fieldErrors.primaryImageUrl ||
                        brokenImages[primaryImageUrl.trim()]
                      ? 'border-[#DC2626] bg-white dark:bg-[#08080A]'
                      : 'border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]'
                } ${!primaryImageUrl.trim() ? 'cursor-pointer' : ''}`}
              >
                {isPrimaryDragActive ? (
                  <div className="flex flex-col items-center gap-1.5 text-center text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
                    <UploadCloud className="h-6 w-6" />
                    <span>{isBangla ? 'প্রধান ছবি ছাড়ুন' : 'Drop Primary'}</span>
                  </div>
                ) : activePrimaryUpload ? (
                  <>
                    <img
                      src={activePrimaryUpload.previewUrl}
                      alt={isBangla ? 'প্রধান ছবি আপলোড হচ্ছে' : 'Uploading primary preview'}
                      className="h-full w-full object-contain opacity-50"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 px-2 text-center backdrop-blur-[2px]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#DC2626]" />
                      <span className="mt-1 text-xs font-bold text-white">
                        {activePrimaryUpload.stage === 'compressing'
                          ? isBangla
                            ? 'অপ্টিমাইজ...'
                            : 'Optimizing...'
                          : `${formatNumberLocalized(activePrimaryUpload.progress, isBangla)}%`}
                      </span>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full bg-[#DC2626] transition-all"
                          style={{ width: `${activePrimaryUpload.progress}%` }}
                        />
                      </div>
                    </div>
                  </>
                ) : primaryImageUrl.trim() && !brokenImages[primaryImageUrl.trim()] ? (
                  <>
                    <TransparentProductImage
                      src={primaryImageUrl.trim()}
                      alt={isBangla ? 'প্রধান প্রিভিউ' : 'Primary preview'}
                      onLoad={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [primaryImageUrl.trim()]: false,
                        }))
                      }
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [primaryImageUrl.trim()]: true,
                        }))
                      }
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-[#DC2626] px-1.5 py-0.5 text-xs font-bold text-white">
                      {isBangla ? 'প্রধান' : 'Primary'}
                    </span>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-center text-xs text-[#64748B] dark:text-zinc-500">
                    {brokenImages[primaryImageUrl.trim()] ? (
                      <>
                        <ImageOff className="h-5 w-5 text-[#DC2626]" />
                        <span className="font-semibold text-[#DC2626] dark:text-[#F87171]">
                          {isBangla ? 'ছবি লোড হয়নি' : 'Broken URL'}
                        </span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-5 w-5 text-[#94A3B8] dark:text-zinc-500" />
                        <span>
                          {isBangla ? 'ড্রপ বা ক্লিক করুন' : 'Drop or Click'}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </motion.div>

              <div className="min-w-0 space-y-2.5">
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#09090B] dark:text-zinc-200">
                      {isBangla
                        ? 'প্রধান ছবি (imageUrl) *'
                        : 'Primary Image (imageUrl) *'}
                    </label>
                    <motion.div
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      transition={MT_SPRING_SNAPPY}
                    >
                      <Button
                        type="button"
                        size="xs"
                        disabled={Boolean(activePrimaryUpload)}
                        onClick={() => primaryFileInputRef.current?.click()}
                        className="h-8 gap-1.5 rounded-xl border border-[#DC2626] bg-[#DC2626] px-3 text-xs font-bold text-white hover:border-[#B91C1C] hover:bg-[#B91C1C]"
                      >
                        {activePrimaryUpload ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>
                              {activePrimaryUpload.stage === 'compressing'
                                ? isBangla
                                  ? 'অপ্টিমাইজ হচ্ছে...'
                                  : 'Optimizing...'
                                : isBangla
                                  ? `আপলোড ${formatNumberLocalized(activePrimaryUpload.progress, true)}%`
                                  : `Uploading ${activePrimaryUpload.progress}%`}
                            </span>
                          </>
                        ) : (
                          <>
                            <Upload className="h-3.5 w-3.5" />
                            <span>
                              {isBangla
                                ? 'গ্যালারি থেকে নিন'
                                : 'Choose from Gallery'}
                            </span>
                          </>
                        )}
                      </Button>
                    </motion.div>
                  </div>
                  <Input
                    type="text"
                    value={primaryImageUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPrimaryImageUrl(val);
                      setBrokenImages((prev) => ({
                        ...prev,
                        [val.trim()]: false,
                      }));
                      if (fieldErrors.primaryImageUrl) {
                        setFieldErrors((p) => {
                          const next = { ...p };
                          delete next.primaryImageUrl;
                          return next;
                        });
                      }
                    }}
                    placeholder={
                      isBangla
                        ? 'ডিভাইস গ্যালারি থেকে নিন, ড্রপ করুন বা https:// লিংক দিন'
                        : 'Pick from device gallery, drag-drop, or paste https://cdn.example.com/gadget.webp'
                    }
                    className={`h-10 w-full rounded-xl bg-white px-3 text-xs text-[#09090B] placeholder:text-[#64748B] dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] ${
                      fieldErrors.primaryImageUrl
                        ? 'border-[#DC2626] focus-visible:border-[#DC2626]'
                        : 'border-[#E2E8F0] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20 dark:border-white/10 dark:focus-visible:border-[#E8262B]'
                    }`}
                  />
                  {fieldErrors.primaryImageUrl && (
                    <p className="mt-1 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                      {fieldErrors.primaryImageUrl}
                    </p>
                  )}
                </div>

                {/* Add Gallery Photos from Device Gallery OR Paste URLs */}
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#475569] dark:text-zinc-400">
                      {isBangla
                        ? 'গ্যালারি ছবি (galleryUrls)'
                        : 'Gallery Photos (galleryUrls)'}
                    </label>
                    <motion.button
                      type="button"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      transition={MT_SPRING_SNAPPY}
                      onClick={() => galleryFileInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-bold text-[#09090B] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-100 dark:hover:border-[#E8262B] dark:hover:bg-[#1E1E26] dark:hover:text-white"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#E8262B]" />
                      <span>
                        {isBangla
                          ? 'গ্যালারি থেকে ছবি যোগ করুন'
                          : 'Add Gallery Photos from Gallery'}
                      </span>
                    </motion.button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={galleryInput}
                      onChange={(e) => {
                        setGalleryInput(e.target.value);
                        setGalleryInputError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddGalleryUrl();
                        }
                      }}
                      placeholder={
                        isBangla
                          ? 'অথবা গ্যালারির https:// লিংক পেস্ট করুন (কমা দিয়ে)'
                          : 'Or paste gallery https:// URLs (comma-separated)'
                      }
                      className="h-9 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                    />
                    <motion.button
                      type="button"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      transition={MT_SPRING_SNAPPY}
                      onClick={handleAddGalleryUrl}
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#DC2626] bg-[#DC2626] px-3 text-xs font-bold text-white transition hover:border-[#B91C1C] hover:bg-[#B91C1C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isBangla ? 'যোগ করুন' : 'Add'}</span>
                    </motion.button>
                  </div>
                  {galleryInputError && (
                    <p className="mt-1 text-xs text-[#DC2626] dark:text-[#F87171]">
                      {galleryInputError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive Gallery Dropzone & Reorderable Thumbnail Strip */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isGalleryDragActive) setIsGalleryDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsGalleryDragActive(false);
              }}
              onDrop={handleGalleryDrop}
              className={`mt-3.5 rounded-2xl border-2 border-dashed p-3 transition-colors ${
                isGalleryDragActive
                  ? 'border-[#DC2626] bg-[#FEF2F2] dark:border-[#E8262B] dark:bg-[#DC2626]/14'
                  : 'border-[#E2E8F0] bg-white/70 dark:border-white/10 dark:bg-[#08080A]/70'
              }`}
            >
              {allPreviewImages.length === 0 && galleryUploadTasks.length === 0 ? (
                <button
                  type="button"
                  onClick={() => galleryFileInputRef.current?.click()}
                  className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 py-3 text-center text-xs text-[#64748B] transition hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white"
                >
                  <UploadCloud className="h-5 w-5 text-[#DC2626] dark:text-[#E8262B]" />
                  <span className="font-semibold text-[#09090B] dark:text-zinc-200">
                    {isGalleryDragActive
                      ? isBangla
                        ? 'গ্যালারিতে আপলোড করতে ছবি ছাড়ুন'
                        : 'Release to upload gallery photos'
                      : isBangla
                        ? 'একাধিক গ্যালারি ছবি এখানে ড্রপ করুন বা ক্লিক করে নির্বাচন করুন'
                        : 'Drag & drop multiple gallery photos here, or click to browse'}
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-zinc-500">
                    {isBangla
                      ? 'PNG, JPG, WebP • ImgBB-তে স্বয়ংক্রিয়ভাবে অপ্টিমাইজ ও আপলোড হবে'
                      : 'PNG, JPG, WebP • Automatically optimized & uploaded via ImgBB'}
                  </span>
                </button>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-zinc-400">
                    <span>
                      {isGalleryDragActive
                        ? isBangla
                          ? 'আরও গ্যালারি ছবি যোগ করতে এখানে ছাড়ুন'
                          : 'Release to add more gallery images'
                        : isBangla
                          ? 'প্রধান নির্ধারণ, ক্রম বদলানো বা মুছতে নিচের কন্ট্রোল ব্যবহার করুন — আরও ছবি এখানে ড্রপ করুন'
                          : 'Promote to primary, reorder gallery items, or drop more photos here'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {allPreviewImages.map((url, idx) => {
                      const isPrimary = url === primaryImageUrl.trim();
                      const isBroken = Boolean(brokenImages[url]);
                      const galleryIdx = galleryUrls.indexOf(url);
                      const canMoveLeft = !isPrimary && galleryIdx > 0;
                      const canMoveRight =
                        !isPrimary &&
                        galleryIdx !== -1 &&
                        galleryIdx < galleryUrls.length - 1;

                      return (
                        <motion.div
                          key={url}
                          layout={!prefersReducedMotion ? 'position' : undefined}
                          transition={MT_SPRING_SMOOTH}
                          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                          className={`group relative flex w-28 flex-col overflow-hidden rounded-xl border bg-white dark:bg-[#08080A] ${
                            isBroken
                              ? 'border-[#DC2626]'
                              : isPrimary
                                ? 'border-[#DC2626] ring-1 ring-[#DC2626]/40'
                                : 'border-[#E2E8F0] dark:border-white/10'
                          }`}
                        >
                          <div className="relative flex h-20 w-full items-center justify-center p-1.5">
                            {isBroken ? (
                              <div className="flex flex-col items-center text-center text-xs text-[#DC2626] dark:text-[#F87171]">
                                <ImageOff className="h-4 w-4" />
                                <span className="mt-0.5 font-bold">
                                  {isBangla ? 'ভাঙা' : 'Broken'}
                                </span>
                              </div>
                            ) : (
                              <TransparentProductImage
                                src={url}
                                alt={`${isBangla ? 'গ্যালারি' : 'Gallery'} ${idx + 1}`}
                                onError={() =>
                                  setBrokenImages((prev) => ({
                                    ...prev,
                                    [url]: true,
                                  }))
                                }
                                className="h-full w-full object-contain"
                              />
                            )}

                            <button
                              type="button"
                              aria-label={isBangla ? 'ছবি মুছুন' : 'Remove image'}
                              onClick={() => handleRemoveImage(url)}
                              className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#09090B]/85 text-zinc-200 transition hover:bg-[#DC2626] hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-1 border-t border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-1 dark:border-white/10 dark:bg-[#141419]">
                            {isPrimary ? (
                              <span className="inline-flex w-full items-center justify-center gap-1 rounded bg-[#DC2626] px-1.5 py-0.5 text-xs font-bold text-white">
                                <Crown className="h-3 w-3 shrink-0" />
                                <span>{isBangla ? 'প্রধান' : 'Primary'}</span>
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  title={
                                    isBangla
                                      ? 'প্রধান ছবি করুন'
                                      : 'Set as Primary'
                                  }
                                  onClick={() => handlePromoteToPrimary(url)}
                                  className="inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#DC2626] hover:text-white dark:bg-[#08080A] dark:text-zinc-200 dark:hover:bg-[#DC2626] dark:hover:text-white"
                                >
                                  <Crown className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {isBangla ? 'প্রধান' : 'Main'}
                                  </span>
                                </button>
                                {galleryUrls.length > 1 && (
                                  <div className="flex shrink-0 items-center gap-0.5">
                                    <button
                                      type="button"
                                      disabled={!canMoveLeft}
                                      aria-label={
                                        isBangla
                                          ? 'বামে সরান'
                                          : 'Move image left'
                                      }
                                      onClick={() =>
                                        handleReorderGalleryImage(url, 'left')
                                      }
                                      className="flex h-6 w-5 cursor-pointer items-center justify-center rounded text-[#475569] hover:bg-white hover:text-[#09090B] disabled:cursor-default disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-[#08080A] dark:hover:text-white"
                                    >
                                      <ChevronLeft className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!canMoveRight}
                                      aria-label={
                                        isBangla
                                          ? 'ডানে সরান'
                                          : 'Move image right'
                                      }
                                      onClick={() =>
                                        handleReorderGalleryImage(url, 'right')
                                      }
                                      className="flex h-6 w-5 cursor-pointer items-center justify-center rounded text-[#475569] hover:bg-white hover:text-[#09090B] disabled:cursor-default disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-[#08080A] dark:hover:text-white"
                                    >
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}

                    {/* Live Per-Image Upload Progress Tiles */}
                    {galleryUploadTasks.map((task) => (
                      <div
                        key={task.id}
                        title={task.error || task.fileName}
                        className={`relative flex h-28 w-28 flex-col items-center justify-center overflow-hidden rounded-xl border bg-white p-1 dark:bg-[#08080A] ${
                          task.stage === 'error'
                            ? 'border-[#DC2626]'
                            : 'border-[#DC2626]/60'
                        }`}
                      >
                        <img
                          src={task.previewUrl}
                          alt={task.fileName}
                          className="h-full w-full object-contain opacity-45"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 px-2 text-center backdrop-blur-[1px]">
                          {task.stage === 'error' ? (
                            <>
                              <AlertCircle className="h-4 w-4 text-[#DC2626]" />
                              <span className="mt-1 text-xs font-bold text-[#FCA5A5]">
                                {isBangla ? 'ব্যর্থ' : 'Failed'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin text-[#DC2626]" />
                              <span className="mt-1 text-xs font-bold text-white">
                                {task.stage === 'compressing'
                                  ? isBangla
                                    ? 'অপ্টিমাইজ'
                                    : 'Optimizing'
                                  : `${formatNumberLocalized(task.progress, isBangla)}%`}
                              </span>
                              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                                <div
                                  className="h-full bg-[#DC2626] transition-all"
                                  style={{ width: `${task.progress}%` }}
                                />
                              </div>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label={
                            isBangla
                              ? 'আপলোড বাতিল করুন'
                              : 'Cancel or remove upload'
                          }
                          onClick={() => dismissUploadTask(task.id)}
                          className="absolute top-1 right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/85 text-zinc-200 hover:bg-[#DC2626] hover:text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.section>
          )}

          {/* ================= 2. IDENTITY, SKU & LIVE PRICING PREVIEW ================= */}
          {isSectionVisible('identity') && (
          <motion.section
            key="mt-editor-sec-identity"
            id="mt-editor-sec-identity"
            {...stepMotionProps('identity')}
            onFocusCapture={() => expandAllSections && setActiveSection('identity')}
            className="scroll-mt-3 space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 dark:border-white/10 dark:bg-[#0E0E12]"
          >
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
              <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                {isBangla
                  ? 'পণ্যের পরিচিতি ও লাইভ মূল্য'
                  : 'Product Identity & Live Pricing'}
              </h3>
            </div>

            {duplicateCheck.isDuplicate && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/45 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] dark:border-[#DC2626]/55 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <div>
                  <p className="font-bold text-[#09090B] dark:text-white">
                    {isBangla
                      ? 'ডুপ্লিকেট পণ্য সতর্কতা (সুরক্ষা সক্রিয়)'
                      : 'Duplicate Product Blocked'}
                  </p>
                  <p className="mt-0.5">
                    {isBangla
                      ? `"${duplicateCheck.matchedTitle}" ইতিমধ্যেই ক্যাটালগে আছে। নতুন ডুপ্লিকেট তৈরি না করে বিদ্যমান পণ্যটি এডিট করুন।`
                      : `"${duplicateCheck.matchedTitle}" already exists in live Firestore. Edit the existing item instead of creating a duplicate.`}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-medium text-[#09090B] dark:text-zinc-200">
                  {isBangla
                    ? 'পণ্যের নাম (ইংরেজি) *'
                    : 'Product Title (English) *'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((p) => {
                        const next = { ...p };
                        delete next.title;
                        return next;
                      });
                    }
                  }}
                  placeholder="Miles Pro TWS Earbuds ANC"
                  className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] ${
                    fieldErrors.title
                      ? 'border-[#DC2626]'
                      : 'border-[#E2E8F0] focus:border-[#DC2626] dark:border-white/10 dark:focus:border-[#E8262B]'
                  }`}
                />
                {fieldErrors.title && (
                  <p className="mt-1 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla ? 'ক্যাটাগরি' : 'Category'}
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isBangla ? cat.nameBn : cat.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla ? 'ব্র্যান্ড' : 'Brand'}
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Miles TECH"
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                />
              </div>
            </div>

            {/* Secondary Bangla Title & Auto-SKU Disclosure */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]">
              <button
                type="button"
                onClick={() => setShowBanglaAndSku((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#18181B] transition hover:text-[#09090B] dark:text-zinc-300 dark:hover:text-white"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span>
                    {isBangla
                      ? 'বাংলা নাম ও প্রোডাক্ট SKU'
                      : 'Bangla Title & Product SKU'}
                  </span>
                  <span className="font-mono-tech rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-xs text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
                    {sku || 'AUTO-SKU'}
                  </span>
                  {titleBn.trim() && (
                    <span className="rounded border border-[#DC2626]/35 bg-[#FEF2F2] px-1.5 py-0.5 text-xs font-semibold text-[#991B1B] dark:border-[#DC2626]/40 dark:bg-[#DC2626]/14 dark:text-zinc-100">
                      {isBangla ? 'বাংলা যুক্ত' : 'BN set'}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#64748B] transition-transform dark:text-zinc-500 ${
                    showBanglaAndSku ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatedCollapse open={showBanglaAndSku}>
                <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] p-3.5 sm:grid-cols-2 dark:border-white/10">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                      {isBangla
                        ? 'নাম (বাংলা — ঐচ্ছিক)'
                        : 'Title (Bangla — Optional)'}
                    </label>
                    <input
                      type="text"
                      value={titleBn}
                      onChange={(e) => setTitleBn(e.target.value)}
                      placeholder="মাইলস প্রো টিডব্লিউএস ইয়ারবাড"
                      className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                      {isBangla
                        ? 'প্রোডাক্ট SKU (অটো)'
                        : 'Product SKU (Auto)'}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={sku}
                        onChange={(e) => setSku(e.target.value.toUpperCase())}
                        placeholder="MT-AUD-001"
                        className="font-mono-tech h-10 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs uppercase text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                      />
                      <button
                        type="button"
                        title={isBangla ? 'নতুন SKU তৈরি করুন' : 'Regenerate SKU'}
                        onClick={() => {
                          const nextSku = generateProductSku(
                            brand,
                            categoryId,
                            title || 'Gadget'
                          );
                          setSku(nextSku);
                          setVariants((prev) =>
                            prev.map((v, idx) => ({
                              ...v,
                              sku: generateVariantSku(nextSku, v.name, idx),
                            }))
                          );
                        }}
                        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:text-white"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                      {isBangla
                        ? 'সোর্স আইডি / তাওবাও কী (ডুপ্লিকেট প্রতিরোধ)'
                        : 'Source Key / Taobao ID (Anti-Duplicate Identifier)'}
                    </label>
                    <input
                      type="text"
                      value={sourceKey}
                      onChange={(e) => setSourceKey(e.target.value)}
                      placeholder="taobao:784512390123"
                      className="font-mono-tech h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                    />
                  </div>
                </div>
              </AnimatedCollapse>
            </div>

            {/* Admin Cost & Customer Pricing Grid (Min Cost, Main Price, Max Price, MRP) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla
                    ? 'সর্বনিম্ন / ক্রয় খরচ (৳)'
                    : 'Min Price / Cost (৳)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="1450"
                  className="font-mono-tech h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#09090B] dark:text-zinc-200">
                  {isBangla
                    ? 'মূল বিক্রয় মূল্য (৳) *'
                    : 'Main Price (৳ BDT) *'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={sellingPrice}
                  onChange={(e) => {
                    setSellingPrice(e.target.value);
                    if (fieldErrors.sellingPrice) {
                      setFieldErrors((p) => {
                        const next = { ...p };
                        delete next.sellingPrice;
                        return next;
                      });
                    }
                  }}
                  placeholder="2490"
                  className={`font-mono-tech h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] ${
                    fieldErrors.sellingPrice
                      ? 'border-[#DC2626]'
                      : 'border-[#E2E8F0] focus:border-[#DC2626] dark:border-white/10 dark:focus:border-[#E8262B]'
                  }`}
                />
                {fieldErrors.sellingPrice && (
                  <p className="mt-1 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                    {fieldErrors.sellingPrice}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla
                    ? 'সর্বোচ্চ বিক্রয় মূল্য (৳)'
                    : 'Max Price (Customer ৳)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder={sellingPrice || '2690'}
                  className="font-mono-tech h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla
                    ? 'পূর্বের / MRP (৳ ঐচ্ছিক)'
                    : 'Original / MRP (৳)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={originalPrice}
                  onChange={(e) => {
                    setOriginalPrice(e.target.value);
                    if (fieldErrors.originalPrice) {
                      setFieldErrors((p) => {
                        const next = { ...p };
                        delete next.originalPrice;
                        return next;
                      });
                    }
                  }}
                  placeholder="3200"
                  className={`font-mono-tech h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#09090B] placeholder:text-[#64748B] outline-none dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] ${
                    fieldErrors.originalPrice
                      ? 'border-[#DC2626]'
                      : 'border-[#E2E8F0] focus:border-[#DC2626] dark:border-white/10 dark:focus:border-[#E8262B]'
                  }`}
                />
                {fieldErrors.originalPrice && (
                  <p className="mt-1 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                    {fieldErrors.originalPrice}
                  </p>
                )}
              </div>
            </div>

            {/* Admin-Only Live Pricing, Customer Price & Profit Preview Banner */}
            {customerFinalPrice > 0 && (
              <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 dark:border-white/10 dark:bg-[#141419]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-xs font-semibold tracking-wide text-[#475569] dark:text-zinc-400">
                      {isBangla
                        ? 'ক্রেতা দেখবেন (সর্বোচ্চ মূল্য):'
                        : 'Customer View (Highest Price):'}
                    </span>
                    <span className="font-mono-tech text-lg font-extrabold text-[#09090B] dark:text-white">
                      {formatPrice(customerFinalPrice, isBangla)}
                    </span>
                    {parsedOriginalPrice > customerFinalPrice && (
                      <span className="font-mono-tech text-xs text-[#64748B] line-through dark:text-zinc-500">
                        {formatPrice(parsedOriginalPrice, isBangla)}
                      </span>
                    )}
                  </div>

                  {discountPercent > 0 ? (
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#DC2626] px-2 py-0.5 text-xs font-extrabold text-white">
                        {formatNumberLocalized(discountPercent, isBangla)}%{' '}
                        {isBangla ? 'ছাড়' : 'OFF'}
                      </span>
                      <span className="text-xs font-semibold text-[#475569] dark:text-zinc-300">
                        {isBangla
                          ? `সাশ্রয় ${formatPrice(savingsAmount, true)}`
                          : `Customer saves ${formatPrice(savingsAmount)}`}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-[#64748B] dark:text-zinc-500">
                      {isBangla ? 'কোনো ছাড় সক্রিয় নেই' : 'No active discount'}
                    </span>
                  )}
                </div>

                {/* Admin-Only Cost & Exact Profit Breakdown */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-2.5 text-xs dark:border-white/10">
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-medium text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                    {isBangla ? 'সর্বনিম্ন খরচ:' : 'Min Cost:'}{' '}
                    <strong className="font-mono-tech text-[#09090B] dark:text-white">
                      {adminPricing.minPrice != null
                        ? formatPrice(adminPricing.minPrice, isBangla)
                        : '—'}
                    </strong>
                  </span>
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-medium text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                    {isBangla ? 'মূল মূল্য:' : 'Main:'}{' '}
                    <strong className="font-mono-tech text-[#09090B] dark:text-white">
                      {formatPrice(adminPricing.mainPrice, isBangla)}
                    </strong>
                  </span>
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-medium text-[#475569] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-300">
                    {isBangla ? 'সর্বোচ্চ মূল্য:' : 'Max:'}{' '}
                    <strong className="font-mono-tech text-[#09090B] dark:text-white">
                      {formatPrice(adminPricing.maxPrice, isBangla)}
                    </strong>
                  </span>
                  {adminPricing.hasCostData && adminPricing.profitAmount != null && (
                    <span
                      className={`rounded-md border px-2 py-1 font-bold ${
                        adminPricing.profitAmount >= 0
                          ? 'border-[#DC2626]/35 bg-[#FEF2F2] text-[#991B1B] dark:border-[#E8262B]/45 dark:bg-[#DC2626]/16 dark:text-white'
                          : 'border-[#DC2626] bg-[#DC2626] text-white'
                      }`}
                    >
                      {isBangla ? 'লাভ:' : 'Profit:'}{' '}
                      <span className="font-mono-tech">
                        {adminPricing.profitAmount >= 0 ? '+' : ''}
                        {formatPrice(adminPricing.profitAmount, isBangla)} (
                        {formatNumberLocalized(
                          adminPricing.profitPercent ?? 0,
                          isBangla
                        )}
                        %)
                      </span>
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Storefront Visibility Toggles */}
            <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
              {[
                {
                  key: 'inStock',
                  label:
                    totalVariantStock > 0
                      ? isBangla
                        ? 'স্টকে আছে'
                        : 'In Stock'
                      : isBangla
                        ? 'স্টক শেষ'
                        : 'Out of Stock',
                  checked: inStock && totalVariantStock > 0,
                  disabled: totalVariantStock === 0,
                  onChange: setInStock,
                },
                {
                  key: 'flashSale',
                  label: isBangla ? 'ফ্ল্যাশ সেল' : 'Flash Sale',
                  checked: isFlashSale,
                  disabled: false,
                  onChange: setIsFlashSale,
                },
                {
                  key: 'bestSeller',
                  label: isBangla ? 'বেস্ট সেলার' : 'Best Seller',
                  checked: isBestSeller,
                  disabled: false,
                  onChange: setIsBestSeller,
                },
                {
                  key: 'newArrival',
                  label: isBangla ? 'নতুন এসেছে' : 'New Arrival',
                  checked: isNewArrival,
                  disabled: false,
                  onChange: setIsNewArrival,
                },
              ].map((toggle) => (
                <motion.button
                  key={toggle.key}
                  type="button"
                  whileTap={
                    prefersReducedMotion || toggle.disabled
                      ? undefined
                      : { scale: 0.97 }
                  }
                  transition={MT_SPRING_SNAPPY}
                  disabled={toggle.disabled}
                  onClick={() => toggle.onChange(!toggle.checked)}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    toggle.checked
                      ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B]/75 dark:bg-[#DC2626]/18 dark:text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#08080A] dark:text-zinc-400 dark:hover:border-white/25 dark:hover:text-zinc-200'
                  }`}
                >
                  <span>{toggle.label}</span>
                  <span
                    className={`h-2 w-2 rounded-full transition-colors ${
                      toggle.checked
                        ? 'bg-white dark:bg-[#E8262B]'
                        : 'bg-[#CBD5E1] dark:bg-zinc-600'
                    }`}
                  />
                </motion.button>
              ))}
            </div>
          </motion.section>
          )}

          {/* ================= 3. ADVANCED VARIANTS MANAGER ================= */}
          {isSectionVisible('variants') && (
          <motion.section
            key="mt-editor-sec-variants"
            id="mt-editor-sec-variants"
            {...stepMotionProps('variants')}
            onFocusCapture={() => expandAllSections && setActiveSection('variants')}
            className="scroll-mt-3 space-y-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 dark:border-white/10 dark:bg-[#0E0E12]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                  {isBangla
                    ? 'অ্যাডভান্সড ভ্যারিয়েন্ট ম্যানেজার'
                    : 'Advanced Variants Manager'}
                </h3>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    totalVariantStock > 0
                      ? 'border-[#E2E8F0] bg-white text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-200'
                      : 'border-[#DC2626]/45 bg-[#FEF2F2] text-[#991B1B] dark:border-[#DC2626]/50 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5]'
                  }`}
                >
                  {isBangla
                    ? `মোট স্টক: ${formatNumberLocalized(totalVariantStock, true)} টি`
                    : `Total Stock: ${totalVariantStock} units`}
                </span>
              </div>

              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                transition={MT_SPRING_SNAPPY}
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    createEditableVariant(sku, prev.length),
                  ])
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#DC2626] bg-[#DC2626] px-3 py-1.5 text-xs font-bold text-white transition hover:border-[#B91C1C] hover:bg-[#B91C1C]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isBangla ? 'ভ্যারিয়েন্ট যোগ করুন' : 'Add Variant'}</span>
              </motion.button>
            </div>

            {fieldErrors.variants && (
              <p className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                {fieldErrors.variants}
              </p>
            )}

            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {variants.map((v, idx) => {
                  const finalVariantPrice = computeVariantFinalPrice(
                    parsedSellingPrice,
                    v.priceMode === 'override' ? Number(v.overridePrice) : null,
                    v.priceMode === 'offset' ? Number(v.priceOffset) : null
                  );
                  const variantImgBroken = Boolean(
                    v.imageUrl.trim() && brokenImages[v.imageUrl.trim()]
                  );

                  return (
                    <motion.div
                      key={v.variantId}
                      layout={!prefersReducedMotion ? 'position' : undefined}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.97, transition: { duration: 0.16, ease: MT_EASE_OUT } }
                      }
                      transition={MT_SPRING_SMOOTH}
                      className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-white/10 dark:bg-[#08080A]"
                    >
                    {/* Row 1: Color Swatch, Variant Name, Final Price, Remove */}
                    <div className="flex flex-wrap items-center gap-2">
                      {v.variantType === 'Color' && (
                        <input
                          type="color"
                          value={v.colorHex}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, colorHex: e.target.value }
                                  : item
                              )
                            )
                          }
                          title={isBangla ? 'রঙ নির্বাচন' : 'Color swatch'}
                          className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[#E2E8F0] bg-transparent p-0.5 dark:border-white/10"
                        />
                      )}

                      <input
                        type="text"
                        value={v.name}
                        onChange={(e) => {
                          const newName = e.target.value;
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    name: newName,
                                    sku: generateVariantSku(sku, newName, i),
                                  }
                                : item
                            )
                          );
                        }}
                        placeholder={
                          isBangla
                            ? 'যেমন: Space Black / 20,000mAh / Pro Edition'
                            : 'e.g. Space Black / 20,000mAh / Pro Edition'
                        }
                        className="h-9 min-w-[160px] flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                      />

                      <span className="font-mono-tech rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-bold text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-white">
                        {formatPrice(finalVariantPrice, isBangla)}
                      </span>

                      {variants.length > 1 && (
                        <button
                          type="button"
                          aria-label={
                            isBangla ? 'ভ্যারিয়েন্ট মুছুন' : 'Remove variant'
                          }
                          onClick={() =>
                            setVariants((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:bg-[#DC2626]/18 dark:hover:text-[#E8262B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Row 2: Clean 3-Control Row — Pricing Mode, Stock Qty, Compact Options Toggle */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_130px_auto]">
                      <div className="flex items-center gap-2">
                        <select
                          value={v.priceMode}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      priceMode: e.target
                                        .value as VariantPriceMode,
                                    }
                                  : item
                              )
                            )
                          }
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:focus:border-[#E8262B]"
                        >
                          <option value="base">
                            {isBangla
                              ? `মূল দাম (${formatPrice(parsedSellingPrice, true)})`
                              : `Base Price (${formatPrice(parsedSellingPrice)})`}
                          </option>
                          <option value="override">
                            {isBangla ? 'নির্দিষ্ট দাম (৳)' : 'Override Price (৳)'}
                          </option>
                          <option value="offset">
                            {isBangla ? 'দামের পার্থক্য (±৳)' : 'Price Offset (±৳)'}
                          </option>
                        </select>

                        {v.priceMode === 'override' && (
                          <input
                            type="number"
                            min={1}
                            value={v.overridePrice}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, overridePrice: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder={isBangla ? 'নির্দিষ্ট ৳' : 'Override ৳'}
                            className="font-mono-tech h-9 w-28 shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                          />
                        )}
                        {v.priceMode === 'offset' && (
                          <input
                            type="number"
                            value={v.priceOffset}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, priceOffset: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder="+300 / -200"
                            className="font-mono-tech h-9 w-28 shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                          />
                        )}
                      </div>

                      <div className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 focus-within:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:focus-within:border-[#E8262B]">
                        <span className="text-xs font-medium text-[#64748B] dark:text-zinc-500">
                          {isBangla ? 'স্টক' : 'Stock'}
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={v.stockQuantity}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, stockQuantity: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="0"
                          className="font-mono-tech w-full min-w-0 bg-transparent text-right text-xs font-semibold text-[#09090B] placeholder:text-[#64748B] outline-none dark:text-white dark:placeholder:text-[#71717A]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedVariantIds((prev) => ({
                            ...prev,
                            [v.variantId]: !prev[v.variantId],
                          }))
                        }
                        className="inline-flex h-9 cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#475569] transition hover:border-[#CBD5E1] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
                      >
                        <SlidersHorizontal className="h-3 w-3 shrink-0" />
                        <span>
                          {v.imageUrl.trim() || v.specs.trim()
                            ? isBangla
                              ? 'বিস্তারিত •'
                              : 'Details •'
                            : isBangla
                              ? 'SKU / ছবি'
                              : 'SKU / Photo'}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                            expandedVariantIds[v.variantId] ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {/* Optional Advanced Variant Fields (Type, SKU, Note & Variant Photo) */}
                    <AnimatedCollapse
                      open={Boolean(expandedVariantIds[v.variantId])}
                    >
                      <div className="grid grid-cols-1 gap-2 border-t border-[#E2E8F0] pt-2.5 sm:grid-cols-2 dark:border-white/10">
                        <div className="flex gap-2">
                          <select
                            value={v.variantType}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        variantType: e.target
                                          .value as VariantType,
                                      }
                                    : item
                                )
                              )
                            }
                            className="h-9 w-28 shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:focus:border-[#E8262B]"
                          >
                            {VARIANT_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={v.sku}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, sku: e.target.value.toUpperCase() }
                                    : item
                                )
                              )
                            }
                            placeholder={isBangla ? 'ভ্যারিয়েন্ট SKU' : 'Variant SKU'}
                            className="font-mono-tech h-9 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs uppercase text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                          />
                        </div>

                        <input
                          type="text"
                          value={v.specs}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, specs: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={
                            isBangla
                              ? 'ঐচ্ছিক নোট (যেমন: Titanium Strap / 20,000mAh)'
                              : 'Optional note (e.g. Titanium Strap / 20,000mAh)'
                          }
                          className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                        />

                        <div className="flex items-center gap-2 sm:col-span-2">
                          <input
                            type="text"
                            value={v.imageUrl}
                            onChange={(e) => {
                              const nextUrl = e.target.value;
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, imageUrl: nextUrl } : item
                                )
                              );
                              setBrokenImages((prev) => ({
                                ...prev,
                                [nextUrl.trim()]: false,
                              }));
                            }}
                            placeholder={
                              isBangla
                                ? 'ভ্যারিয়েন্ট ছবির URL'
                                : 'Variant photo URL'
                            }
                            className={`h-9 min-w-0 flex-1 rounded-lg border bg-[#F8FAFC] px-2.5 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] ${
                              variantImgBroken
                                ? 'border-[#DC2626]'
                                : 'border-[#E2E8F0] focus:border-[#DC2626] dark:border-white/10 dark:focus:border-[#E8262B]'
                            }`}
                          />
                          <button
                            type="button"
                            title={
                              isBangla
                                ? 'গ্যালারি থেকে ভ্যারিয়েন্ট ছবি আপলোড করুন'
                                : 'Upload Variant Photo from Gallery'
                            }
                            onClick={() => {
                              pendingVariantUploadIdxRef.current = idx;
                              variantFileInputRef.current?.click();
                            }}
                            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:bg-[#DC2626]/20 dark:hover:text-white"
                          >
                            {uploadTasks.some(
                              (t) =>
                                t.target === 'variant' &&
                                t.variantIndex === idx &&
                                t.stage !== 'error'
                            ) ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DC2626]" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {v.imageUrl.trim() && (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1 dark:border-white/10 dark:bg-[#0E0E12]">
                              {variantImgBroken ? (
                                <ImageOff className="h-4 w-4 text-[#DC2626]" />
                              ) : (
                                <TransparentProductImage
                                  src={v.imageUrl.trim()}
                                  alt={v.name}
                                  onError={() =>
                                    setBrokenImages((prev) => ({
                                      ...prev,
                                      [v.imageUrl.trim()]: true,
                                    }))
                                  }
                                  className="h-full w-full object-contain"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </AnimatedCollapse>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.section>
          )}

          {/* ================= 4. GADGET SPECS & SEARCH METADATA ================= */}
          {isSectionVisible('specs') && (
          <motion.section
            key="mt-editor-sec-specs"
            id="mt-editor-sec-specs"
            {...stepMotionProps('specs')}
            onFocusCapture={() => expandAllSections && setActiveSection('specs')}
            className="scroll-mt-3 space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 dark:border-white/10 dark:bg-[#0E0E12]"
          >
            <GadgetSpecsBuilder
              categoryId={categoryId}
              rows={specRows}
              onChange={setSpecRows}
              isBangla={isBangla}
            />

            {/* Collapsible Normalized Search Keywords & Custom Tags */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]">
              <button
                type="button"
                onClick={() => setShowSearchKeywords((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Search className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                  <span className="text-xs font-bold tracking-wide text-[#09090B] dark:text-zinc-100">
                    {isBangla
                      ? 'সার্চ কীওয়ার্ড ও কাস্টম ট্যাগ'
                      : 'Search Keywords & Custom Tags'}
                  </span>
                  <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300">
                    {isBangla
                      ? `${formatNumberLocalized(generatedKeywords.length, true)}টি অটো-ইনডেক্সড`
                      : `${generatedKeywords.length} auto-indexed`}
                    {customKeywords.length > 0
                      ? isBangla
                        ? ` • ${formatNumberLocalized(customKeywords.length, true)}টি কাস্টম`
                        : ` • ${customKeywords.length} custom`
                      : ''}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-[#64748B] transition-transform dark:text-zinc-500 ${
                    showSearchKeywords ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatedCollapse open={showSearchKeywords}>
                <div className="space-y-2.5 border-t border-[#E2E8F0] p-3.5 dark:border-white/10">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomKeyword();
                        }
                      }}
                      placeholder={
                        isBangla
                          ? 'কাস্টম সার্চ ট্যাগ লিখুন (যেমন tws, anc, powerbank, ইয়ারবাড)'
                          : 'Add custom search tag (e.g. tws, gaming, anc, ইয়ারবাড)'
                      }
                      className="h-9 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomKeyword}
                      className="h-9 shrink-0 cursor-pointer rounded-xl border border-[#DC2626] bg-[#DC2626] px-3 text-xs font-bold text-white transition hover:border-[#B91C1C] hover:bg-[#B91C1C]"
                    >
                      {isBangla ? '+ ট্যাগ' : '+ Tag'}
                    </button>
                  </div>

                  {customKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {customKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/40 bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] dark:border-[#DC2626]/55 dark:bg-[#DC2626]/16 dark:text-zinc-100"
                        >
                          {kw}
                          <button
                            type="button"
                            onClick={() =>
                              setCustomKeywords((prev) =>
                                prev.filter((x) => x !== kw)
                              )
                            }
                            className="cursor-pointer opacity-75 hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {generatedKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {generatedKeywords.slice(0, 14).map((kw) => (
                        <span
                          key={kw}
                          className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs text-[#475569] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400"
                        >
                          #{kw}
                        </span>
                      ))}
                      {generatedKeywords.length > 14 && (
                        <span className="px-1 py-0.5 text-xs text-[#64748B] dark:text-zinc-500">
                          +{formatNumberLocalized(generatedKeywords.length - 14, isBangla)}{' '}
                          {isBangla ? 'আরও' : 'more'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </AnimatedCollapse>
            </div>
          </motion.section>
          )}

          {/* ================= 5. WARRANTY, DELIVERY & DESCRIPTIONS ================= */}
          {isSectionVisible('details') && (
          <motion.section
            key="mt-editor-sec-details"
            id="mt-editor-sec-details"
            {...stepMotionProps('details')}
            onFocusCapture={() => expandAllSections && setActiveSection('details')}
            className="scroll-mt-3 space-y-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 dark:border-white/10 dark:bg-[#0E0E12]"
          >
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
              <h3 className="text-xs font-bold text-[#09090B] dark:text-white">
                {isBangla
                  ? 'ওয়ারেন্টি, ডেলিভারি ও দ্বিভাষিক বিবরণ'
                  : 'Warranty, Delivery & Bilingual Descriptions'}
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla ? 'ওয়ারেন্টি' : 'Warranty'}
                </label>
                <input
                  type="text"
                  value={warranty}
                  onChange={(e) => setWarranty(e.target.value)}
                  placeholder="6 Months Official Warranty"
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                  {isBangla ? 'আনুমানিক ডেলিভারি সময়' : 'Est. Delivery Days'}
                </label>
                <input
                  type="text"
                  value={estimatedDeliveryDays}
                  onChange={(e) => setEstimatedDeliveryDays(e.target.value)}
                  placeholder="2-3 Days"
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569] dark:text-zinc-400">
                {isBangla ? 'বিবরণ (ইংরেজি)' : 'Description (English)'}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isBangla
                    ? 'অডিও পারফরম্যান্স, AMOLED ডিসপ্লে, ব্যাটারি ব্যাকআপ ও চার্জিং স্পিড লিখুন...'
                    : 'Highlight acoustic performance, AMOLED display, battery endurance, charging speed...'
                }
                className="w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
              />
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]">
              <button
                type="button"
                onClick={() => setShowBanglaDesc((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#18181B] transition hover:text-[#09090B] dark:text-zinc-300 dark:hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <span>
                    {isBangla
                      ? 'বিবরণ (বাংলা — ঐচ্ছিক)'
                      : 'Description (Bangla — Optional)'}
                  </span>
                  {descriptionBn.trim() && (
                    <span className="rounded border border-[#DC2626]/35 bg-[#FEF2F2] px-1.5 py-0.5 text-xs font-semibold text-[#991B1B] dark:border-[#DC2626]/40 dark:bg-[#DC2626]/14 dark:text-zinc-100">
                      {isBangla ? 'যুক্ত' : 'Added'}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#64748B] transition-transform dark:text-zinc-500 ${
                    showBanglaDesc ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatedCollapse open={showBanglaDesc}>
                <div className="border-t border-[#E2E8F0] p-3 dark:border-white/10">
                  <textarea
                    rows={2}
                    value={descriptionBn}
                    onChange={(e) => setDescriptionBn(e.target.value)}
                    placeholder="বাংলায় পণ্যের বিস্তারিত বিবরণ..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#09090B] placeholder:text-[#64748B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:placeholder:text-[#71717A] dark:focus:border-[#E8262B]"
                  />
                </div>
              </AnimatedCollapse>
            </div>
          </motion.section>
          )}
          </AnimatePresence>
        </form>
      </GlassModal>

      {/* Unsaved Changes Protection Modal */}
      <GlassModal
        open={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        variant="dialog"
        title={
          isBangla ? 'অসংরক্ষিত পরিবর্তন বাতিল করবেন?' : 'Discard Unsaved Changes?'
        }
      >
        <p className="text-sm text-[#475569] dark:text-zinc-400">
          {isBangla
            ? 'এই প্রোডাক্ট ফর্মে আপনার অসংরক্ষিত পরিবর্তন রয়েছে। এখন বন্ধ করলে পরিবর্তনগুলো মুছে যাবে।'
            : 'You have unsaved edits in this product form. Closing now will discard your changes.'}
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <MilesTechButton
            variant="outlined"
            onClick={() => setShowDiscardConfirm(false)}
          >
            {isBangla ? 'সম্পাদনা চালিয়ে যান' : 'Keep Editing'}
          </MilesTechButton>
          <MilesTechButton
            onClick={() => {
              setShowDiscardConfirm(false);
              onClose();
            }}
          >
            {isBangla ? 'পরিবর্তন বাতিল করুন' : 'Discard Changes'}
          </MilesTechButton>
        </div>
      </GlassModal>
    </>
  );
};
