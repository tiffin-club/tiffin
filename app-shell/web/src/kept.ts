/*
 * What a work keeps in its localStorage, kept on this device between visits, and never sent to tiffin. A work plays with no origin of its
 * own, where a browser keeps nothing for it (src/play/store.client.js), so what a person put in it was gone as it closed. It is
 * given what it kept in its frame's name, the one thing a frame with no origin is handed before its first line, and tells each change.
 */
import { APP_FRAME } from './sound/heard.js';

/** In characters: what one work keeps, and all of them. A phone gives the whole app about two and a half million. */
export const EACH = 200_000, ALL = 1_000_000;
const AT = 'tiffin.kept.', LIST = 'tiffin.kept', ID = /^[\w-]{1,64}$/;
const open = new Map<string, { all: Map<string, string>; name: string }>();
const nameOf = (all: Map<string, string>): string => (all.size ? `${APP_FRAME}\n${JSON.stringify([...all])}` : APP_FRAME);
const read = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const list = (): [string, number][] => { const l = read(LIST); return Array.isArray(l) ? l as [string, number][] : []; };

function of(id: string): { all: Map<string, string>; name: string } {
  let o = open.get(id);
  if (!o) { const was = read(AT + id), all = new Map(Array.isArray(was) ? was as [string, string][] : []); open.set(id, o = { all, name: nameOf(all) }); }
  return o;
}
/** The name of the frame a work plays in: the app's, and what the work kept. */
export const frameName = (id: string): string => of(id).name;
/** The work a frame's address plays. */
export const workAt = (src: string): string | null => /\/play\/([\w-]+)/.exec(src)?.[1] ?? null;

/** Puts it on the disk, the works kept longest ago giving way to it: over ALL, or where the device has no room. */
function put(id: string, text: string | null): void {
  let l = list().filter(([x]) => x !== id);
  const drop = (): void => { const gone = l.pop(); if (gone) localStorage.removeItem(AT + gone[0]); };
  try {
    if (text === null) localStorage.removeItem(AT + id);
    else {
      while (l.length && l.reduce((n, [, size]) => n + size, text.length) > ALL) drop();
      for (;;) { try { localStorage.setItem(AT + id, text); l = [[id, text.length], ...l]; break; } catch { if (!l.length) return; drop(); } }
    }
    localStorage.setItem(LIST, JSON.stringify(l));
  } catch { /* A browser that keeps nothing: it is there for this visit. */ }
}
/** What changed in a work's own store: each key's words, or null where it let the key go. */
export function keep(id: string, keys: Record<string, unknown>): void {
  if (!ID.test(id) || !keys || typeof keys !== 'object') return;
  const o = of(id);
  for (const [k, v] of Object.entries(keys)) if (typeof v === 'string') o.all.set(k, v); else if (v === null) o.all.delete(k);
  o.name = nameOf(o.all);
  const text = JSON.stringify([...o.all]);
  // Over its share, what is on the disk stays as it last fitted: whole, never half of one state and half of another.
  if (text.length <= EACH) put(id, o.all.size ? text : null);
}
/** The person's data is deleted: this device's too. */
export function forgetKept(): void {
  open.clear();
  try { for (const [id] of list()) localStorage.removeItem(AT + id); localStorage.removeItem(LIST); } catch { /* it kept none */ }
}

const behind = new WeakSet<HTMLIFrameElement>(), resting = new WeakSet<HTMLIFrameElement>();
/** This frame is out of the person's hands (InPlace.tsx): while the same work is in them in another, as in Focus over the Lounge, what it keeps is not kept. */
export const atRest = (f: HTMLIFrameElement | null, is: boolean): void => { if (f) if (is) resting.add(f); else resting.delete(f); };
/** The same work kept something from another frame since this one opened: what this one holds is old, and kept from it would undo the new. */
export const isBehind = (f: HTMLIFrameElement | null): boolean => f !== null && behind.has(f);

if (typeof document !== 'undefined') {
  addEventListener('message', (e) => {
    const m = e.data as { tiffin?: unknown; keys?: unknown } | null;
    if (m?.tiffin !== 'kept' || !e.source) return;
    const all = [...document.querySelectorAll<HTMLIFrameElement>(`iframe[name^='${APP_FRAME}']`)], by = all.find((x) => x.contentWindow === e.source), id = by && workAt(by.src);
    if (!id) return;
    const same = all.filter((f) => f !== by && workAt(f.src) === id);
    if (resting.has(by) && same.some((f) => !resting.has(f))) { behind.add(by); return; }
    keep(id, m.keys as Record<string, unknown>);
    // Its frames are named anew as they stand: one moved in the page is loaded again by the name on it.
    for (const f of [by, ...same]) f.name = frameName(id);
    for (const f of same) behind.add(f);
  });
  // Kept in another tab: read anew the next time it is asked for.
  addEventListener('storage', (e) => { if (e.key === null) open.clear(); else if (e.key.startsWith(AT)) open.delete(e.key.slice(AT.length)); });
}
