import type { Address, UserPaymentMethod } from '../types/models';

const LEGACY_DUMMY_PAYMENT_NUMBERS = new Set(['01712345678', '01812345678']);
const LEGACY_DUMMY_PAYMENT_IDS = new Set([
  'pm_1',
  'pm_2',
  'pm_default_1',
  'pm_default_2',
]);
const LEGACY_DUMMY_ADDRESS_IDS = new Set([
  'addr_1',
  'addr_default',
  'addr_default_1',
]);

export function normalizePaymentDigits(accountNumber: string): string {
  return String(accountNumber || '').replace(/[^0-9]/g, '');
}

/**
 * Identifies previously seeded dummy payment numbers (01712-345678 / 01812-345678)
 * unless explicitly saved by the user (`userAdded === true`).
 */
export function isLegacyDummyPaymentMethod(method: UserPaymentMethod): boolean {
  if (method.userAdded === true) return false;
  const digits = normalizePaymentDigits(method.accountNumber);
  return (
    LEGACY_DUMMY_PAYMENT_NUMBERS.has(digits) ||
    LEGACY_DUMMY_PAYMENT_IDS.has(method.id)
  );
}

/**
 * Identifies previously seeded dummy addresses ("Rahim Ahmed", "01712345678",
 * "House 14, Road 27, Dhanmondi, Dhaka") unless explicitly added by the user.
 */
export function isLegacyDummyAddress(address: Address): boolean {
  if (address.userAdded === true) return false;
  const name = address.fullName.trim().toLowerCase();
  const digits = normalizePaymentDigits(address.phoneNumber);
  const street = address.streetAddress.trim().toLowerCase();
  const upazila = address.upazilaThana.trim().toLowerCase();

  if (LEGACY_DUMMY_ADDRESS_IDS.has(address.id)) return true;
  if (name === 'rahim ahmed') return true;
  if (LEGACY_DUMMY_PAYMENT_NUMBERS.has(digits)) return true;
  if (
    street.includes('house 14') &&
    (street.includes('road 27') ||
      street.includes('dhanmondi') ||
      upazila.includes('dhanmondi'))
  ) {
    return true;
  }
  return false;
}

/**
 * Filters out legacy dummy/placeholder addresses and deduplicates by ID.
 */
export function sanitizeAddresses(addresses: unknown): Address[] {
  if (!Array.isArray(addresses)) return [];
  const seen = new Set<string>();
  const cleaned: Address[] = [];

  for (const raw of addresses) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<Address>;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
    const fullName =
      typeof item.fullName === 'string' ? item.fullName.trim() : '';
    const phoneNumber =
      typeof item.phoneNumber === 'string' ? item.phoneNumber.trim() : '';
    const streetAddress =
      typeof item.streetAddress === 'string' ? item.streetAddress.trim() : '';

    if (!id || !fullName || !phoneNumber || !streetAddress || seen.has(id)) {
      continue;
    }

    const normalized: Address = {
      id,
      fullName,
      phoneNumber,
      division: typeof item.division === 'string' && item.division.trim() ? item.division.trim() : 'Dhaka',
      district: typeof item.district === 'string' && item.district.trim() ? item.district.trim() : 'Dhaka',
      upazilaThana: typeof item.upazilaThana === 'string' ? item.upazilaThana.trim() : '',
      streetAddress,
      ...(typeof item.landmark === 'string' && item.landmark.trim()
        ? { landmark: item.landmark.trim() }
        : {}),
      label:
        item.label === 'Office' || item.label === 'Other' ? item.label : 'Home',
      isDefault: Boolean(item.isDefault),
      ...(item.userAdded === true ? { userAdded: true } : {}),
    };

    if (isLegacyDummyAddress(normalized)) continue;

    seen.add(id);
    cleaned.push(normalized);
  }

  return cleaned;
}

/**
 * Filters out legacy dummy/placeholder payment accounts, deduplicates by ID,
 * and guarantees valid normalized account numbers.
 */
export function sanitizePaymentMethods(
  methods: unknown
): UserPaymentMethod[] {
  if (!Array.isArray(methods)) return [];
  const seen = new Set<string>();
  const cleaned: UserPaymentMethod[] = [];

  for (const raw of methods) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<UserPaymentMethod>;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
    const digits = normalizePaymentDigits(item.accountNumber ?? '');
    if (!id || digits.length < 11 || seen.has(id)) continue;

    const normalized: UserPaymentMethod = {
      id,
      provider: item.provider === 'NAGAD' ? 'NAGAD' : 'BKASH',
      accountNumber: digits,
      accountType: item.accountType === 'AGENT' ? 'AGENT' : 'PERSONAL',
      isDefault: Boolean(item.isDefault),
      createdAtMillis: Number(item.createdAtMillis ?? Date.now()) || Date.now(),
      ...(item.userAdded === true ? { userAdded: true } : {}),
    };

    if (isLegacyDummyPaymentMethod(normalized)) continue;

    seen.add(id);
    cleaned.push(normalized);
  }

  return cleaned;
}

/**
 * Deduplicates wishlist product IDs and optionally prunes any stale/deleted IDs
 * that no longer exist in the live Firestore `products` catalog.
 */
export function sanitizeWishlistIds(
  rawIds: unknown,
  validLiveProductIds?: Set<string>
): string[] {
  if (!Array.isArray(rawIds)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of rawIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (!id || seen.has(id)) continue;
    if (validLiveProductIds && !validLiveProductIds.has(id)) continue;
    seen.add(id);
    cleaned.push(id);
  }

  return cleaned;
}

export const DEFAULT_ACCESSORY_SUGGESTIONS: string[] = [
  'Wireless Earbuds',
  'ANC',
  'Smart Glasses',
  'Smartwatches',
  'Power Banks',
];

const STALE_SUGGESTION_PATTERN =
  /\b(headphone|headphones|65w\s*charger|charger|chargers|power\s*&\s*cables|cables|smart\s*home|gaming\s*gear|cameras?|drones?|pc\s*&\s*accessories|smartphone|laptop|tablet)\b/i;

/**
 * Purges stale legacy search suggestion chips (`Headphones`, `65W Charger`, etc.)
 * from cached `localStorage` and guarantees clean accessory suggestions matching
 * our 4 compact gadget categories.
 */
export function sanitizeRecentSearches(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_ACCESSORY_SUGGESTIONS];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (STALE_SUGGESTION_PATTERN.test(trimmed)) continue;
    const norm = trimmed.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    cleaned.push(trimmed);
  }

  return cleaned.length > 0 ? cleaned.slice(0, 8) : [...DEFAULT_ACCESSORY_SUGGESTIONS];
}
