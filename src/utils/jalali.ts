// Jalali (Solar Hijri) calendar & 24-hour Persian formatting utilities using standard Intl API

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatNumberFa(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(Math.round(value));
}

export function formatDecimalFa(value: number, digits = 1): string {
  return new Intl.NumberFormat('fa-IR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatJalaliDate(
  dateInput: Date | string,
  options?: { includeWeekday?: boolean; showGregorian?: boolean }
): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);

  const jalaliFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    weekday: options?.includeWeekday ? 'long' : undefined,
    year: 'numeric',
    month: options?.includeWeekday ? 'long' : '2-digit',
    day: options?.includeWeekday ? 'numeric' : '2-digit',
  });

  const jalaliStr = jalaliFormatter.format(date);

  if (options?.showGregorian) {
    const greg = date.toISOString().slice(0, 10);
    return `${jalaliStr} (${greg})`;
  }

  return jalaliStr;
}

export function formatTime24(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatShortTime24(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function calculateMinutesBetween(startHHMM: string, endHHMM: string): number {
  const [sh, sm] = startHHMM.split(':').map(Number);
  const [eh, em] = endHHMM.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return diff;
}
