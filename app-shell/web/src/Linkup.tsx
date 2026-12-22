import { useEffect, useState, type JSX } from 'react';
import { api, type Connection } from './api.js';
import { AGENTS, ASK, Connect } from './Connect.js';
import { HermesMark } from './HermesMark.js';
import { Connections, face, PLUS } from './Connections.js';
import { linkupOf, type Link } from './linkup.js';

/*
 * The connections screen (spec 12-11, baseline 3): what is connected first, as ✓ chips; one recommended connection,
 * large, with +; the rest folded behind All, where the dial and the switches stand as they were. The order is
 * linkup.ts. Connect stays mounted while folded, so an app connected meanwhile still tells the talk (App.tsx).
 */
const TICK = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const markOf = (id: string, name: string): JSX.Element => (id === 'hermes' ? <HermesMark size={20} /> : AGENTS.find((a) => a.id === id)?.face ?? face(name));

export function Linkup({ want }: { /** The AI the person said they talk to most, if they said. */ want?: string }): JSX.Element {
  const [apps, setApps] = useState<{ name: string; live: boolean; on?: boolean; linked?: boolean }[]>([]);
  const [rows, setRows] = useState<Connection[]>([]);
  const [all, setAll] = useState(false);
  // A Hermes with a seat there now is connected too (spec 12-11): a ✓ chip; one that is not is set up in its own step, not here.
  const [hermes, setHermes] = useState(false);
  useEffect(() => {
    const read = (): void => {
      if (document.visibilityState !== 'visible') return;
      void fetch('/api/connectors', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ apps: { name: string; live: boolean; on?: boolean; linked?: boolean }[] }>).then((c) => setApps(c.apps), () => undefined);
      void api.connections().then(setRows, () => undefined);
      void api.hermes().then((h) => setHermes(Boolean(h?.seats.some((x) => x.live))), () => undefined);
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, []);
  const links: Link[] = [
    ...(hermes ? [{ id: 'hermes', name: 'Hermes', state: 'on' } satisfies Link] : []),
    ...rows.map((c): Link => ({ id: c.id, name: c.name, state: c.fix ? (c.fix === 'reconnect' ? 'fix' : 'off') : 'on' })),
    ...AGENTS.map((a): Link => { const mine = apps.filter((x) => a.seen.test(x.name)); return { id: a.id, name: a.name, state: mine.some((x) => x.live || x.linked) ? 'on' : mine.length ? 'fix' : 'off' }; }),
  ];
  const { on, next, rest } = linkupOf(links, want);
  // An AI app the person switched off (Connections.tsx AppRow) is still connected, dimmed as a paused connection is.
  const paused = (id: string): boolean => { const a = AGENTS.find((x) => x.id === id); const mine = a ? apps.filter((x) => x.linked && a.seen.test(x.name)) : []; return mine.length > 0 && mine.every((x) => x.on === false); };
  const url = location.origin + '/mcp';
  const go = (l: Link): void => {
    if (l.id === 'google' && l.state !== 'on') { location.assign('/auth/google/workspace/start'); return; }
    const a = AGENTS.find((x) => x.id === l.id);
    if (!a) { setAll(true); return; }
    if (l.state === 'on') { if (a.id === 'claude') void navigator.clipboard?.writeText(ASK).catch(() => undefined); window.open(a.chat, '_blank', 'noopener'); return; }
    if (a.copy) void navigator.clipboard?.writeText(url).catch(() => undefined);
    window.open(a.add(url), '_blank', 'noopener');
  };
  return <div className="linkup">
    {on.length > 0 && <ul className="linked" aria-label="Connected">{on.map((l) => <li key={l.id}>
      <button className="tap chip" type="button" aria-label={`${l.name}, connected`} data-paused={rows.find((r) => r.id === l.id && !r.on) || paused(l.id) ? '' : undefined} onClick={() => go(l)}>
        <span className="chip-face">{markOf(l.id, l.name)}</span><span>{l.name}</span>{TICK}
      </button></li>)}</ul>}
    {next && <button className="tap next-link" type="button" aria-label={`Connect ${next.name}`} data-fix={next.state === 'fix' || undefined} onClick={() => go(next)}>
      <span className="next-face">{markOf(next.id, next.name)}</span><span className="next-name">{next.name}</span><span className="next-plus">{PLUS}</span>
    </button>}
    {(rest.length > 0 || on.length > 0) && <button className="tap all-links" type="button" aria-expanded={all} onClick={() => setAll((x) => !x)}>All</button>}
    <div className="all-fold" hidden={!all}><Connect /><Connections skip={next?.name} onApps={setApps} /></div>
  </div>;
}
