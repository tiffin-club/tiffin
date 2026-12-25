import { useEffect, useState, type JSX } from 'react';
import { api } from './api.js';
import { Connect, McpLogo } from './Connect.js';
import { Connections, mayOf } from './Connections.js';
import { Command } from './Command.js';
import { copySoon } from './copy-soon.js';

/*
 * Profile > AI apps (owner 2026-12-24): any agent joins with one tap and one paste. Chat: a line with a one-time code
 * (src/connector/pair.ts) for an agent that can fetch an address, its five minutes running round the button, and under it
 * the dial of the apps that sign their person in by themselves. Editor: the setting an MCP client keeps in a file. Below,
 * always, what is connected, each with its switch and its way out.
 */
type Tab = 'chat' | 'editor';
const TABS: [Tab, string][] = [['chat', 'Chat'], ['editor', 'Editor']];
/** What a pairing line lets an agent do (src/connector/pair.ts PAIRED), said before it is handed over. */
export const PAIRS = ['pages:create', 'pages:edit', 'comments'];
const LIVES = 300, LOOKS = 4000;
const I = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const COPY = <svg {...I}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;
const DONE = <svg {...I}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

/** The two files' settings: Cursor takes an address as it is; Claude Desktop's file starts programs alone, so a small one carries it. */
export const settings = (url: string): [string, string][] => ([
  ['Cursor', { url }],
  ['Claude Desktop', { command: 'npx', args: ['-y', 'mcp-remote', url] }],
] as const).map(([name, tiffin]) => [name, JSON.stringify({ mcpServers: { tiffin } }, null, 2)]);
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** `google`: where the place has an agent to talk with, what that agent reads is connected here too. */
export function Linkup({ google = false }: { google?: boolean } = {}): JSX.Element {
  const [tab, setTab] = useState<Tab>('chat');
  const [line, setLine] = useState<{ text: string; until: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [said, setSaid] = useState<'copied' | 'no' | null>(null);
  const [busy, setBusy] = useState(false);
  const [came, setCame] = useState(0);
  useEffect(() => {
    if (!line) return;
    const tick = (): void => { const s = Math.ceil((line.until - Date.now()) / 1000); setLeft(Math.max(0, s)); if (s <= 0) setLine(null); };
    tick();
    const t = window.setInterval(tick, 1000);
    // Taken by an agent, the line has done its work: it goes, and the agent's row stands in the list.
    const look = window.setInterval(() => { if (document.visibilityState === 'visible') void api.pairWaits().then((w) => { if (w === false) { setLine(null); setCame((n) => n + 1); } }); }, LOOKS);
    return () => { clearInterval(t); clearInterval(look); };
  }, [line]);
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), 2400); return () => clearTimeout(t); }, [said]);
  const tap = (): void => {
    if (busy) return;
    if (line) { void copySoon(Promise.resolve(line.text)).then((ok) => setSaid(ok ? 'copied' : 'no')); return; }
    const at = Date.now(), made = api.pair().then((r) => r.prompt);
    setBusy(true);
    void copySoon(made).then((ok) => setSaid(ok ? 'copied' : 'no'));
    void made.then((text) => { setLine({ text, until: at + LIVES * 1000 }); }, () => undefined).then(() => setBusy(false));
  };
  const url = location.origin + '/mcp';
  return <div className="linkup">
    <div className="pf-seg" role="tablist" aria-label="Connect an agent">{TABS.map(([id, name]) =>
      <button key={id} className="tap" type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
    <div role="tabpanel" aria-label={TABS.find(([id]) => id === tab)![1]}>
      {tab === 'chat' ? <>
        <button className="tap pair" type="button" aria-busy={busy} data-live={line ? '' : undefined} onClick={tap}>
          <McpLogo size={24} />
          <span className="pair-name">Paste to any agent<small>{mayOf(PAIRS)}</small></span>
          {line && <time className="pair-left" aria-label={`${left} seconds left`}>{clock(left)}</time>}
          <span className="pair-do" data-said={said ?? undefined}>
            {line && <svg className="pair-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" pathLength={LIVES} strokeDasharray={`${left} ${LIVES}`} /></svg>}
            {said === 'copied' ? DONE : COPY}
          </span>
        </button>
        {line && <p className="pair-line">{line.text}</p>}
        <div className="pair-said" role="status">{said === 'copied' ? 'Copied' : said === 'no' ? 'Not copied' : ''}</div>
        {!line && <Connect />}
      </> : settings(url).map(([name, json]) => <section key={name} className="setting" aria-label={name}><h3>{name}</h3><Command text={json} mark={<></>} /></section>)}
    </div>
    <Connections came={came} google={google} />
  </div>;
}
