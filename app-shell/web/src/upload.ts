import { createContext, useCallback, useRef, useState } from 'react';

/*
 * A page's file put up by the person's own hand (owner 2026-12-25; src/connector/filein.ts): chosen in Mine, sent, then
 * asked after until it is up. Nothing waits on it: it goes up on tiffin's side though the app is left.
 */
export type Went = { state: 'up'; link: string } | { state: 'back'; said: string; today?: true } | { state: 'refused'; error: string };
/** Nothing on its way (null), how much of the file is sent (0 to 1), or sent and being looked at. */
export type Going = number | 'looking' | null;

/** The app's own way of putting one up, for a button that stands deep in it (PasteAgent.tsx). */
export const PutUp = createContext<((file: File) => void) | null>(null);

const ASK_MS = 2000, GONE_AFTER = 20 * 60_000;
export const ACCEPT = '.html,.htm,text/html,.zip,application/zip,application/x-zip-compressed,.mp4,.mov,.webm,video/mp4,video/quicktime,video/webm';

const sent = (file: File, far: (part: number) => void): Promise<{ at?: string; error?: string }> => new Promise((done) => {
  const x = new XMLHttpRequest();
  x.open('POST', '/api/upload?name=' + encodeURIComponent(file.name));
  x.setRequestHeader('x-tiffin', '1');
  x.upload.onprogress = (e) => { if (e.lengthComputable) far(e.loaded / e.total); };
  x.onload = () => { try { done(JSON.parse(x.responseText) as { at?: string; error?: string }); } catch { done({ error: 'NOT_SENT' }); } };
  x.onerror = () => done({ error: 'NOT_SENT' });
  x.send(file);
});

async function wentAt(at: string): Promise<Went> {
  for (const until = Date.now() + GONE_AFTER; Date.now() < until;) {
    await new Promise((r) => setTimeout(r, ASK_MS));
    const r = await fetch(at, { headers: { accept: 'application/json' }, cache: 'no-store', credentials: 'same-origin' }).catch(() => null);
    if (r?.status === 404) break;
    const w = r?.ok ? (await r.json().catch(() => null)) as Went | null : null;
    if (w?.state === 'back' && w.today) return { state: 'refused', error: 'TODAY' };
    if (w?.state === 'up' || w?.state === 'back') return w;
  }
  return { state: 'refused', error: 'NOT_SENT' };
}

/** What a file that did not go up is told as. */
export const refusal = (error: string): string => ({ NOT_A_PAGE: 'Only an html file, a zip or a film', TOO_BIG: 'Over 30 MB', FILM_TOO_BIG: 'A film goes up to 16 MB', EMPTY: 'That file is empty', TOO_MANY: 'Try again in a minute', TODAY: 'Enough new ones for today. Try again tomorrow', SIGN_IN: 'Sign in, then share it again' })[error] ?? 'Not sent';

export function useUpload(onWent: (w: Went) => void): { going: Going; send: (file: File) => void } {
  const [going, setGoing] = useState<Going>(null), busy = useRef(false), told = useRef(onWent);
  told.current = onWent;
  const send = useCallback((file: File) => {
    if (busy.current) return;
    busy.current = true; setGoing(0);
    void sent(file, setGoing).then((r) => { if (!r.at) return { state: 'refused' as const, error: r.error ?? 'NOT_SENT' }; setGoing('looking'); return wentAt(r.at); })
      .then((w) => { busy.current = false; setGoing(null); told.current(w); });
  }, []);
  return { going, send };
}
