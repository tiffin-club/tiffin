/**
 * When the person last looked at the Lounge, on this device (owner 2026-12-20, living pages): a Lounge work whose data changed
 * since then breathes, one slow cycle at a time, and the rest stay still. A first visit has nothing to compare, so nothing breathes.
 */
export const LOOKED = 'tiffin.lounge.looked';
export const lookedOf = (raw: string | null): number => { const n = Number(raw); return Number.isFinite(n) && n > 0 ? n : Number.POSITIVE_INFINITY; };
