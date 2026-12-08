/*
 * Who may make an account, ported from Campsite (worker/age.ts). tiffin has no way for a parent to consent, so the
 * youngest it takes is the age at which a person may agree for themself where they are: 13 in the United States and
 * most of the world (COPPA), each country's age of digital consent in the EU/EEA and the UK (GDPR art. 8, 13 to 16),
 * 14 in Korea. The country is the request's (Cloudflare). The table wants a counsel's check before launch in Europe.
 *
 * Asked once on a device, as a birth date on wheels. The date is not kept: only whether this device passed, or that
 * it did not (for a year, so the answer cannot just be tried again).
 */
const EUROPE: Readonly<Record<string, number>> = {
  AT: 14, BE: 13, BG: 14, HR: 16, CY: 14, CZ: 15, DK: 13, EE: 13, FI: 13, FR: 15, DE: 16, GR: 15, HU: 16, IE: 16, IT: 14,
  LV: 13, LT: 14, LU: 16, MT: 13, NL: 16, PL: 16, PT: 13, RO: 16, SK: 16, SI: 15, ES: 14, SE: 13,
  IS: 13, LI: 16, NO: 13, GB: 13,
};
const OTHER: Readonly<Record<string, number>> = { KR: 14 };

export function minAge(country: string): number {
  const c = country.toUpperCase();
  if (c in EUROPE) return EUROPE[c]!;
  if (c === 'EU') return 16;
  return OTHER[c] ?? 13;
}

export interface Born { readonly year: number; readonly month?: number; readonly day?: number }

/** Old enough on this day. Without a real month and day, as if this year's birthday has not come yet. */
export function oldEnough({ year, month, day }: Born, country: string, now = new Date()): boolean {
  if (!Number.isInteger(year) || year < 1900 || year > now.getUTCFullYear()) return false;
  const real = Number.isInteger(month) && Number.isInteger(day) && month! >= 1 && month! <= 12 && new Date(Date.UTC(year, month! - 1, day!)).getUTCDate() === day;
  const had = real && (now.getUTCMonth() + 1 > month! || (now.getUTCMonth() + 1 === month! && now.getUTCDate() >= day!));
  return now.getUTCFullYear() - year - (had ? 0 : 1) >= minAge(country);
}

export const countryOf = (request: Request): string => String((request as Request & { cf?: { country?: unknown } }).cf?.country ?? '').toUpperCase();
