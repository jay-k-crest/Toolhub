import { Temporal } from "@js-temporal/polyfill";

/**
 * Converters & Date Difference Calculators Logic
 */

// 1. Time Zone Converter
export function convertTimeZone(
  dateTimeStr: string, // "YYYY-MM-DDTHH:MM"
  fromZone: string,
  toZone: string
): string {
  if (!dateTimeStr) return "Please select date and time";
  try {
    const local = Temporal.PlainDateTime.from(dateTimeStr);
    const source = local.toZonedDateTime(fromZone, { disambiguation: "reject" });
    return new Intl.DateTimeFormat("en-US", {
      timeZone: toZone,
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
      timeZoneName: "short",
    }).format(source.epochMilliseconds);
  } catch {
    return "Enter a valid, unambiguous date and time in the selected zones.";
  }
}

export function toCalendarDate(value: Date | string): Temporal.PlainDate {
  return typeof value === "string"
    ? Temporal.PlainDate.from(value)
    : Temporal.PlainDate.from({ year: value.getFullYear(), month: value.getMonth() + 1, day: value.getDate() });
}

// 2. Date Difference
export interface DateDiffResult {
  days: number;
  weeks: number;
  months: number;
  years: number;
  breakdown: string;
}

export function calculateDateDifference(first: Date | string, second: Date | string): DateDiffResult {
  try {
    const a = toCalendarDate(first);
    const b = toCalendarDate(second);
    const [start, end] = Temporal.PlainDate.compare(a, b) <= 0 ? [a, b] : [b, a];
    const days = start.until(end).days;
    const calendar = start.until(end, { largestUnit: "years" });
    return {
      days,
      weeks: Number((days / 7).toFixed(1)),
      months: Number((days / 30.437).toFixed(1)),
      years: Number((days / 365.25).toFixed(1)),
      breakdown: `${calendar.years} year(s), ${calendar.months} month(s), ${calendar.days} day(s)`,
    };
  } catch {
    return { days: 0, weeks: 0, months: 0, years: 0, breakdown: "Select valid calendar dates." };
  }
}

// 3. Number to Words (Supports International & Indian Numbering)
export function numberToWords(num: number, isIndianSystem: boolean = false): string {
  if (!Number.isSafeInteger(num)) return "Enter a whole number in the safe integer range.";
  if (num === 0) return "Zero";
  if (num < 0) return "Minus " + numberToWords(Math.abs(num), isIndianSystem);

  const units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", 
                 "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const helper = (n: number): string => {
    if (n < 20) return units[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + units[n % 10] : "");
    if (n < 1000) return units[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " and " + helper(n % 100) : "");
    return "";
  };

  if (isIndianSystem) {
    // Indian: Thousand, Lakh, Crore
    // Groups: Crores (10,00,00,000), Lakhs (1,00,000), Thousands (1,000), Hundreds (100)
    let temp = Math.floor(num);
    let result = "";

    const crore = Math.floor(temp / 10000000);
    temp %= 10000000;

    const lakh = Math.floor(temp / 100000);
    temp %= 100000;

    const thousand = Math.floor(temp / 1000);
    temp %= 1000;

    if (crore > 0) {
      result += numberToWords(crore, true) + " Crore ";
    }
    if (lakh > 0) {
      result += helper(lakh) + " Lakh ";
    }
    if (thousand > 0) {
      result += helper(thousand) + " Thousand ";
    }
    if (temp > 0) {
      result += helper(temp);
    }
    return result.trim();
  } else {
    // International: Million, Billion
    const magnitude = [
      [1e15, "Quadrillion"], [1e12, "Trillion"], [1e9, "Billion"],
      [1e6, "Million"], [1e3, "Thousand"],
    ] as const;
    const parts = [];
    for (const [factor, name] of magnitude) {
      const group = Math.floor(num / factor);
      if (group) parts.push(`${helper(group)} ${name}`);
      num %= factor;
    }
    if (num) parts.push(helper(num));
    return parts.join(" ");


  }
}

// 4. Roman Numeral Converter
export function integerToRoman(num: number): string {
  if (num < 1 || num > 3999) return "OutOfRange (1-3999)";
  const val = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const syb = ["M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"];
  let roman = "";
  for (let i = 0; i < val.length; i++) {
    while (num >= val[i]) {
      roman += syb[i];
      num -= val[i];
    }
  }
  return roman;
}

export function romanToInteger(roman: string): number {
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let sum = 0;
  const str = roman.trim().toUpperCase();
  for (let i = 0; i < str.length; i++) {
    const current = map[str[i]];
    const next = map[str[i + 1]];
    if (current === undefined) return 0; // Invalid char
    if (next && current < next) {
      sum += (next - current);
      i++; // Skip next
    } else {
      sum += current;
    }
  }
  return integerToRoman(sum) === str ? sum : 0;
}

// 5. Data Storage Converter
export const dataStorageUnits = [
  { value: "bit", label: "Bits (b)", bits: 1 },
  { value: "byte", label: "Bytes (B)", bits: 8 },
  { value: "kb", label: "Kilobytes (KB)", bits: 8 * 1000 },
  { value: "mb", label: "Megabytes (MB)", bits: 8 * 1000 * 1000 },
  { value: "gb", label: "Gigabytes (GB)", bits: 8 * 1000 * 1000 * 1000 },
  { value: "tb", label: "Terabytes (TB)", bits: 8 * 1000 * 1000 * 1000 * 1000 },
  { value: "pb", label: "Petabytes (PB)", bits: 8 * 1000 * 1000 * 1000 * 1000 * 1000 },
  // Binary prefixes (base-2)
  { value: "kib", label: "Kibibytes (KiB)", bits: 8 * 1024 },
  { value: "mib", label: "Mebibytes (MiB)", bits: 8 * 1024 * 1024 },
  { value: "gib", label: "Gibibytes (GiB)", bits: 8 * 1024 * 1024 * 1024 },
  { value: "tib", label: "Tebibytes (TiB)", bits: 8 * 1024 * 1024 * 1024 * 1024 },
];

export function convertDataStorage(value: number, from: string, to: string): number {
  if (isNaN(value)) return 0;
  const fCfg = dataStorageUnits.find(u => u.value === from);
  const tCfg = dataStorageUnits.find(u => u.value === to);
  if (!fCfg || !tCfg) return 0;
  
  const totalBits = value * fCfg.bits;
  return totalBits / tCfg.bits;
}

// 6. Speed Converter
export const speedUnits = [
  { value: "kmh", label: "Kilometers per hour (km/h)", mps: 1 / 3.6 },
  { value: "mph", label: "Miles per hour (mph)", mps: 0.44704 },
  { value: "mps", label: "Meters per second (m/s)", mps: 1 },
  { value: "knot", label: "Knots (kt)", mps: 0.514444 },
];

export function convertSpeed(value: number, from: string, to: string): number {
  if (isNaN(value)) return 0;
  const fCfg = speedUnits.find(u => u.value === from);
  const tCfg = speedUnits.find(u => u.value === to);
  if (!fCfg || !tCfg) return 0;

  const mpsVal = value * fCfg.mps;
  return mpsVal / tCfg.mps;
}
