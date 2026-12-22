const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

const usNumberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

/**
 * Converts ASCII digits in a string into Bengali numeral equivalents.
 * Exact parity with Android `PriceFormatter.toBanglaNumerals`.
 */
export function toBanglaNumerals(input: string | number): string {
  const str = String(input);
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      out += BANGLA_DIGITS[code - 48];
    } else {
      out += str[i];
    }
  }
  return out;
}

/**
 * Formats integer amount in BDT (e.g. 2490 -> "৳ 2,490" or "৳ ২,৪৯০").
 */
export function formatPrice(amount: number, inBangla = false): string {
  const formatted = `৳ ${usNumberFormatter.format(Math.round(amount))}`;
  return inBangla ? toBanglaNumerals(formatted) : formatted;
}

export function formatNumberLocalized(num: number | string, inBangla = false): string {
  return inBangla ? toBanglaNumerals(num) : String(num);
}

export function formatDateTime(millis: number): string {
  const d = new Date(millis);
  return d.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDateTime(millis: number): string {
  const d = new Date(millis);
  return d.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatOrderIdDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}
