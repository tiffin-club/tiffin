import { useEffect, useRef, useState, type JSX } from 'react';
import { api } from './api.js';
import { Brolly } from './Brolly.js';
import { HermesMark } from './HermesMark.js';
import { Check, Copy } from './icons.js';
import { LOOK_MS, arrivalOf, waitOf } from './hermes.js';
import { Scan } from './Scan.js';

/*
 * Connecting a Hermes Agent, in Profile → Hermes alone (owner spec 2026-12-13): the line to run where it lives, the camera
 * on its QR, or its four letters; then its yes, and the wait until its gateway listens. It is the account's, so it never
 * stands in a tiffin's or a page's talk. `link` is a QR the phone's own camera opened (App.tsx), waiting for the yes.
 */
type Phase = { at: 'ask'; again?: string } | { at: 'link'; link: string; host: string; code: string } | { at: 'wait' | 'wake' | 'lost' | 'here'; host: string };

export function HermesConnect({ link, onSeated }: { link?: { link: string; host: string; code: string } | null; onSeated: () => void }): JSX.Element {
  const [phase, setPhase] = useState<Phase>(link ? { at: 'link', ...link } : { at: 'ask' });
  const [letters, setLetters] = useState('');
  const on = useRef(true);
  useEffect(() => () => { on.current = false; }, []);
  const install = `curl -fsSL ${location.origin}/hermes/install.sh | sh`;

  const seated = async (host: string): Promise<void> => {
    setPhase({ at: 'wait', host });
    for (let i = 1; on.current; i++) {
      const w = waitOf(i, arrivalOf(await api.hermes(), host));
      if (!on.current) return;
      if (w !== 'wait') setPhase({ at: w, host });
      if (w === 'here') { onSeated(); return; }
      if (w === 'lost') return;
      await new Promise((r) => setTimeout(r, LOOK_MS));
    }
  };
  const scanned = (l: string): void => {
    void api.hermesLink(l).then((r) => { if (on.current) setPhase(r ? { at: 'link', link: l, ...r } : { at: 'ask', again: 'That QR has expired.' }); });
  };
  const said = (): void => {
    const code = letters.trim();
    if (!code) return;
    setLetters('');
    void api.hermesCode(code).then((r) => {
      if (r.ok && r.name) { void seated(r.name); return; }
      setPhase({ at: 'ask', again: r.error === 'TOO_MANY' ? 'That’s enough tries for today.' : r.error === 'OFFLINE' ? 'You seem to be offline.' : 'Those letters don’t match.' });
    });
  };
  const answer = (yes: boolean): void => {
    if (phase.at !== 'link') return;
    const { link: l, host } = phase;
    if (!yes) { setPhase({ at: 'ask' }); void api.hermesAnswer(l, false); return; }
    setPhase({ at: 'wait', host });
    void api.hermesAnswer(l, true).then((ok) => { if (ok) void seated(host); else if (on.current) setPhase({ at: 'ask', again: 'That QR has expired.' }); });
  };

  return <div className="hc" data-at={phase.at}>
    {phase.at === 'ask' && <>
      {phase.again && <p className="hc-say">{phase.again}</p>}
      <Command text={install} />
      <Scan onFound={scanned} />
      <form className="pf-group hc-code" onSubmit={(e) => { e.preventDefault(); said(); }}>
        <input className="pf-row" type="text" inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={8} aria-label="Four letters" placeholder="Four letters" value={letters} onChange={(e) => setLetters(e.target.value)} />
        {/* P1-13 (audit 12-21): the letters went only by Enter; a phone's keyboard does not always offer one. */}
        <button className="tap hc-go" type="submit" disabled={letters.trim().length < 4}>Connect</button>
      </form>
    </>}
    {phase.at === 'link' && <>
      <p className="hc-say">{phase.host}<b className="hc-letters">{phase.code}</b></p>
      <div className="pf-group">
        <button className="tap pf-row" type="button" onClick={() => answer(true)}><span className="pf-label">Connect</span></button>
        <button className="tap pf-row" type="button" data-empty onClick={() => answer(false)}><span className="pf-label">Not now</span></button>
      </div>
    </>}
    {(phase.at === 'wait' || phase.at === 'wake') && <div className="hc-wait"><HermesMark size={36} /><span className="pf-label">{phase.host}</span><Brolly /></div>}
    {phase.at === 'wake' && <Command text="hermes gateway restart" />}
    {phase.at === 'lost' && <><p className="hc-say">{phase.host}</p><Command text={install} /></>}
    {phase.at === 'here' && <p className="hc-say">{phase.host} is here.</p>}
  </div>;
}

/** A line to run on another machine: its agent's picture (Hermes's unless told), the line, and one tap that copies it and says so by turning into a check. */
export function Command({ text, mark }: { text: string; mark?: JSX.Element }): JSX.Element {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1600); return () => clearTimeout(t); }, [done]);
  return <div className="cmd">
    {mark ?? <HermesMark size={32} />}
    <code>{text}</code>
    <button className="cmd-copy tap" type="button" aria-label="Copy" data-done={done || undefined} onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); }}>{done ? <Check /> : <Copy />}</button>
  </div>;
}
