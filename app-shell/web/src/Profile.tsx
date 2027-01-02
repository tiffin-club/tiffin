import { Ambient } from './Light.js';
import { Suspense, useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { useLeaves } from './falls.js';
import { Agents } from './Agents.js';
import { tintOf } from './initial.js';
import { appsNow, YOUNG_MS } from './apps.js';
import { chooseLook, currentChoice, currentLook, type Choice } from './look.js';
import { GL } from './glass.js';
import { onGlass, slideButtons, slideGlass } from './glassway.js';
import { leadGlass } from './leadglass.js';
import { AGENTS, Connect } from './Connect.js';
import { PasteAgent } from './PasteAgent.js';
import { api, feed, type HermesView, type Marks, type Me, type PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { type Card, Face } from './CoverGrid.js';
import { HermesMark } from './HermesMark.js';
import { HermesPage, Plugins, Tokens } from './later.js';
import { Linkup } from './Linkup.js';
import { Tones } from './Tones.js';
import { TurnPicker, turnName, turnWord } from './Turnings.js';
import type { Turning } from './turning.js';
import { Back, GoogleG, Grid } from './icons.js';
import { Hidden } from './Hidden.js';
import { Trash } from './Trash.js';
import { Permissions } from './Permissions.js';
import { Templates } from './Templates.js';
import { seatName } from './seat.js';
import { Switch } from './Switch.js';
import { appsLine } from './appsline.js';
import { backCloses } from './opener.js';

/*
 * What a person can set, on one page (the screen design's): their AIs first, what happens to a new work, how the app looks, then
 * the rest of their account. Their face and name stand at its head, pressed to change them, with the way to their own page beside.
 * What needs more room (the connected apps, what was put away, the page turn) opens inside it and Back returns the way it came.
 * Signed out it is what needs no one, with the way in on top. State is carried by shape, not by sentences; every change is saved
 * as it is made, the screen first.
 */
type Page = 'main' | Kept | 'apps' | 'plugins' | 'hermes' | 'appearance' | 'turn' | 'journal' | 'trash' | 'hidden' | 'templates';
const TITLE: Record<Page, string> = { main: 'Settings', favorite: 'Favorites', like: 'Liked', apps: 'AI apps', plugins: 'Plugins', hermes: 'Hermes', appearance: 'Tone', turn: 'Page turn', journal: 'Journal tokens', trash: 'Trash', hidden: 'Hidden', templates: 'Templates' };
type Kept = 'like' | 'favorite';
/** The cards a shelf shows before the rest is a tap away: two rows on a phone, one on a wide screen. */

const I = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const CHEVRON = <svg {...I} className="pf-chev"><path d="M9 5l7 7-7 7" /></svg>;
const CHECK = <svg {...I} width={18} height={18} strokeWidth={2}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

/** A square photo, small: what the server keeps (src/account/profile.ts). */
async function squarePhoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height), c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('NO_IMAGE'))), 'image/jpeg', 0.85));
}

export interface ProfileProps {
  me: Me; marks: Marks; hermes: HermesView | null; onHermesOff: (name: string) => Promise<void>;
  /** Opened on Profile → Hermes (a QR the phone's camera opened, or "Hermes" answered in the first talk), with that QR's link. */
  start?: 'hermes'; link?: { link: string; host: string; code: string } | null; onSeated: () => void;
  /** How the pages turn up and down (turning.ts), and the talk's language for the row's one word. */
  turning: Turning; onTurning: (t: Turning) => void; ko: boolean;
  onBack: () => void;
  /** A work played along the shelf it stands in; their own page, as others see it. */
  onOpen: (line: PageInfo[], id: string) => void; onYours: () => void; /** A work of an agent's record is played. */ onPlayed: (ids: string[], id: string) => void; /** A work's line is opened from there. */ onLined: (id: string) => void;
  /** The picture the look is tried on: a work of theirs, else the Lounge's first. */
  sample?: string;
  /** A page shown in Mine again from Profile → Hidden: Mine's covers are fetched again. */
  onMineChanged: () => void;
  /** The journal's page, made the first time (src/squirrel/page.ts): opened in Focus once the strip has it. */
  onJournal: (page: string) => void;
  onChanged: () => Promise<void>;
  /** What a work may have of the phone was changed. */ onMay: () => void;
  onLogout: () => void; onDelete: () => void; onSay: (title: string) => void;
  /** Signed out: the test person's way in (the talk takes it from there). */
  onTest: () => void;
}

export function Profile(p: ProfileProps): JSX.Element {
  const person = p.me.person;
  const [page, setPage] = useState<Page>(p.start ?? 'main');
  const [confirm, setConfirm] = useState(false), [perms, setPerms] = useState(false);
  const [look, setLook] = useState<Choice>(currentChoice);
  const [apps, setApps] = useState<string[] | null>(null);
  useEffect(() => {
    if (page !== 'main' || !person) return;
    let on = true;
    void appsNow(YOUNG_MS).then((c) => { if (on && c) setApps([...new Set(c.filter((a) => a.live).map((a) => a.name))]); });
    return () => { on = false; };
  }, [page, person?.email]);
  // The works kept, asked for once the page is open; until they come their places stand.
  const [kept, setKept] = useState<Partial<Record<Kept, PageInfo[]>>>({});
  useEffect(() => {
    if (!person) return;
    let on = true;
    for (const k of ['favorite', 'like'] as const) if (p.marks[k].length) void feed(k).then((ps) => { if (on) setKept((was) => ({ ...was, [k]: ps })); }, () => undefined);
    return () => { on = false; };
  }, [person?.email]);
  const back = (): void => (page === 'main' ? p.onBack() : setPage('main'));
  // Escape and the system's back go the way of the button in its head: out of a page of it, then out of it (review 12-23: Escape did nothing, and back left the site).
  const backNow = useRef(back); backNow.current = back;
  useEffect(() => backCloses(p.onBack), []);
  useEffect(() => (page === 'main' ? undefined : backCloses(() => setPage('main'))), [page]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.defaultPrevented) backNow.current(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const works = (k: Kept): (Card | null)[] => kept[k]?.map((w): Card => ({ key: w.id, name: w.title, label: w.title, faces: [faceOf(w, w.title)], go: () => p.onOpen(kept[k]!, w.id) })) ?? p.marks[k].map(() => null);
  const main = page === 'main', failed = (): void => p.onSay('That did not go through');

  const title = page === 'turn' ? turnWord(p.ko) : TITLE[page];
  const all = useRef<HTMLDivElement>(null); useLeaves(all, { x: 24 });
  return <div ref={all} className="pf" role="dialog" aria-label={title}>
    <Ambient of={p.sample ? { id: 'sample', picture: p.sample, color: '' } : undefined} light={(look === 'system' ? currentLook() : look) === 'light'} />
    <div className="pf-head">
      <button className="tap pf-back" type="button" aria-label="Back" onClick={back}><Back /></button>
      {main && person ? <Account me={person} onChanged={p.onChanged} onSay={p.onSay}><button className="tap pf-yours" type="button" aria-label="Your page" onClick={p.onYours}><Grid /></button></Account> : <h1>{title}</h1>}
    </div>
    <div className="pf-body" key={page} data-set={main ? '' : undefined} data-works={page === 'favorite' || page === 'like' ? '' : undefined}>
      {(page === 'favorite' || page === 'like') && <Works list={works(page)} />}
      {main && <div className="set">
        <div>
          {person ? <>
            <h2>Your AIs</h2>
            <PasteDial onApp={() => setPage('apps')} />
            <Agents onPlay={p.onPlayed} onLine={p.onLined} />
            <Row label="AI apps" value={apps ? appsLine(apps) : ''} chevron onClick={() => setPage('apps')} />
            <h2>Your works</h2>
            {p.me.onlyMe !== undefined && <Turn label="To the Lounge" was={!p.me.onlyMe} set={(on) => api.onlyMe(!on)} onChanged={p.onChanged} onSay={p.onSay} />}
            {p.me.spins !== undefined && <Turn label="Spin-offs" was={p.me.spins} set={api.spins} onChanged={p.onChanged} onSay={p.onSay} />}
            <SpinAll onSay={p.onSay} />
            {p.me.changesWait !== undefined && <Turn label="Changes wait for my yes" was={p.me.changesWait} set={api.changesWait} onChanged={p.onChanged} onSay={p.onSay} />}
            {(['favorite', 'like'] as const).map((k) => p.marks[k].length > 0 && <Row key={k} label={TITLE[k]} value={p.marks[k].length} chevron onClick={() => setPage(k)} />)}
            <Row label="Hidden" chevron onClick={() => setPage('hidden')} />
            <Row label="Trash" chevron onClick={() => setPage('trash')} />
          </> : (p.me.google || p.me.test) && <div className="pf-group">
            {p.me.google && <Row icon={<GoogleG />} label="Continue with Google" chevron={false} onClick={() => location.assign('/auth/google/start')} />}
            {p.me.test && <Row label="Continue as a test person" chevron={false} onClick={p.onTest} />}
          </div>}
        </div>
        <div>
          <h2>Look</h2>
          <Sample cover={p.sample} />
          <div className="pf-seg" role="radiogroup" aria-label="Light or dark">
            {([['system', 'System'], ['light', 'Light'], ['dark', 'Dark']] as const).map(([id, label]) =>
              <button key={id} className="tap" type="button" role="radio" aria-checked={look === id} onClick={() => { chooseLook(id); setLook(id); dispatchEvent(new Event('tiffin:glass')); }}>{label}</button>)}
          </div>
          <Glass cover={p.sample} />
          <Buttons />
          {/* The turn and the tone have their own pages: their names here, what there is to try there. */}
          <Row label={turnWord(p.ko)} value={turnName(p.turning, p.ko)} chevron onClick={() => setPage('turn')} />
          {(look === 'dark' || (look === 'system' && currentLook() === 'dark')) && <Row label="Tone" chevron onClick={() => setPage('appearance')} />}
          <h2>Account</h2>
          {person && <>
            {p.me.agents && <Row label="Hermes" value={p.hermes?.seats.map((s) => seatName(s.name)).join(' · ') ?? ''} chevron onClick={() => setPage('hermes')} />}
            {p.me.agents && <Row label="Plugins" chevron onClick={() => setPage('plugins')} />}
            {p.me.agents && <Row label="Open journal" onClick={() => void api.journal().then((j) => { if (j.page) p.onJournal(j.page); }, failed)} />}
            {p.me.agents && <Row label="Journal tokens" chevron onClick={() => setPage('journal')} />}
          </>}
          <Row label="Permissions" chevron onClick={() => setPerms(true)} />
          {person && <>
            {person.topics.length > 0 && <Row label="Forget what I told" onClick={() => void api.about([]).then(p.onChanged, failed)} />}
            {person.picture && <Row label="Remove photo" onClick={() => void api.removePhoto().then(p.onChanged, failed)} />}
            <Row label="Log out" value={person.email} onClick={p.onLogout} />
            <Row label="Delete my data" red onClick={() => setConfirm(true)} />
          </>}
        </div>
        {/* What is read, and nothing to set: apart from what is set, at the foot. */}
        <p className="set-read"><a className="tap" href="https://tiffin.club/privacy" target="_blank" rel="noopener">Privacy</a><a className="tap" href="https://tiffin.club/terms" target="_blank" rel="noopener">Terms</a></p>
      </div>}
      {page === 'appearance' && <section className="pf-sec settings-tone" aria-label="Tone"><Tones /></section>}
      {page === 'turn' && <section className="pf-sec settings-turn" aria-label={turnWord(p.ko)}>
        <TurnPicker on={p.turning} ko={p.ko} onPick={p.onTurning} />
      </section>}
      {page === 'apps' && <Linkup google={p.me.agents} />}
      {page === 'trash' && <Trash onBack={() => void p.onChanged()} />}
      {page === 'hidden' && <Hidden onShown={p.onMineChanged} />}
      {page === 'templates' && <Templates onRemixed={p.onJournal} onSay={p.onSay} />}
      <Suspense fallback={null}>
        {page === 'journal' && <Tokens onSay={p.onSay} />}
        {page === 'plugins' && <Plugins hermes={p.hermes} onHermes={() => setPage('hermes')} />}
        {page === 'hermes' && <HermesPage hermes={p.hermes} onOff={p.onHermesOff} link={p.link} onSeated={p.onSeated} />}
      </Suspense>
    </div>
    {perms && <Permissions onChanged={p.onMay} onClose={() => setPerms(false)} />}
    {confirm && <><button className="tap pf-veil" type="button" aria-label="Cancel" onClick={() => setConfirm(false)} />
      <div className="pf-sheet" data-wipe="" role="alertdialog" aria-labelledby="pf-wipe">
        <b id="pf-wipe">Delete your works, words and account</b>
        <Hold label="Hold to delete my data" onHeld={() => { setConfirm(false); p.onDelete(); }} />
        <button className="tap pf-cancel" type="button" onClick={() => setConfirm(false)}>Keep them</button>
      </div></>}
  </div>;
}

/** Works as cards, in rows. Null: a card's place, until it comes. */
const Works = ({ list, children }: { list: (Card | null)[]; children?: ReactNode }): JSX.Element => <div className="pf-works">
  {list.map((c, i) => (c ? <Face key={c.key} c={c} /> : <span key={i} className="cover" aria-hidden="true"><i className="cover-face" /><span className="cover-tag" /></span>))}
  {children}
</div>;

/** One press for the works that were in the Lounge before it opened a work to spin-offs by itself (src/page/door.ts); there while there is any. Turned, it stays to be turned back. */
function SpinAll({ onSay }: { onSay: (title: string) => void }): JSX.Element | null {
  const [left, setLeft] = useState(0), [ids, setIds] = useState<string[] | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; void api.spinsLeft().then((n) => { if (on) setLeft(n); }, () => undefined); return () => { on = false; }; }, []);
  if (!left) return null;
  const turn = (): void => {
    if (busy) return;
    const was = ids; setBusy(true); setIds(was ? null : []);
    void api.spinAll(was ?? undefined).then((x) => setIds(was ? null : x), () => { setIds(was); onSay('That did not go through'); }).finally(() => setBusy(false));
  };
  return <button className="tap pf-row" type="button" role="switch" aria-checked={ids !== null} onClick={turn}>
    <span className="pf-label">Spin-offs in the Lounge</span><span className="pf-val">{left}</span><Switch />
  </button>;
}

/** One switch, turned at once and put back where it was refused. */
function Turn({ label, was, set, onSay, onChanged }: { label: string; was: boolean; set: (on: boolean) => Promise<unknown>; onSay: (title: string) => void; onChanged: () => void }): JSX.Element {
  const [on, setOn] = useState(was);
  const turn = (): void => { setOn(!on); void set(!on).then(onChanged, () => { setOn(on); onSay('That did not go through'); }); };
  return <button className="tap pf-row" type="button" role="switch" aria-checked={on} onClick={turn}><span className="pf-label">{label}</span><Switch /></button>;
}

/** The dial of the AIs, and under it the line to paste into any of them. */
const PasteDial = ({ onApp }: { onApp: () => void }): JSX.Element => <Connect onApp={onApp} row={<PasteAgent />} />;

const face = (cover: string | undefined): { backgroundImage: string } | undefined => (cover ? { backgroundImage: `url("${cover}")` } : undefined);
/** The glass over a work, as it now stands: what the choices under it change. */
function Sample({ cover }: { cover?: string }): JSX.Element {
  const play = useRef<HTMLSpanElement>(null), ais = useRef<HTMLSpanElement>(null);
  useEffect(() => leadGlass(play.current, ais.current) ?? undefined, [cover]);
  return <div className="pf-sample" aria-hidden="true"><i className="card" style={face(cover)} />
    <span className="pf-s1" ref={play}><svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.2-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z" /></svg>Play</span>
    <span className="pf-s2" ref={ais}>{AGENTS.slice(0, 2).map((a) => <i key={a.id}>{a.face}</i>)}</span></div>;
}
/** From clear to solid: it shows as it slides and is kept when it is let go. */
function Glass({ cover }: { cover?: string }): JSX.Element {
  const [z, setZ] = useState(GL.z);
  useEffect(() => onGlass(() => setZ(GL.z)), []);
  const keep = (): void => slideGlass(GL.z, true);
  return <div className="pf-slide">{[0, 1, 2].map((i) => <i key={i} style={i < 2 ? face(cover) : undefined} />)}
    <input type="range" min={0} max={1} step={.01} value={z} aria-label="Glass, from clear to solid" onChange={(e) => slideGlass(+e.target.value)} onPointerUp={keep} onKeyUp={keep} onBlur={keep} /></div>;
}

/** How large the buttons are: the ones over the work above it show it as it slides. */
function Buttons(): JSX.Element {
  const [q, setQ] = useState(GL.q);
  useEffect(() => onGlass(() => setQ(GL.q)), []);
  const keep = (): void => slideButtons(GL.q, true);
  return <div className="pf-slide" data-buttons=""><i />
    <input type="range" min={.92} max={1.3} step={.01} value={q} aria-label="Size of the buttons" onChange={(e) => slideButtons(+e.target.value)} onPointerUp={keep} onKeyUp={keep} onBlur={keep} /></div>;
}

/** What cannot be taken back is held, not pressed: let go before it is full and nothing has happened. */
function Hold({ label, onHeld }: { label: string; onHeld: () => void }): JSX.Element {
  const [on, setOn] = useState(false), held = useRef(onHeld); held.current = onHeld;
  useEffect(() => { if (!on) return; const t = setTimeout(() => { setOn(false); navigator.vibrate?.(8); held.current(); }, 1200); return () => clearTimeout(t); }, [on]);
  const off = (): void => setOn(false);
  return <button className="pf-danger" type="button" data-on={on ? '' : undefined} onPointerDown={(e) => { if (e.isPrimary && !e.button) setOn(true); }} onPointerUp={off} onPointerCancel={off} onPointerLeave={off} onKeyUp={off} onBlur={off}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOn(true); } }} onContextMenu={(e) => e.preventDefault()}><span>{label}</span></button>;
}

/** One row of a group: what it is, what it holds, and (when it leads somewhere) a chevron. */
function Row({ icon, label, value, onClick, red, chevron = false }: { icon?: ReactNode; label: string; value?: string | number; onClick?: () => void; red?: boolean; chevron?: boolean }): JSX.Element {
  const inner = <>{icon}<span className="pf-label">{label}</span>
    {value !== undefined && value !== '' && <span className="pf-val">{value}</span>}
    {chevron && CHEVRON}</>;
  return <button className="tap pf-row" type="button" data-red={red || undefined} onClick={onClick}>{inner}</button>;
}

/**
 * Who you are here: Google's name is only where it starts. Tap the name to change it in place; cleared, it goes back
 * to Google's. Tap the picture to change it. Both answer at once and go back if the server refuses.
 */
function Account({ me, onChanged, onSay, children }: { children?: ReactNode; me: NonNullable<Me['person']>; onChanged: () => Promise<void>; onSay: (t: string) => void }): JSX.Element {
  const [edit, setEdit] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [photo, setPhoto] = useState(false);
  useEffect(() => { setShown(null); }, [me.name]);
  const save = async (): Promise<void> => {
    if (edit === null) return;
    const t = edit.trim();
    setEdit(null);
    if (t === me.name) return;
    setShown(t || me.googleName);
    try { await api.name(t); await onChanged(); } catch { setShown(null); onSay('That name did not go through'); }
  };
  const pick = (f: File | undefined): void => {
    if (!f) return;
    setPhoto(true);
    void squarePhoto(f).then(api.photo).then(onChanged).catch(() => onSay('That photo did not go through')).finally(() => setPhoto(false));
  };
  const name = shown ?? me.name;
  return <div className="pf-me">
    <label className={'tap pf-photo' + (photo ? ' pulse' : '')} aria-label="Change photo" aria-busy={photo}>
      {me.picture ? <img src={me.picture} alt="" width={40} height={40} referrerPolicy="no-referrer" /> : <span aria-hidden="true" style={{ background: tintOf(name) }}>{name.slice(0, 1)}</span>}
      <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pick(f); }} /></label>
    {edit === null
      ? <button className="tap pf-name" type="button" aria-label={`Name shown as ${name}. Change it`} onClick={() => setEdit(name)}>
        {name ? `@${name}` : me.email}</button>
      : <form className="pf-field" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <input aria-label="Name others see" value={edit} maxLength={40} autoFocus placeholder={me.googleName} onChange={(e) => setEdit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEdit(null); } }} />
        <button className="tap" type="submit" aria-label="Save name">{CHECK}</button>
      </form>}
    {edit === null && children}
  </div>;
}

