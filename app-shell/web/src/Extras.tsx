import { useEffect, useState, type JSX } from 'react';
import { api, type HermesView } from './api.js';
import { HermesConnect } from './HermesConnect.js';
import { HermesMark } from './HermesMark.js';
import type { ProfileProps } from './Profile.js';
import { seatName } from './seat.js';

/* What only the agent version shows (hermes.tiffin.club, `me.agents`), in a file of its own: no other place fetches it (later.ts). */
export { Living } from './Living.js';
export { Plugins } from './Plugins.js';
export { hearingHere, readAhead, StageTalk, waitFor } from './StageTalk.js';

const I = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const PLUS = <svg {...I} width={14} height={14} strokeWidth={2}><path d="M12 5v14M5 12h14" /></svg>;
const COPY = <svg {...I} width={16} height={16}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;

/**
 * The tokens a shortcut, a vault script or an agent drops things into the journal with (src/squirrel/tokens.ts): each
 * shown once when made, with a copy; stopped for good with Stop. Five at most.
 */
export function Tokens({ onSay }: { onSay: (title: string) => void }): JSX.Element {
  const [list, setList] = useState<{ id: string; name: string; lastSeenAt: number | null }[] | null>(null);
  const [made, setMade] = useState<{ id: string; name: string; token: string } | null>(null);
  const [name, setName] = useState('');
  const load = (): void => { void api.ingestTokens().then(setList, () => setList([])); };
  useEffect(load, []);
  const mint = async (): Promise<void> => {
    const r = await api.mintToken(name.trim() || 'Shortcut').catch(() => ({ error: 'OFFLINE' }));
    if ('error' in r) { onSay(r.error === 'TOKEN_LIMIT' ? 'Five tokens is the most' : 'That did not go through'); return; }
    setMade({ id: r.id, name: r.name, token: r.token }); setName(''); load();
  };
  return <>
    {made && <div className="pf-group pf-token" aria-live="polite">
      <div className="pf-row"><span className="pf-label">{made.name}</span></div>
      <code className="pf-code">{made.token}</code>
      <button className="tap pf-row" type="button" onClick={() => void navigator.clipboard?.writeText(made.token).then(() => onSay('Copied'), () => undefined)}>{COPY}<span className="pf-label">Copy</span></button>
    </div>}
    <div className="pf-group">
      {(list ?? []).map((t) => <div key={t.id} className="pf-row"><span className="pf-label">{t.name || 'Token'}</span>
        <span className="pf-val">{t.lastSeenAt ? new Date(t.lastSeenAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span>
        <button className="tap pf-off" type="button" onClick={() => void api.stopToken(t.id).then(() => { if (made && made.id === t.id) setMade(null); load(); })}>Stop</button></div>)}
      {(list?.length ?? 0) < 5 && <form className="pf-row" onSubmit={(e) => { e.preventDefault(); void mint(); }}>
        <span className="pf-disc pf-plus">{PLUS}</span>
        <input className="pf-input" aria-label="Token name" placeholder="New token" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="tap pf-make" type="submit">Create token</button>
      </form>}
    </div>
  </>;
}

/*
 * The person's Hermes Agents (src/hermes/gateway.ts): each machine connected, lit while it is listening, and the way to
 * let one go, and the way to connect one: here alone, never in a tiffin's talk (owner spec 2026-12-13, HermesConnect.tsx).
 */
export function HermesPage({ hermes, onOff, link, onSeated }: { hermes: HermesView | null; onOff: (name: string) => Promise<void>; link?: ProfileProps['link']; onSeated: () => void }): JSX.Element {
  return <>
    {Boolean(hermes?.seats.length) && <div className="pf-group">
      {hermes!.seats.map((s) => <div key={s.name} className="pf-row"><span className="hm-av"><HermesMark size={36} /><i data-on={s.live || undefined} aria-label={s.live ? 'listening' : 'away'} /></span><span className="pf-label">{seatName(s.name)}</span>
        <span className="pf-val">{s.live ? 'Listening' : 'Away'}</span>
        <button className="tap pf-off" type="button" onClick={() => void onOff(s.name)}>Disconnect</button></div>)}
    </div>}
    <HermesConnect link={link} onSeated={onSeated} />
  </>;
}
