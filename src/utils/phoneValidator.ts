/**
 * Bangladeshi mobile phone validator & normalizer.
 * Valid telecom operator codes: 013, 014, 015, 016, 017, 018, 019.
 * Exact parity with Android `PhoneNumberValidator.kt`.
 */
const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

export function isValidBdPhone(phone: string | null | undefined): boolean {
  if (!phone || !phone.trim()) return false;
  const sanitized = phone.replace(/[\s-]/g, '');
  return BD_PHONE_REGEX.test(sanitized);
}

export function toE164BdPhone(phone: string): string {
  const digitsOnly = phone.replace(/[^0-9]/g, '');
  if (digitsOnly.startsWith('8801')) return `+${digitsOnly}`;
  if (digitsOnly.startsWith('01')) return `+88${digitsOnly}`;
  return `+880${digitsOnly}`;
}

export function toDisplayBdPhone(phone: string): string {
  const sanitized = toE164BdPhone(phone).replace(/^\+88/, '');
  if (sanitized.length === 11) {
    return `${sanitized.slice(0, 5)}-${sanitized.slice(5)}`;
  }
  return phone;
}

export function maskAccountNumber(accountNumber: string): string {
  if (accountNumber.length >= 11) {
    return `${accountNumber.slice(0, 3)} **** ${accountNumber.slice(-4)}`;
  }
  return accountNumber;
}

export function formatAccountNumber(accountNumber: string): string {
  if (accountNumber.length === 11) {
    return `${accountNumber.slice(0, 5)}-${accountNumber.slice(5)}`;
  }
  return accountNumber;
}
