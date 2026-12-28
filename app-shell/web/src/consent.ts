/*
 * What a person let a page have of the phone, page by page. A yes is for the page as it was when they said it: a new version
 * asks again. A yes to where they are is kept on this device; any other yes, and every no, lasts till the app is closed.
 * All they let have stands in Settings (Permissions.tsx), and is taken back there too.
 */
export type Asked = 'near' | 'exact' | 'camera' | 'mic';
/** The page that asks: `v` is the version its frame plays; without one nothing is kept past the app. */
export type Who = { id: string; v: string | null; /** What it is called and looks like, for the list of what was let. */ as?: As | undefined };
export type As = { title: string; color: string; cover?: string | undefined };
type Kept = Record<string, { v: string; yes: string[]; as?: As }>;
export type Given = { who: Who; of: Asked };

const ALL: readonly Asked[] = ['mic', 'camera', 'near', 'exact'];
const KEPT: readonly string[] = ['near', 'exact'], KEY = 'tiffin.may', SAID = new Map<string, boolean>(), SEEN = new Map<string, Who>();

export interface Answers { said(who: Who, of: Asked): boolean | undefined; say(who: Who, of: Asked, yes: boolean): void; /** All that was let, a line for each work and thing. */ given(): Given[] }
export function answers(store: () => Pick<Storage, 'getItem' | 'setItem'>, said: Map<string, boolean> = SAID, seen: Map<string, Who> = SEEN): Answers {
  const read = (): Kept => { try { const k: unknown = JSON.parse(store().getItem(KEY) ?? '{}'); return k && typeof k === 'object' ? k as Kept : {}; } catch { return {}; } };
  const name = (who: Who, of: string): string => `${who.id}@${who.v ?? ''}:${of}`;
  const one = (who: Who, of: string): boolean | undefined => {
    const now = said.get(name(who, of)); if (now !== undefined) return now;
    const kept = read()[who.id];
    return who.v !== null && kept?.v === who.v && Array.isArray(kept.yes) && kept.yes.includes(of) ? true : undefined;
  };
  return {
    // Whoever may know the very spot may know the part of town.
    said: (who, of) => (of === 'near' && one(who, 'exact') ? true : one(who, of)),
    say(who, of, yes) {
      // A no to one is a no to what holds it too: the spot is not told where the part of town may not be.
      const all = !yes && of === 'near' ? ['near', 'exact'] : [of];
      for (const x of all) said.set(name(who, x), yes);
      seen.set(`${who.id}@${who.v ?? ''}`, who);
      if (who.v === null) return;
      const kept = read(), was = kept[who.id], had = (was?.v === who.v && Array.isArray(was.yes) ? was.yes : []).filter((x) => !all.includes(x));
      const now = yes && KEPT.includes(of) ? [...had, of] : had;
      if (now.length) kept[who.id] = { v: who.v, yes: now, ...(who.as ?? was?.as ? { as: (who.as ?? was?.as)! } : {}) }; else delete kept[who.id];
      try { store().setItem(KEY, JSON.stringify(kept)); } catch { /* kept till the app is closed */ }
    },
    given() {
      const all = new Map<string, Who>(seen);
      for (const [id, k] of Object.entries(read())) if (k && typeof k.v === 'string' && !all.has(`${id}@${k.v}`)) all.set(`${id}@${k.v}`, { id, v: k.v, ...(k.as && typeof k.as.title === 'string' ? { as: k.as } : {}) });
      return [...all.values()].flatMap((who) => ALL.filter((of) => one(who, of)).map((of) => ({ who, of })));
    },
  };
}

/** Whether what they say to their works may be made into text: said once, before the microphone is first on for it, and kept on this device. */
const VOICE = 'tiffin.voice';
export const voiceMay = (): boolean => { try { return localStorage.getItem(VOICE) === '1'; } catch { return voiceNow; } };
export const voiceSay = (yes: boolean): void => { voiceNow = yes; try { if (yes) localStorage.setItem(VOICE, '1'); else localStorage.removeItem(VOICE); } catch { /* kept till the app is closed */ } };
let voiceNow = false;

/** What the phone itself has said to tiffin, where the browser tells: known before anything is asked, for the question says whether another comes after it. */
type Of = 'camera' | 'microphone' | 'geolocation';
const PHONE: Partial<Record<Of, string>> = {}, OF: Record<Asked, Of> = { camera: 'camera', mic: 'microphone', near: 'geolocation', exact: 'geolocation' };
export function watchPhone(): void {
  for (const name of ['camera', 'microphone', 'geolocation'] as const) void (async () => { const p = await (navigator as unknown as { permissions: { query(of: { name: string }): Promise<{ state: string; onchange: (() => void) | null }> } }).permissions.query({ name }); PHONE[name] = p.state; p.onchange = () => { PHONE[name] = p.state; }; })().catch(() => undefined);
}
export const phoneSays = (of: Asked): string | undefined => PHONE[OF[of]];
