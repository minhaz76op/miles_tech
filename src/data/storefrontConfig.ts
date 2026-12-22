import type { Category, FlashSale } from '../types/models';

const DAY_MS = 86_400_000;

/**
 * Strict 4-Category Compact Gadget Taxonomy shared between Miles TECH Web & Android (`com.milestech.app`):
 * 1) Wireless Earbuds
 * 2) Smart Glasses
 * 3) Smartwatches
 * 4) Power Banks
 *
 * All products, banners, flash sales, orders, and reviews stream live from Cloud Firestore
 * (`miles-tech-123`) — zero hardcoded or demo products anywhere.
 */
export const STORE_CATEGORIES: Category[] = [
  {
    id: 'audio',
    nameEn: 'Wireless Earbuds',
    nameBn: 'ওয়্যারলেস ইয়ারবাড',
    iconUrl: '/assets/landing/cat-earbuds.webp',
    displayOrder: 1,
  },
  {
    id: 'smartglasses',
    nameEn: 'Smart Glasses',
    nameBn: 'স্মার্ট গ্লাস',
    iconUrl: '/assets/landing/cat-smartglasses.webp',
    displayOrder: 2,
  },
  {
    id: 'wearables',
    nameEn: 'Smartwatches',
    nameBn: 'স্মার্টওয়াচ',
    iconUrl: '/assets/landing/cat-smartwatches.webp',
    displayOrder: 3,
  },
  {
    id: 'powerbanks',
    nameEn: 'Power Banks',
    nameBn: 'পাওয়ার ব্যাংক',
    iconUrl: '/assets/landing/cat-powerbanks.webp',
    displayOrder: 4,
  },
];

export const CORE_CATEGORY_IDS = new Set(STORE_CATEGORIES.map((c) => c.id));

export function createDefaultFlashSale(): FlashSale {
  return {
    id: 'flash_sale_current',
    title: 'Flash Sale Deals',
    titleBn: 'ফ্ল্যাশ সেল অফার',
    endTimestamp: Date.now() + DAY_MS,
    discountDescription: 'Up to 50% OFF',
  };
}
