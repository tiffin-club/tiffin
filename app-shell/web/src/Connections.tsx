import { useEffect, useState, type JSX } from 'react';
import { MARKS } from '../../src/connector/marks.js';
import { api, type Connection } from './api.js';
import { McpLogo } from './Connect.js';

/*
 * What is connected, one row each with a switch (owner 12-10, as Claude's connectors list). The state is the switch's
 * shape and place, never a sentence; a tap flips it at once and the server's list settles it.
 */
const FACES: [RegExp, string][] = [[/claude/i, MARKS.claude], [/chatgpt|openai/i, MARKS.openai], [/gemini|google/i, MARKS.gemini], [/grok|xai/i, MARKS.grok]];
const face = (name: string): JSX.Element => {
  const d = FACES.find(([re]) => re.test(name))?.[1];
  return d ? <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg> : <McpLogo size={22} />;
};

export function Connections(): JSX.Element | null {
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
  if (!list.length) return null;
  return <ul className="conns" aria-label="Connected">{list.map((c) => <li key={c.id} data-on={c.on}>
    <span className="conn-face">{face(c.name)}</span>
    <span className="conn-name">{c.name}</span>
    <button className="tap switch" type="button" role="switch" aria-checked={c.on} aria-label={c.name} onClick={() => flip(c)}><i /></button>
  </li>)}</ul>;
}
