// تبدیل تاریخ شمسی و میلادی (الگوریتم استاندارد jalaali-js) برای فرم‌های وب

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

export function gregorianToJalali(
  gy: number,
  gm: number,
  gd: number
): [number, number, number] {
  const gDaysInMonth = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    div(gy2 + 3, 4) -
    div(gy2 + 99, 100) +
    div(gy2 + 399, 400) +
    gd +
    gDaysInMonth[gm - 1];
  let jy = -1595 + 33 * div(days, 12053);
  days %= 12053;
  jy += 4 * div(days, 1461);
  days %= 1461;
  if (days > 365) {
    jy += div(days - 1, 365);
    days = (days - 1) % 365;
  }
  let jm: number;
  let jd: number;
  if (days < 186) {
    jm = 1 + div(days, 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + div(days - 186, 30);
    jd = 1 + ((days - 186) % 30);
  }
  return [jy, jm, jd];
}

export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number
): [number, number, number] {
  const jy2 = jy + 1595;
  let days =
    -355668 +
    365 * jy2 +
    div(jy2, 33) * 8 +
    div((jy2 % 33) + 3, 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * div(days, 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * div(--days, 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * div(days, 1461);
  days %= 1461;
  if (days > 365) {
    gy += div(days - 1, 365);
    days = (days - 1) % 365;
  }
  const gd = days + 1;
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const salA = [
    0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
  ];
  let gm = 0;
  let day = gd;
  for (gm = 0; gm < 13 && day > salA[gm]; gm++) day -= salA[gm];
  return [gy, gm, day];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "2026-04-06" یا ISO datetime → "1405/01/17"؛ اگر ورودی قبلاً شمسی باشد همان را برمی‌گرداند. */
export function isoToJalali(value: string | null | undefined): string {
  if (!value) return "";
  const raw = String(value).trim();
  const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return raw; // احتمالاً از قبل شمسی است (YYYY/MM/DD)
  const [jy, jm, jd] = gregorianToJalali(
    Number(m[1]),
    Number(m[2]),
    Number(m[3])
  );
  return `${jy}/${pad2(jm)}/${pad2(jd)}`;
}

/**
 * ورودی کاربر را به تاریخ میلادی ISO (YYYY-MM-DD) برای API تبدیل می‌کند.
 * ورودی‌های قابل قبول: YYYY/MM/DD (شمسی)، YYYY-MM-DD (میلادی) و ISO datetime.
 * در صورت نامعتبر بودن null برمی‌گرداند.
 */
export function toApiDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(raw)) {
    const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return null;
    return `${m[1]}-${pad2(Number(m[2]))}-${pad2(Number(m[3]))}`;
  }

  const jm = raw.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!jm) return null;
  const jy = Number(jm[1]);
  const month = Number(jm[2]);
  const day = Number(jm[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const [gy, gm, gd] = jalaliToGregorian(jy, month, day);
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}
