import { useEffect, useRef, useState, type JSX } from 'react';
import { AGENTS, McpLogo } from './Connect.js';
import { plugOf, tapOf, type Seen } from './plugs.js';

const I = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const GLYPH = {
  on: <svg {...I}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  fix: <svg {...I}><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" /></svg>,
  off: <svg {...I}><path d="M12 5v14M5 12h14" /></svg>,
};

/*
 * The connection screen (owner 12-19): one row per agent, its mark, its name and its state as a shape at the end (a tick
 * connected, a turning arrow gone quiet, a plus never). One tap connects it, or, connected, opens a new chat there. The
 * address stays under the rows, a tap copies it. Read again whenever the person comes back from an agent.
 */
export function Plugs(): JSX.Element {
  const url = location.origin + '/mcp';
  const [apps, setApps] = useState<Seen[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const read = (): void => { if (document.visibilityState === 'visible') void fetch('/api/connectors', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ apps: Seen[] }>).then((c) => {
      setApps(c.apps);
    }, () => undefined); };
    read();
    document.addEventListener('visibilitychange', read);
    return () => { document.removeEventListener('visibilitychange', read); clearTimeout(timer.current); };
  }, []);
  const copy = (id: string, text: string): void => { void navigator.clipboard?.writeText(text).then(() => { setCopied(id); clearTimeout(timer.current); timer.current = window.setTimeout(() => setCopied(null), 1600); }, () => undefined); };
  return <div className="plugs">
    <ul aria-label="Agents">{AGENTS.map((a) => {
      const plug = plugOf(a.seen, apps), done = copied === a.id;
      return <li key={a.id}><button className="tap plug" type="button" data-plug={plug} data-copied={done ? '' : undefined}
        aria-label={plug === 'on' ? `${a.name}, connected. Open a new chat` : plug === 'fix' ? `Connect ${a.name} again` : `Connect ${a.name}`}
        onClick={() => { const t = tapOf(a, plug, url); if (t.copy) copy(a.id, t.copy); window.open(t.open, '_blank', 'noopener'); }}>
        <span className="plug-face">{a.face}</span><span className="plug-name">{a.name}</span><span className="plug-state">{done ? GLYPH.on : GLYPH[plug]}</span>
      </button></li>;
    })}</ul>
    <button className="tap plug-url" type="button" aria-label={`Copy ${url}`} data-copied={copied === 'url' ? '' : undefined} onClick={() => copy('url', url)}>
      <McpLogo size={14} /><code>{url.replace(/^https?:\/\//, '')}</code>{copied === 'url' ? GLYPH.on : null}</button>
  </div>;
}
