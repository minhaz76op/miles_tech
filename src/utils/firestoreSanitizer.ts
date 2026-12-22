import type { Address } from '../types/models';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively strips `undefined` and `NaN` values across plain objects and arrays
 * before any Firestore `setDoc`, `updateDoc`, or `addDoc` write, while preserving
 * Firestore `FieldValue` sentinels (such as `serverTimestamp()` and `arrayUnion()`),
 * `Date`, `Timestamp`, `null`, and primitives untouched.
 */
export function sanitizeFirestoreData<T>(value: T): T {
  if (value === undefined) {
    return value;
  }

  if (typeof value === 'number' && Number.isNaN(value)) {
    return undefined as unknown as T;
  }

  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) => sanitizeFirestoreData(item))
      .filter(
        (item) =>
          item !== undefined && !(typeof item === 'number' && Number.isNaN(item))
      );
    return cleaned as unknown as T;
  }

  if (isPlainRecord(value)) {
    const cleanedObj: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined) continue;
      if (typeof entry === 'number' && Number.isNaN(entry)) continue;
      const sanitizedEntry = sanitizeFirestoreData(entry);
      if (sanitizedEntry !== undefined) {
        cleanedObj[key] = sanitizedEntry;
      }
    }
    return cleanedObj as T;
  }

  return value;
}

/**
 * Ensures an Address document (`shippingAddress` on `orders/...` or `users/.../addresses/...`)
 * never contains `undefined` fields (specifically guaranteeing `landmark: string`).
 */
export function normalizeAddressForFirestore(addr: Address): Address {
  return sanitizeFirestoreData({
    id: String(addr.id ?? '').trim(),
    fullName: String(addr.fullName ?? '').trim(),
    phoneNumber: String(addr.phoneNumber ?? '').trim(),
    division: String(addr.division ?? 'Dhaka').trim() || 'Dhaka',
    district: String(addr.district ?? 'Dhaka').trim() || 'Dhaka',
    upazilaThana: String(addr.upazilaThana ?? '').trim(),
    streetAddress: String(addr.streetAddress ?? '').trim(),
    landmark: typeof addr.landmark === 'string' ? addr.landmark.trim() : '',
    label:
      addr.label === 'Office' || addr.label === 'Other' ? addr.label : 'Home',
    isDefault: Boolean(addr.isDefault),
    ...(addr.userAdded !== undefined ? { userAdded: Boolean(addr.userAdded) } : {}),
  });
}
