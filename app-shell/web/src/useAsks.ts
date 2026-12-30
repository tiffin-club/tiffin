import { useEffect, useRef, useState } from 'react';
import { api, type AiApp, type PageInfo } from './api.js';
import { YOUNG_MS } from './apps.js';
import { allOf, isOpen, paceOf, type Ask, type AsksOn, type Sent, type Told } from './asking.js';

/** The asks of the page on stage, asked after while it is there and the app is in sight; `again` reads them now. */
export function useAsks(page: PageInfo | null, key: string | null, signedIn: boolean, /** An ask that was open came to its end while its work was on the stage. */ onEnd: (a: Ask) => void): { on: AsksOn | null; /** The page it was read for. */ of: string | null; again: () => Promise<AsksOn | null>; /** One just said to it, there before it is read again. */ add: (a: Ask) => void } {
  const [got, setGot] = useState<{ id: string; on: AsksOn } | null>(null), id = page?.id ?? null, 
    // A work and what came of it speak of the same asks: from one to the other nothing blinks.
    on = got && (got.id === id || allOf(got.on).some((a) => a.as === id || a.page === id || a.made?.page === id)) ? got.on : null;
  const open = useRef(new Set<string>()), end = useRef(onEnd); end.current = onEnd;
  const read = async (): Promise<AsksOn | null> => {
    if (!id) return null;
    const r = await api.asksOn(id, key);
    if (!r || now.current !== id) return null;
    for (const a of r.mine) if (isOpen(a)) open.current.add(a.id); else if (open.current.delete(a.id) && a.state !== 'stopped') end.current(a);
    setGot({ id, on: r });
    return r;
  };
  const now = useRef(id); now.current = id;
  useEffect(() => { open.current = new Set(); void read(); }, [id, key, signedIn]);
  const pace = paceOf(on);
  useEffect(() => {
    if (!id || !signedIn) return;
    const t = setInterval(() => { if (!document.hidden) void read(); }, pace), back = (): void => { if (!document.hidden) void read(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); };
  }, [id, key, signedIn, pace]);
  const add = (a: Ask): void => setGot((g) => g && { ...g, on: { ...g.on, mine: [a, ...g.on.mine.filter((x) => x.id !== a.id)] } });
  return { on, of: got?.id ?? null, again: read, add };
}

/** How often it is asked, in sight, while something of theirs is open, and while nothing is: what others show them comes then too. */
const WAITS_MS = 8000, RESTS_MS = 60_000;
/** What the person waits for anywhere in the app, and what others showed them. What came is told once, unless it is `here`, on the stage. */
const cameAt = (a: Ask): number => a.asking?.at ?? a.ended ?? a.at;
export function useTold(signedIn: boolean, here: (a: Ask) => boolean, onCame: (a: Told | Sent) => void): { list: Told[]; shown: Sent[]; again: () => void } {
  const [list, setList] = useState<Told[]>([]), [shown, setShown] = useState<Sent[]>([]), told = useRef(new Set<string>()), now = useRef({ here, onCame }); now.current = { here, onCame };
  const read = (): void => { void api.asks().then((all) => {
    if (!all) return;
    setList(all.asks); setShown(all.shown);
    // Liked since, it is news once more.
    const fresh = (a: Ask): boolean => { const k = a.id + (a.to?.liked ? ' liked' : a.asking ? ` asks ${a.asking.at}` : ''); return (!isOpen(a) || Boolean(a.asking)) && !a.seen && !told.current.has(k) && Boolean(told.current.add(k)); };
    // The last that came is told last: it is the one in front (News.tsx).
    for (const a of [...all.asks, ...all.shown].filter(fresh).sort((x, y) => cameAt(x) - cameAt(y))) if (!now.current.here(a)) now.current.onCame(a);
  }); };
  const waits = list.some(isOpen);
  useEffect(() => { if (signedIn) read(); else { setList([]); setShown([]); } }, [signedIn]);
  useEffect(() => {
    if (!signedIn) return;
    const t = setInterval(() => { if (!document.hidden) read(); }, waits ? WAITS_MS : RESTS_MS), back = (): void => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); };
  }, [signedIn, waits]);
  return { list, shown, again: read };
}

/** How often they are read again while in sight: whether one hears what is said is known for a minute or so. */
const APPS_MS = 30_000;
/** And while they are connecting one, and the screen waits for it (App.tsx noneIn). */
const COMES_MS = 3000;
/** The AIs the person has connected: read where one can be spoken to, or an ask waits for one (`why`, not '' and new each time), again while that is so, and when they are back from connecting one. */
export function useApps(why: string): AiApp[] | null {
  const [apps, setApps] = useState<AiApp[] | null>(null);
  useEffect(() => {
    if (!why) return;
    const ask = (old?: number): void => { if (!document.hidden) void api.apps(old).then(setApps, () => undefined); }, read = (): void => ask();
    // Wanted for something else than a moment ago, they are the same ones; not where one is just being connected.
    ask(why === 'comes' ? 0 : YOUNG_MS); const t = setInterval(read, why === 'comes' ? COMES_MS : APPS_MS); document.addEventListener('visibilitychange', read);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', read); };
  }, [why]);
  return apps;
}
