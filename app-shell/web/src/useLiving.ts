import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { fold, orderOf, sayOf, type LivingItem, type SeenTo } from './living.js';

/** How often what changed is asked for while the person looks at Living. */
const EVERY = 60_000;
/** A page folding back into its picture is let finish before the pages take their new order (styles.css `.lv-page`). */
export const FILE_MS = 520;

export interface Living {
  /** Null until the server has answered once; it stays null where the server has no such list. */
  items: LivingItem[] | null; order: string[]; seen: SeenTo;
  /** The person has the page in front of them: it stops standing out at once. */ look: (id: string) => void;
  /** The page changed in front of them (StageTalk.tsx): seen as it is now, its new line in its place. */ again: (id: string) => Promise<void>;
  /** Kept long enough to be seen: the server is told. */ tell: (id: string) => void;
  has: (id: string) => boolean;
  /** Keeps a page here, or lets it go; false where the server refused, and the screen is put back. */ keep: (id: string, on: boolean, key?: string | null) => Promise<boolean>;
}

/** The pages in Living (living.ts). `on`: this place has them and someone is signed in; `awake`: the person is looking at the list. */
export function useLiving(on: boolean, awake: boolean): Living {
  const [items, setItems] = useState<LivingItem[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [seen, setSeen] = useState<SeenTo>({});
  const now = useRef({ items, seen, at: 0 });
  now.current.items = items; now.current.seen = seen;
  const put = (got: LivingItem[], sort: boolean): void => { const next = got.map((i) => ({ ...i, changelog_line: sayOf(i.changelog_line, i.moved) })); now.current.items = next; setItems(next); if (sort) setOrder(orderOf(next, now.current.seen)); };
  const whole = useCallback(async (): Promise<void> => { const a = await api.living(); if (a) { now.current.at = a.at; put(a.items, true); } }, []);
  const since = useCallback(async (sort: boolean): Promise<void> => {
    if (!now.current.items) return whole();
    const a = await api.living(now.current.at); if (!a) return;
    now.current.at = a.at; put(fold(now.current.items ?? [], a), sort);
  }, []);
  useEffect(() => { if (on) void whole(); else { setItems(null); setOrder([]); setSeen({}); } }, [on]);
  // Each look at the list takes the order afresh; while they look, what changes takes its new line where it stands.
  const first = useRef(true);
  useEffect(() => {
    if (!on || !awake) return;
    const t = setTimeout(() => { first.current = false; if (now.current.items) setOrder(orderOf(now.current.items, now.current.seen)); void whole(); }, first.current ? 0 : FILE_MS);
    const every = setInterval(() => { if (!document.hidden) void since(false); }, EVERY);
    const back = (): void => { if (!document.hidden) void since(true); };
    document.addEventListener('visibilitychange', back);
    return () => { clearTimeout(t); clearInterval(every); document.removeEventListener('visibilitychange', back); };
  }, [on, awake]);
  const at = (id: string): LivingItem | undefined => now.current.items?.find((i) => i.id === id);
  const look = useCallback((id: string): void => { const c = at(id)?.change_id; if (c) setSeen((s) => ((s[id] ?? 0) >= c ? s : { ...s, [id]: c })); }, []);
  const tell = useCallback((id: string): void => { if (at(id)) void api.seen(id); }, []);
  const again = useCallback(async (id: string): Promise<void> => { if (!at(id)) return; await api.seen(id); await since(false); look(id); }, []);
  const has = (id: string): boolean => Boolean(items?.some((i) => i.id === id));
  const keep = useCallback(async (id: string, yes: boolean, key?: string | null): Promise<boolean> => {
    const was = now.current.items ?? [];
    if (!yes) put(was.filter((i) => i.id !== id), false);
    const ok = await api.keepLiving(id, yes, key);
    if (ok) await whole(); else put(was, false);
    return ok;
  }, []);
  return { items, order, seen, look, again, tell, has, keep };
}
