const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;

export function toPersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/[0-9]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 48])
    .replace(/[\u0660-\u0669]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 0x0660]);
}

export function hasLatinOrArabicDigits(value: string): boolean {
  return /[0-9\u0660-\u0669]/.test(value);
}
