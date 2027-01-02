import { useEffect, useState, type JSX } from 'react';
import { markFor } from './agents.js';
import { api, type AiApp, type Connection } from './api.js';
import { McpLogo } from './Connect.js';
import { ago } from './living.js';
import { runsOn } from './modelname.js';
import { Switch } from './Switch.js';

/*
 * What is connected, one row each with a switch (as Claude's connectors list). The state is the switch's
 * shape and place, never a sentence; a tap flips it at once and the server's list settles it.
 */
const I = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const PLUS = <svg {...I}><path d="M12 5v14M5 12h14" /></svg>;
const REDO = <svg {...I}><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" /></svg>;
/** Let go: the app is taken off. */
const UNLINK = <svg {...I}><path d="M7 7l10 10M17 7L7 17" /></svg>;
const GOOGLE = <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z"/><path fill="#EA4335" d="M12 6c1.500 0 2.800.5 3.900 1.500l2.900-2.900A10 10 0 0 0 3.100 7.500l3.300 2.600C7.200 7.800 9.400 6 12 6z"/></svg>;
export const face = (name: string): JSX.Element => {
  if (name === 'Google') return GOOGLE;
  const d = markFor(name);
  return d ? <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg> : <McpLogo size={22} />;
};

/*
 * An AI app connected through tiffin's MCP address (P0-4, 2026-12-21): its switch pauses it, and the unlink button ends
 * its tokens. That one is asked twice, as iOS asks before a row is deleted: the first tap grows the button into the red
 * word, the second disconnects. The state is the button's shape and colour.
 */
/** What an app may do, a word each, in the order the consent screen asks (src/connector/consent.ts). */
const MAY: [string, string][] = [['pages:create', 'Add'], ['pages:edit', 'Edit'], ['pages:trash', 'Trash'], ['datasets', 'Data'], ['journal', 'Journal'], ['comments', 'Comment']];
export const mayOf = (may: readonly string[]): string => MAY.every(([x]) => may.includes(x)) ? 'Full access' : MAY.filter(([x]) => may.includes(x)).map(([, w]) => w).join(' · ') || 'View only';

/**
 * How what they say in tiffin gets to it, which is what connected comes to: it hears them as they say it, or it is they who open it, with their
 * words in it (and then when it last came). Where it may send no page there is nothing to say to it, and what it may do is said instead.
 */
export const reachOf = (app: Pick<AiApp, 'may' | 'hears'>): string => (!app.may?.some((x) => x === 'pages:create' || x === 'pages:edit') ? mayOf(app.may ?? []) : app.hears === 'on' ? 'Hears you live' : 'You open it');

export function AppRow({ app, asking, onFlip, onAsk, onDrop }: { app: Pick<AiApp, 'name' | 'on' | 'may' | 'hears' | 'at' | 'runs'>; asking: boolean; onFlip: () => void; onAsk: () => void; onDrop: () => void }): JSX.Element {
  // What it last said it was, with no word its own name has said: tiffin neither picks its model nor sees what is left of it.
  const ran = runsOn(app.runs?.model, app.runs?.thinking), runs = ran?.startsWith(app.name + ' ') ? ran.slice(app.name.length + 1) : ran, last = app.hears !== 'on' && app.at ? ago(app.at) : null;
  return <li data-on={app.on} data-asking={asking || undefined} data-live={app.hears === 'on' ? '' : undefined}>
    <span className="conn-face">{face(app.name)}</span>
    {/* How far it has come, and what to do where it stopped: the doctor's page (src/connector/doctor.ts). */}
    <a className="conn-name" href="/mcp/doctor" aria-label={`Check ${app.name}`}>{app.name}{app.may && <small>{reachOf(app)}{last && ` · ${last === 'now' ? 'just now' : `${last} ago`}`}</small>}{runs && <small>{runs}</small>}</a>
    {!asking && <button className="conn-switch" type="button" role="switch" aria-checked={app.on} aria-label={app.name} onClick={onFlip}><Switch /></button>}
    {asking
      ? <button className="tap drop" type="button" onClick={onDrop}>Disconnect</button>
      : <button className="tap drop" type="button" aria-label={`Disconnect ${app.name}`} onClick={onAsk}>{UNLINK}</button>}
  </li>;
}

/** `came`: one more each time an agent has come in (Linkup.tsx), for the list to be read again. */
export function Connections({ came = 0, google = false }: { came?: number; google?: boolean } = {}): JSX.Element | null {
  const [list, setList] = useState<Connection[]>([]);
  const [apps, setApps] = useState<AiApp[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  // A question left unanswered goes back to the switch, as a swiped row closes again.
  useEffect(() => { if (!asking) return; const t = window.setTimeout(() => setAsking(null), 4000); return () => clearTimeout(t); }, [asking]);
  useEffect(() => {
    const read = (): void => { if (document.visibilityState === 'visible') { if (google) void api.connections().then(setList); void api.apps().then(setApps); } };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [came, google]);
  const flip = (c: Connection): void => {
    setList((l) => l.map((x) => (x.id === c.id ? { ...x, on: !c.on } : x)));
    void api.switchConnection(c.id, !c.on).then((r) => setList(r.connections), () => setList((l) => l.map((x) => (x.id === c.id ? c : x))));
  };
  const flipApp = (a: AiApp): void => {
    setApps((l) => l.map((x) => (x.name === a.name ? { ...x, on: !a.on } : x)));
    void api.switchApp(a.name, !a.on).then((r) => setApps(r.apps), () => setApps((l) => l.map((x) => (x.name === a.name ? a : x))));
  };
  const drop = (a: AiApp): void => {
    setAsking(null);
    setApps((l) => l.filter((x) => x.name !== a.name));
    void api.dropApp(a.name).then((r) => setApps(r.apps), () => void api.apps().then(setApps));
  };
  const linked = apps.filter((a) => a.linked);
  if (!list.length && !linked.length) return null;
  return <ul className="conns" aria-label="Connected">{linked.map((a) => <AppRow key={'app:' + a.name} app={a} asking={asking === a.name} onFlip={() => flipApp(a)} onAsk={() => setAsking(a.name)} onDrop={() => drop(a)} />)}{list.map((c) => <li key={c.id} data-on={c.on}>
    <span className="conn-face">{face(c.name)}</span>
    <span className="conn-name">{c.name}</span>
    {c.fix
      // Not working, or not connected yet: one tap on the mark goes to Google; it has no switch until it works.
      ? <a className="tap fix" href="/auth/google/workspace/start" aria-label={`${c.fix === 'connect' ? 'Connect' : 'Reconnect'} ${c.name}`} data-fix={c.fix}>{c.fix === 'connect' ? PLUS : REDO}</a>
      : <button className="conn-switch" type="button" role="switch" aria-checked={c.on} aria-label={c.name} onClick={() => flip(c)}><Switch /></button>}
  </li>)}</ul>;
}
