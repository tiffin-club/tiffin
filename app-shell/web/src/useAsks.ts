import { useEffect, useRef, useState } from 'react';
import { api, type PageInfo } from './api.js';
import { isOpen, paceOf, type Ask, type AsksOn, type Told } from './asking.js';

/** The asks of the page on stage, asked after while it is there and the app is in sight; `again` reads them now. */
export function useAsks(page: PageInfo | null, key: string | null, signedIn: boolean, /** An ask that was open came to its end while its work was on the stage. */ onEnd: (a: Ask) => void): { on: AsksOn | null; again: () => Promise<void> } {
  const [got, setGot] = useState<{ id: string; on: AsksOn } | null>(null), id = page?.id ?? null, 
    // A work and what came of it speak of the same asks: from one to the other nothing blinks.
    on = got && (got.id === id || got.on.mine.some((a) => a.as === id || a.page === id || a.made?.page === id)) ? got.on : null;
  const open = useRef(new Set<string>()), end = useRef(onEnd); end.current = onEnd;
  const read = async (): Promise<void> => {
    if (!id) return;
    const r = await api.asksOn(id, key);
    if (!r || now.current !== id) return;
    for (const a of r.mine) if (isOpen(a)) open.current.add(a.id); else if (open.current.delete(a.id) && a.state !== 'stopped') end.current(a);
    setGot({ id, on: r });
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
  return { on, again: read };
}

/** What the person waits for anywhere in the app: read as they come, and on while something is open. What came is told once, unless it is `here`, on the stage. */
export function useTold(signedIn: boolean, here: (a: Ask) => boolean, onCame: (a: Told) => void): { list: Told[]; again: () => void } {
  const [list, setList] = useState<Told[]>([]), told = useRef(new Set<string>()), now = useRef({ here, onCame }); now.current = { here, onCame };
  const read = (): void => { void api.asks().then((all) => {
    if (!all) return;
    setList(all);
    for (const a of all) if (!isOpen(a) && !told.current.has(a.id)) { told.current.add(a.id); if (!now.current.here(a)) now.current.onCame(a); }
  }); };
  const waits = list.some(isOpen);
  useEffect(() => { if (signedIn) read(); else setList([]); }, [signedIn]);
  useEffect(() => {
    if (!waits) return;
    const t = setInterval(() => { if (!document.hidden) read(); }, 8000), back = (): void => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); };
  }, [waits]);
  return { list, again: read };
}
