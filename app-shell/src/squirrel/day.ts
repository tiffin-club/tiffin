/** The squirrel's day is Asia/Seoul's (spec D1), apart from spend's UTC day (src/page/bundle.ts). */
const SEOUL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const seoulDay = (ms: number): string => SEOUL.format(new Date(ms));
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

/** An item's time as the person's clock read it: ISO with its offset, or ms. Not before 2020, not more than ten minutes ahead. */
export function capturedOf(v: unknown, now = Date.now()): number | null {
  const ms = typeof v === 'number' ? v : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? Date.parse(v) : NaN;
  return Number.isFinite(ms) && ms >= Date.UTC(2020, 0, 1) && ms <= now + 600_000 ? Math.round(ms) : null;
}

/** An instant in Seoul's clock, for labels: "2026-12-20T20:41:02+09:00". */
export function seoulIso(ms: number): string {
  const d = new Date(ms + 9 * 3600_000).toISOString().slice(0, 19);
  return d + '+09:00';
}

export async function sha256(bytes: Uint8Array | string): Promise<string> {
  const b = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (x) => x.toString(16).padStart(2, '0')).join('');
}

const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** A new id: a prefix and 16 random letters and digits. */
export function idOf(prefix: string): string {
  const r = crypto.getRandomValues(new Uint8Array(16));
  return prefix + Array.from(r, (x) => ABC[x % 36]).join('');
}
