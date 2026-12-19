import { useEffect, useRef, useState, type JSX } from 'react';
import { api } from './api.js';
import { AGENTS, McpLogo } from './Connect.js';
import { HermesMark } from './HermesMark.js';
import { agentsOf, tapOf, type AgentRow } from './agents.js';

/*
 * The connection screen, the curtain's one job (owner 2026-12-19, PRODUCT.md "No agent of our own"): every agent a person
 * can connect, one row each, in a fixed order (agents.ts). A connected row wears a check; one that is not, a +; one that
 * stopped working, the + lit. One tap connects (its add page opens with tiffin's address, copied where the app cannot take
 * it from a link) or, connected, opens a chat there. The last row is the address itself, for any other agent. Read again
 * whenever the person comes back from an app.
 */
const I = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const TICK = <svg {...I}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const PLUS = <svg {...I}><path d="M12 5v14M5 12h14" /></svg>;
const COPY = <svg {...I} strokeWidth={1.6}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;

const faceOf = (id: string): JSX.Element => (id === 'hermes' ? <HermesMark size={22} /> : AGENTS.find((a) => a.id === id)?.face ?? <McpLogo size={22} />);

export function Agents(): JSX.Element {
  const [rows, setRows] = useState<AgentRow[]>(() => agentsOf([], false));
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef(0);
  const url = location.origin + '/mcp';
  useEffect(() => {
    const read = (): void => {
      if (document.visibilityState !== 'visible') return;
      void Promise.all([
        fetch('/api/connectors', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ apps: { name: string; live: boolean }[] }>).then((c) => c.apps, () => []),
        api.hermes().then((h) => Boolean(h?.seats.some((x) => x.live)), () => false),
      ]).then(([apps, hermes]) => setRows(agentsOf(apps, hermes)));
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => { document.removeEventListener('visibilitychange', read); clearTimeout(timer.current); };
  }, []);
  const copy = (id: string, text: string): void => {
    void navigator.clipboard?.writeText(text).then(() => { setCopied(id); clearTimeout(timer.current); timer.current = window.setTimeout(() => setCopied(null), 1600); }, () => undefined);
  };
  const go = (r: AgentRow): void => {
    const t = tapOf(r, url);
    if (!t) return;
    if (t.copy) copy(r.id, t.copy);
    window.open(t.open, '_blank', 'noopener');
  };
  return <ul className="agents" aria-label="Agents">
    {rows.map((r) => <li key={r.id} data-state={r.state}>
      {r.id === 'hermes'
        ? <span className="agent"><span className="agent-face">{faceOf(r.id)}</span><span className="agent-name">{r.name}</span><span className="agent-mark">{TICK}</span></span>
        : <button className="agent tap" type="button" aria-label={r.state === 'on' ? `${r.name}, connected` : `Connect ${r.name}`} onClick={() => go(r)}>
          <span className="agent-face">{faceOf(r.id)}</span><span className="agent-name">{r.name}</span>
          <span className="agent-mark" data-copied={copied === r.id || undefined}>{copied === r.id ? COPY : r.state === 'on' ? TICK : PLUS}</span>
        </button>}
    </li>)}
    <li data-state="address">
      <button className="agent tap" type="button" aria-label={`Copy ${url}`} onClick={() => copy('url', url)}>
        <span className="agent-face"><McpLogo size={22} /></span><code className="agent-name">{url.replace(/^https?:\/\//, '')}</code>
        <span className="agent-mark" data-copied={copied === 'url' || undefined}>{copied === 'url' ? TICK : COPY}</span>
      </button>
    </li>
  </ul>;
}
