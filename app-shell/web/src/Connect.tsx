import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { arrived } from './arrived.js';
import { appsNow, YOUNG_MS } from './apps.js';
import { AGENT_LINKS, dyeOf, markFor, type AgentLink } from './agents.js';

/*
 * Connecting an AI app to tiffin (Campsite Studio's address and turning dial, "MCP 연결 누르면 나오면 좋겠어"),
 * ported from Campsite (web/src/McpPanel.tsx). The address the app connects to, then a dial of the apps that take it.
 * A connected app's mark is lit; tapping it then opens a new chat there instead of adding it a second time.
 */
export const McpLogo = ({ size = 14 }: { size?: number }): JSX.Element =>
  // The Model Context Protocol's own mark (modelcontextprotocol/docs/logo), drawn in the current colour.
  <svg width={size} height={size} viewBox="10 10 180 180" fill="none" stroke="currentColor" strokeWidth="12" strokeLinecap="round" aria-hidden="true">
    <path d="M25 97.8528L92.8823 29.9706C102.255 20.598 117.451 20.598 126.823 29.9706V29.9706C136.196 39.3431 136.196 54.5391 126.823 63.9117L75.5581 115.177" />
    <path d="M76.2653 114.47L126.823 63.9117C136.196 54.5391 151.392 54.5391 160.765 63.9117L161.118 64.2652C170.491 73.6378 170.491 88.8338 161.118 98.2063L99.7248 159.6C96.6006 162.724 96.6006 167.789 99.7248 170.913L112.331 183.52" />
    <path d="M109.853 46.9411L59.6482 97.1457C50.2757 106.518 50.2757 121.714 59.6482 131.087V131.087C69.0208 140.459 84.2168 140.459 93.5894 131.087L143.794 80.8822" />
  </svg>;

const I = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const COPY = <svg {...I}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;
const DONE = <svg {...I} strokeWidth={1.8}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const mark = (d: string): JSX.Element => <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg>;

/** The apps that take tiffin's address, with their marks (agents.ts holds where each adds a connector). */
export type Agent = AgentLink & { face: JSX.Element };
export const AGENTS: Agent[] = AGENT_LINKS.map((a) => ({ ...a, face: mark(markFor(a.name)!) }));

/** Fired on the window when an app has just been connected; the talk answers it (App.tsx). */
export const CONNECTED = 'tiffin:connected';

/** `still`: the marks in a row at rest, one tap each, where something else turns (opening/Room.tsx). */
export function Connect({ still = false, bare = false, row, onApp, onHue }: { still?: boolean; /** Beside the line to paste (PasteAgent), no address stands: the marks copy it. */ bare?: boolean;
  /** In the settings: each app on its own colour, and under the dial one row, `row` until an app is lifted, which then stands there itself. */ row?: ReactNode; /** One of theirs is opened. */ onApp?: () => void; /** The hue of the one that was here last, for the cloth this hangs on. */ onHue?: (hue: string | undefined) => void } = {}): JSX.Element {
  const url = location.origin + '/mcp';
  const [said, setSaid] = useState<{ id: string; text: string } | null>(null);
  const timer = useRef(0);
  const say = (id: string, text: string): void => { setSaid({ id, text }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSaid(null), 2400); };
  // P1-10 (audit 12-21): a copy the browser refused said nothing; it says so now, and the address stays on screen to select.
  const copy = (id: string, text: string, done: string): void => {
    if (!navigator.clipboard) { say(id === 'url' ? 'url-no' : id, 'Not copied'); return; }
    void navigator.clipboard.writeText(text).then(() => say(id, done), () => say(id === 'url' ? 'url-no' : id, 'Not copied'));
  };
  // Which apps this person connected, read again whenever they come back from an app.
  const [apps, setApps] = useState<{ name: string; live: boolean; at?: number }[]>([]);
  const [lifted, setLifted] = useState<number | null>(null);
  // An app that is live now and was not at the last reading has just been connected: the talk is told, so the agent speaks first (App.tsx).
  const live = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ask = (old?: number): void => { if (document.visibilityState === 'visible') void appsNow(old).then((c) => {
      if (!c) return;
      const { now, fresh } = arrived(live.current, c);
      if (fresh) window.dispatchEvent(new Event(CONNECTED));
      live.current = now;
      setApps(c); onHue?.(dyeOf([...c].filter((x) => x.live && dyeOf(x.name)).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.name)?.[1]);
    }); }, read = (): void => ask();
    ask(YOUNG_MS);
    document.addEventListener('visibilitychange', read);
    return () => { document.removeEventListener('visibilitychange', read); clearTimeout(timer.current); };
  }, []);
  const stateOf = (a: Agent): 'on' | 'stale' | 'off' => { const mine = apps.filter((x) => a.seen.test(x.name)); return mine.some((x) => x.live) ? 'on' : mine.length ? 'stale' : 'off'; };
  const Row = still ? Still : Dial;
  const go = (i: number): void => {
    const a = AGENTS[i]!, on = stateOf(a) === 'on';
    if (on && onApp) { onApp(); return; }
    if (!on && a.copy) copy(a.id, url, `Copied · paste it in ${a.name}`);
    window.open(on ? a.chat : a.add(url), '_blank', 'noopener');
  };
  if (row !== undefined) {
    const a = lifted === null ? null : AGENTS[lifted]!, last = a ? Math.max(0, ...apps.filter((x) => x.live && a.seen.test(x.name)).map((x) => x.at ?? 0)) : 0;
    return <div className="mcp" data-row="" aria-label="Connect an AI app">
      <Dial count={AGENTS.length} step={84} first={AGENTS.findIndex((x) => stateOf(x) === 'on')} onLift={setLifted} label={(i) => `${AGENTS[i]!.name}${stateOf(AGENTS[i]!) === 'on' ? ', connected' : ''}`} go={go}
        item={(i) => { const x = AGENTS[i]!, at = stateOf(x); return { id: x.id, on: at === 'on', stale: at === 'stale', hit: false, face: <i className="by-ai" data-ai={at === 'off' ? undefined : x.id === 'chatgpt' ? 'gpt' : x.id}>{x.face}</i> }; }} />
      {!a ? row : stateOf(a) === 'on'
        ? <button className="tap mcp-at" type="button" onClick={onApp}><span>{a.name}{last > 0 && <small>Last here {new Date(last).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</small>}</span><svg {...I} width={18} height={18}><path d="M9 5l7 7-7 7" /></svg></button>
        : <div className="mcp-at"><span>{a.name}<small role="status">{said?.id === a.id ? said.text : `What you say, your files and the work go to ${a.name}`}</small></span><button className="tap mcp-in" type="button" onClick={() => go(lifted!)}>Connect<svg {...I}><path d="M7 17L17 7M9 7h8v8" /></svg></button></div>}
    </div>;
  }
  return <div className="mcp" aria-label="Connect an AI app">
    <Row count={AGENTS.length}
      label={(i) => { const a = AGENTS[i]!; return stateOf(a) === 'on' ? `${a.name} is connected. Open a new chat` : a.copy ? `Copy the address and open ${a.name}` : `Connect ${a.name}`; }}
      item={(i) => { const a = AGENTS[i]!; return { id: a.id, on: stateOf(a) === 'on', stale: stateOf(a) === 'stale', hit: said?.id === a.id, face: <span className="mcp-app" data-id={a.id}>{a.face}</span> }; }}
      go={go} />
    {!still && !bare && <button className="tap mcp-url" type="button" aria-label={`Copy ${url}`} onClick={() => copy('url', url, 'Copied')}>
      <McpLogo size={14} /><code>{url.replace(/^https?:\/\//, '')}</code>{said?.id === 'url' ? DONE : COPY}</button>}
    <div className="mcp-said" role="status">{said && said.id !== 'url' ? said.text : ''}</div>
  </div>;
}

/*
 * The apps as a dial (Campsite, owner 12-01: turn it like a dial, two taps to go in). An endless ring of marks that turns
 * by itself, slowly; a finger spins it with the momentum it was let go with. The first tap brings an app to the middle
 * and lifts it; a tap on the lifted app opens it. Left alone, it settles back and turns again. Reduced motion: still.
 */
const WIDTH = 76;
type DialItem = { id: string; on: boolean; stale?: boolean; hit: boolean; face: JSX.Element };
type Marks = { count: number; item: (i: number) => DialItem; label: (i: number) => string; go: (i: number) => void };
const Still = ({ count, item, label, go }: Marks): JSX.Element => <div className="mcp-still">{Array.from({ length: count }, (_, i) => { const it = item(i); return <button key={it.id} className="tap mcp-icon" type="button" aria-label={label(i)} data-on={it.on} data-stale={it.stale || undefined} data-hit={it.hit} onClick={() => go(i)}>{it.face}</button>; })}</div>;
function Dial({ count, item, label, go, step: STEP = WIDTH, first, onLift }: Marks & { step?: number; /** The one that starts in the middle, once it is known. */ first?: number; onLift?: (i: number | null) => void }): JSX.Element {
  const ring = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null);
  const swept = useRef(0), pos = useRef(0), vel = useRef(0), target = useRef<number | null>(null), drag = useRef<{ x: number; t: number; moved: number } | null>(null);
  const [armed, setArmed] = useState<number | null>(null);
  const armedRef = useRef<number | null>(null); armedRef.current = armed;
  useEffect(() => { onLift?.(armed); }, [armed]);
  const idle = useRef(0), near = useRef(false);
  const W = count * STEP;
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, last = performance.now();
    const frame = (now: number): void => {
      const dt = Math.min(48, now - last); last = now;
      if (!drag.current) {
        if (target.current !== null) {
          const d = target.current - pos.current; pos.current += d * Math.min(1, dt / 90); if (Math.abs(d) < .3) { pos.current = target.current; target.current = null; }
        } else if (Math.abs(vel.current) > .02) { pos.current += vel.current * dt; vel.current *= Math.pow(.94, dt / 16); }
        // P1-10: it holds still under a mouse or the keyboard's focus, so an app can be taken without chasing it.
        else if (armedRef.current === null && !near.current && !still) pos.current += dt * .028;
      }
      const w = ((pos.current % W) + W) % W;
      if (track.current) track.current.style.transform = `translate3d(${-(W + w)}px,0,0)`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [W]);
  /** Bring copy k (an index into the three laid sets) to the middle of the ring. */
  const centre = (k: number): void => {
    const box = ring.current?.clientWidth ?? 0;
    const want = k * STEP + STEP / 2 - W - box / 2;
    const w = ((pos.current % W) + W) % W, base = pos.current - w;
    let t = base + (((want % W) + W) % W);
    if (t - pos.current > W / 2) t -= W;
    if (pos.current - t > W / 2) t += W;
    vel.current = 0; target.current = t;
  };
  const rest = (): void => { clearTimeout(idle.current); idle.current = window.setTimeout(() => setArmed(null), 5000); };
  const tap = (k: number): void => {
    const i = k % count;
    if (armed === i) { setArmed(null); go(i); return; }
    setArmed(i); centre(k); rest();
  };
  const begun = useRef(false);
  useEffect(() => { if (first === undefined || first < 0 || begun.current) return; begun.current = true; if (armedRef.current !== null || drag.current || pos.current > STEP) return; centre(first + count); if (target.current !== null) { pos.current = target.current; target.current = null; } }, [first]);
  useEffect(() => () => clearTimeout(idle.current), []);
  return <div className="mcp-row" ref={ring} data-armed={armed !== null || undefined}
    onPointerEnter={(e) => { if (e.pointerType === 'mouse') near.current = true; }} onPointerLeave={() => { near.current = false; }}
    onFocus={() => { near.current = true; }} onBlur={() => { near.current = false; }}
    onPointerDown={(e) => { drag.current = { x: e.clientX, t: performance.now(), moved: 0 }; target.current = null; vel.current = 0; }}
    onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, now = performance.now(); pos.current -= dx; vel.current = -dx / Math.max(8, now - d.t); d.moved += Math.abs(dx); d.x = e.clientX; d.t = now; if (d.moved > 6 && armed !== null) setArmed(null); }}
    onPointerUp={() => { const d = drag.current; drag.current = null; swept.current = d?.moved ?? 0; if (d && d.moved <= 6) vel.current = 0; }}
    onPointerCancel={() => { drag.current = null; }}>
    <div className="mcp-track" ref={track}>{Array.from({ length: count * 3 }, (_, k) => {
      const i = k % count, it = item(i), real = k >= count && k < count * 2;
      return <button key={it.id + k} className="tap mcp-icon" type="button" aria-hidden={!real || undefined} tabIndex={real ? undefined : -1}
        aria-label={armed === i ? label(i) : `${label(i)} (tap again to open)`} data-on={it.on} data-stale={it.stale || undefined} data-hit={it.hit} data-armed={armed === i || undefined}
        onClick={(e) => { if (swept.current > 6) { e.preventDefault(); swept.current = 0; return; } tap(k); }}>{it.face}</button>;
    })}</div>
  </div>;
}
