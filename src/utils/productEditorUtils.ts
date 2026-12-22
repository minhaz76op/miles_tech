import type { ProductVariant, VariantType } from '../types/models';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'this',
  'that',
  'your',
  'pro',
]);

/**
 * Calculates integer discount percentage (0..99) when originalPrice > sellingPrice.
 */
export function calculateDiscountPercent(
  sellingPrice: number,
  originalPrice?: number | null
): number {
  if (
    !Number.isFinite(sellingPrice) ||
    sellingPrice <= 0 ||
    !originalPrice ||
    !Number.isFinite(originalPrice) ||
    originalPrice <= sellingPrice
  ) {
    return 0;
  }
  return Math.min(
    99,
    Math.round(((originalPrice - sellingPrice) / originalPrice) * 100)
  );
}

/**
 * Generates a clean Miles TECH SKU (e.g., MT-AUD-PRO-4821).
 */
export function generateProductSku(
  brand: string,
  categoryId: string,
  title: string,
  suffix?: string
): string {
  const cleanPart = (val: string, len: number, fallback: string) => {
    const alnum = val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return (alnum.slice(0, len) || fallback).padEnd(Math.min(len, 2), 'X');
  };
  const brandCode = cleanPart(brand || 'MT', 2, 'MT');
  const catCode = cleanPart(categoryId || 'GEN', 3, 'GEN');
  const titleWords = title
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const titleCode = cleanPart(
    titleWords.length > 1 ? titleWords[1] : titleWords[0] || 'PRD',
    3,
    'PRD'
  );
  const code =
    suffix ??
    Math.floor(1000 + Math.random() * 9000)
      .toString()
      .slice(0, 4);
  return `${brandCode}-${catCode}-${titleCode}-${code}`;
}

/**
 * Generates a variant SKU derived from product SKU and variant name.
 */
export function generateVariantSku(
  productSku: string,
  variantName: string,
  index: number
): string {
  const base = productSku.trim().toUpperCase() || 'MT-PRD';
  const vPart =
    variantName
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || `V${index + 1}`;
  return `${base}-${vPart}`;
}

/**
 * Normalizes and deduplicates search keywords across title, brand, category, SKU,
 * variants, specs, and custom tags for fast Firestore/client search.
 */
export function buildSearchKeywords(input: {
  title: string;
  titleBn?: string;
  brand: string;
  categoryId: string;
  categoryName: string;
  sku?: string;
  variants?: Pick<ProductVariant, 'name' | 'variantType' | 'specs' | 'sku'>[];
  specifications?: Record<string, string>;
  customKeywords?: string[];
}): string[] {
  const tokens = new Set<string>();

  const addText = (text?: string) => {
    if (!text) return;
    const cleaned = text.trim().toLowerCase();
    if (!cleaned) return;
    // Add full phrase if short and meaningful
    if (cleaned.length >= 2 && cleaned.length <= 40) {
      tokens.add(cleaned);
    }
    // Split words (supports Latin + Bengali Unicode)
    const parts = cleaned.split(/[\s,/|()[\]{}:;+_-]+/);
    for (const p of parts) {
      const token = p.trim();
      if (token.length >= 2 && !STOP_WORDS.has(token)) {
        tokens.add(token);
      }
    }
  };

  addText(input.title);
  addText(input.titleBn);
  addText(input.brand);
  addText(input.categoryId);
  addText(input.categoryName);
  if (input.sku?.trim()) tokens.add(input.sku.trim().toLowerCase());

  input.variants?.forEach((v) => {
    addText(v.name);
    addText(v.variantType);
    addText(v.specs);
    if (v.sku?.trim()) tokens.add(v.sku.trim().toLowerCase());
  });

  if (input.specifications) {
    Object.entries(input.specifications).forEach(([k, v]) => {
      addText(k);
      addText(v);
    });
  }

  input.customKeywords?.forEach((kw) => addText(kw));

  return Array.from(tokens).slice(0, 45);
}

/**
 * Validates whether an image URL is a safe http(s) URL or local relative asset path.
 */
export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/')) {
    return trimmed.length > 2 && !/\s/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function computeVariantFinalPrice(
  basePrice: number,
  overridePrice?: number | null,
  priceOffset?: number | null
): number {
  if (
    overridePrice != null &&
    Number.isFinite(overridePrice) &&
    overridePrice > 0
  ) {
    return Math.round(overridePrice);
  }
  const offset = Number.isFinite(priceOffset ?? 0) ? Number(priceOffset ?? 0) : 0;
  return Math.max(1, Math.round(basePrice + offset));
}

export function normalizeVariantType(raw: unknown): VariantType {
  const v = String(raw ?? 'Color').trim().toLowerCase();
  if (v === 'edition') return 'Edition';
  if (v === 'storage') return 'Storage';
  if (v === 'other') return 'Other';
  return 'Color';
}
