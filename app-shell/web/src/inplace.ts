/*
 * M1 (UI/UX review 12-21, Kiwon approved D6): the Lounge plays in place. The card on screen runs its page live; the
 * next two down are loaded and held (owner 12-23), and on a wide stage the one before too, so it is there, drawn, as the turn begins;
 * every other card stays a poster. A page drawn crossfades over its poster. Focus (a slow press through the shield) is unchanged: there the page is touched. DOM-free.
 */

/** The work two down: loaded and held after the next, so a second turn right behind the first plays at once too (owner 12-23). */
export const AFTER = 1.25;

/** The work just above the one on screen: held as the next two are, after them, where the stage has room for it (liveOf's `reach`). */
export const BEHIND = 1.5;

/** How far a card is from the screen: 0 on it, 1 next down and AFTER the one under it (loaded, held), BEHIND the one before it, 2 and more poster only. */
export function stagedOf(parent: number, rel: number, way: 'down' | 'across'): number {
  if (rel === 0) return parent;
  return parent + (way === 'across' ? 2 : rel === 1 ? 1 : rel === 2 ? AFTER : BEHIND);
}

/** How far pages are held: a phone keeps the next two, a tablet or a computer the one before too, so a way back loads nothing (owner 12-23). */
export const reachOf = (wide: boolean): number => (wide ? BEHIND : AFTER);

/**
 * How long a page held and never played yet runs after it says it drew, before it is paused: 'ready' comes two frames in
 * (bridge.client.js), when a 3D page may have drawn nothing, and paused there it would stand empty as it comes in. A cover is shot at 1.5 s.
 */
export const WARM_MS = 1200;

/**
 * What a card runs: its page playing, its page loaded and held, or its poster alone (far, or reduced motion). Covered (Focus,
 * a sheet, the curtain, Mine) the card on screen and the next are held where they are, never sent back to the poster: the
 * scene stays as it stood and goes on when uncovered (owner 12-21: a sheet over the Lounge made it jump to the poster).
 */
export function liveOf(staged: number, quiet: boolean, still: boolean, reach = 1): 'live' | 'held' | null {
  if (still || staged > reach) return null;
  return staged === 0 && !quiet ? 'live' : 'held';
}

/** A page heavier than this is loaded ahead only as the very next one, and only while no more than one other such is up: until then its card stands as its picture. */
export const HEAVY = 5_000_000;
const heavy = new Set<object>(), weighed = new Set<() => void>();
/** A heavy page is up in a frame, or gone from it. */
export function weighs(card: object, up: boolean): void { if (heavy.has(card) === up) return; if (up) heavy.add(card); else heavy.delete(card); for (const f of weighed) f(); }
export const onWeighed = (f: () => void): (() => void) => { weighed.add(f); return () => { weighed.delete(f); }; };
/** One more heavy page may come up beside the screen: two are never passed, as a turn from one to another holds. */
export const roomNow = (): boolean => heavy.size < 2;
const bare = new Set<object>();
/** The work on the screen has nothing of its own to show yet: no heavy one begins beside it, however long it takes. */
export function bares(card: object, on: boolean): void { if (bare.has(card) === on) return; if (on) bare.add(card); else bare.delete(card); for (const f of weighed) f(); }
export const bareNow = (): boolean => bare.size > 0;
const wanting = new Set<object>();
/** The very next one is heavy and finds no room, though the work on the screen stands: the heavy one behind it gives its place. */
export function wants(card: object, on: boolean): void { if (wanting.has(card) === on) return; if (on) wanting.add(card); else wanting.delete(card); for (const f of weighed) f(); }
export const wantedNow = (): boolean => wanting.size > 0;

/** A page has loaded and still does not say it stands: after this long it holds nothing back any more. */
export const GIVES_WAY_MS = 4000;

/**
 * How far from the screen a page may begin to load: as far as the nearest work that does not stand yet, and no farther. So
 * the work on screen loads alone, at every turn, then the next, then the one after it. `cards`: how far each is (staged),
 * and whether it stands or has nothing to load. None on screen yet, only what is on screen may.
 */
export const mayLoad = (cards: Iterable<{ staged: number; stands: boolean }>): number => {
  let far = 2, on = false;
  for (const c of cards) { if (c.staged === 0) on = true; if (!c.stands) far = Math.min(far, c.staged); }
  return on ? far : 0;
};

/** Which version of a page an address names: when it last changed (the Lounge's `changed`, else Mine's `day`). */
export const versionOf = (p: { changed?: number; day?: number }): number | undefined => p.changed ?? p.day;

let tongue: string | null = null;
const readers = new Set<() => void>();
/** The tongue works are asked for in (tongue.ts tongueNow), named in the address of every page from now on; none until it is told. */
export const readIn = (to: string | null): void => { tongue = to; for (const f of readers) f(); };
export const tongueAsked = (): string | null => tongue;
/** Whether a frame of this address can be turned to that tongue, or to as it was written (none), where it stands: it was asked for in that tongue, and is no earlier version. */
export const turnsWhereItStands = (src: string, to: string | null): boolean => {
  const q = new URL(src).searchParams, hl = q.get('hl');
  return Boolean(hl) && !q.has('was') && (to === null || to === hl);
};
/** Has a work's frame played in the tongue works are asked for in now, where it stands (src/play/tongue.client.js turn); false for one that is to be loaded anew for it. */
export const turnIn = (f: { src: string; contentWindow: { postMessage(m: unknown, to: string): void } | null } | null | undefined): boolean => {
  if (!f || !turnsWhereItStands(f.src, tongue)) return false;
  f.contentWindow?.postMessage({ tiffin: 'tongue', off: tongue === null }, '*');
  return true;
};
/** Hears each change of it (for useSyncExternalStore). */
export const onRead = (f: () => void): (() => void) => { readers.add(f); return () => { readers.delete(f); }; };
/** Where a browser may translate the app's page and not what is in its frames (bypage.ts): all but Firefox, which reads a work in its frame by itself, and an app on an iPhone's Home Screen, which has no such button. */
export const pageTurns = (): boolean => {
  const { document, navigator } = globalThis as { document?: object; navigator?: { userAgent?: string; standalone?: boolean } };
  return Boolean(document) && !/Firefox\//.test(navigator?.userAgent ?? '') && navigator?.standalone !== true;
};
/**
 * The page's address in a card: the same play route Focus opens, so the browser keeps one copy. It names the page's
 * version, so a page changed under the same link is a new address and a phone never plays its copy of the old one
 * (owner 12-21: Focus showed an iPhone the old page). Beside the tongue it says whether this browser has the work's lines told to it to translate (translator.ts).
 */
export const playSrc = (id: string, key?: string, safe?: string, v?: number, /** An earlier version of it, for its maker, or by its name a change that waits for them. */ was?: number | string, hl = tongue): string => {
  const q = [...(safe ? [`tfsafe=${safe}`] : []), ...(v ? [`v=${v}`] : []), ...(was ? [`was=${was}`] : []), ...(key ? [`k=${encodeURIComponent(key)}`] : []), ...(hl ? [`hl=${hl}`, ...('Translator' in globalThis || pageTurns() ? ['here=1'] : [])] : [])];
  return `/play/${id}${q.length ? '?' + q.join('&') : ''}`;
};

/*
 * Focus goes on with the page in place (owner 12-21: a slow press into Focus loaded the page again from its start). A card's
 * page that has played on screen is offered by its id; Focus, opening on that page, takes the same frame as it stands (an
 * iframe moved in the DOM loads again, so it stays where it is and is laid over Focus's stage), answers its asks and tells it
 * the stage; Focus closed or turned away, it hands it back to the card, held. One page is taken at a time.
 */
const offered = new Map<string, Set<unknown>>();
let taken: { id: string; frame: unknown } | null = null;
const heard = new Set<() => void>();
/** A card offers its frame for a page; the same page may stand on two cards (a shelf and the featured one), each its own frame. */
export function offer(id: string, frame: unknown): void { offered.set(id, (offered.get(id) ?? new Set()).add(frame)); }
/** A card takes its offer back. */
export function withdraw(id: string, frame: unknown): void { const s = offered.get(id); s?.delete(frame); if (s && !s.size) offered.delete(id); }
/** The frames cards offer for a page. */
export const offersOf = <T>(id: string): T[] => [...(offered.get(id) ?? [])] as T[];
/** Focus takes one frame of a page, or gives it back (null): only that frame is Focus's, never another card's of the same page. */
export function take(id: string | null, frame?: unknown): void {
  if ((taken?.id ?? null) === id && (id === null || taken?.frame === frame)) return;
  taken = id === null ? null : { id, frame }; for (const f of heard) f();
}
let lastCard: unknown = null;
/** The card a person last pressed or chose (its slot): of a page's cards, Focus takes that one's frame. */
export function pressedOn(slot: unknown): void { lastCard = slot; }
export const pressedNow = (): unknown => lastCard;
/** The page whose frame Focus holds now. */
export const takenNow = (): string | null => taken?.id ?? null;
/** The frame Focus holds now. */
export const takenFrame = (): unknown => taken?.frame ?? null;
let coming = false;
/** A new version of the work on stage is on its way in over it (Pages.tsx freshen), or stands or has been left: it has the line to itself, and the cards behind it are asked for anew after it. */
export function comes(on: boolean): void { if (coming === on) return; coming = on; for (const f of heard) f(); }
export const isComing = (): boolean => coming;
/** Hears each take and give back, and `comes` (for useSyncExternalStore). */
export const onTake = (f: () => void): (() => void) => { heard.add(f); return () => { heard.delete(f); }; };

/**
 * On the way out of a work it stands first, so the way out is the screen's alone however much the work draws (owner 12-28): from the
 * press on Back until RESTS_MS after it is let go. The work that is left stands on; one come back to its card goes on.
 */
export const RESTS_MS = 480;
let rests = false, wakes: ReturnType<typeof setTimeout> | undefined;
const setRests = (on: boolean): void => { if (rests !== on) { rests = on; for (const f of heard) f(); } };
export const restNow = (): boolean => rests;
export const restWork = (): void => { clearTimeout(wakes); setRests(true); };
export const wakeWork = (): void => { clearTimeout(wakes); wakes = setTimeout(() => setRests(false), RESTS_MS); };

/** What the app lays right over the work on the screen (Stop, and who can see a work that just changed): the work is told to keep its own things off it. */
interface Lays { getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } }
const laid = new Set<Lays>();
let laidOn = 0;
export const layOver = (e: Lays | null): (() => void) => { if (!e) return () => undefined; laid.add(e); laidOn++; for (const f of heard) f(); return () => { laid.delete(e); laidOn++; for (const f of heard) f(); }; };
export const laidNow = (): number => laidOn;
/** Them, as they lie in this box. */
export const laidIn = (r: { left: number; top: number; right: number; bottom: number }): { x: number; y: number; w: number; h: number; edge: 'top' | 'bottom' }[] => [...laid].flatMap((e) => {
  const m = e.getBoundingClientRect(); if (!m.width || m.right <= r.left || m.left >= r.right || m.bottom <= r.top || m.top >= r.bottom) return [];
  return [{ x: m.left - r.left, y: m.top - r.top, w: m.width, h: m.height, edge: m.top + m.bottom < r.top + r.bottom ? 'top' as const : 'bottom' as const }];
});

/**
 * Where the app asks tiffin for a page on its behalf. A page opened by its link is asked for with that link's key, so what
 * a signed-in holder of the link does on it is kept as its owner's is (load, action, seen and asks ask playsFor / canSee,
 * src/page/link.ts; asks keeps the link's key for who may ask a spin-off of it, src/ask/asks.ts).
 */
export const askPath = (id: string, op: string, key?: string | null): string => `/api/pages/${id}/${op}${key && (op === 'load' || op === 'action' || op === 'seen' || op === 'asks') ? '?k=' + encodeURIComponent(key) : ''}`;
