import { useEffect, useState, type JSX } from 'react';
import { MARKS } from '../../src/connector/marks.js';
import { api, type Connection } from './api.js';
import { McpLogo } from './Connect.js';

/*
 * What is connected, one row each with a switch (owner 12-10, as Claude's connectors list). The state is the switch's
 * shape and place, never a sentence; a tap flips it at once and the server's list settles it.
 */
const FACES: [RegExp, string][] = [[/claude/i, MARKS.claude], [/chatgpt|openai/i, MARKS.openai], [/gemini/i, MARKS.gemini], [/grok|xai/i, MARKS.grok]];
const I = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const PLUS = <svg {...I}><path d="M12 5v14M5 12h14" /></svg>;
const REDO = <svg {...I}><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" /></svg>;
const GOOGLE = <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z"/><path fill="#EA4335" d="M12 6c1.500 0 2.800.5 3.900 1.500l2.900-2.900A10 10 0 0 0 3.100 7.500l3.300 2.600C7.200 7.800 9.400 6 12 6z"/></svg>;
export const face = (name: string): JSX.Element => {
  if (name === 'Google') return GOOGLE;
  const d = FACES.find(([re]) => re.test(name))?.[1];
  return d ? <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg> : <McpLogo size={22} />;
};

/** `skip`: the app already offered big above (Linkup.tsx), not listed again (staging 12-11). */
export function Connections({ skip }: { skip?: string } = {}): JSX.Element | null {
  const [list, setList] = useState<Connection[]>([]);
  useEffect(() => {
    const read = (): void => { if (document.visibilityState === 'visible') void api.connections().then(setList); };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, []);
  const flip = (c: Connection): void => {
    setList((l) => l.map((x) => (x.id === c.id ? { ...x, on: !c.on } : x)));
    void api.switchConnection(c.id, !c.on).then((r) => setList(r.connections), () => setList((l) => l.map((x) => (x.id === c.id ? c : x))));
  };
  const shown = list.filter((c) => c.name !== skip);
  if (!shown.length) return null;
  return <ul className="conns" aria-label="Connected">{shown.map((c) => <li key={c.id} data-on={c.on}>
    <span className="conn-face">{face(c.name)}</span>
    <span className="conn-name">{c.name}</span>
    {c.fix
      // Not working, or not connected yet: one tap on the mark goes to Google; it has no switch until it works.
      ? <a className="tap fix" href="/auth/google/workspace/start" aria-label={`${c.fix === 'connect' ? 'Connect' : 'Reconnect'} ${c.name}`} data-fix={c.fix}>{c.fix === 'connect' ? PLUS : REDO}</a>
      : <button className="tap switch" type="button" role="switch" aria-checked={c.on} aria-label={c.name} onClick={() => flip(c)}><i /></button>}
  </li>)}</ul>;
}
