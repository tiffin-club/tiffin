import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { chooseLook, currentLook, type Look } from './look.js';
import { api, type Cover, type HermesView, type Marks, type Me, type PlanView } from './api.js';
import { inkOn } from './badge.js';
import { HermesMark } from './HermesMark.js';
import { HermesConnect } from './HermesConnect.js';
import { Linkup } from './Linkup.js';
import { Tones } from './Tones.js';
import { TurnPicker, turnName, turnWord } from './Turnings.js';
import type { Turning } from './turning.js';
import { Chapters, GoogleG, Heart, Hide, Star, Trash as TrashIcon } from './icons.js';
import { Hidden } from './Hidden.js';
import { Trash } from './Trash.js';
import { Templates } from './Templates.js';
import { seatName } from './seat.js';
import { appsLine } from './appsline.js';

/*
 * Settings, as campsite.ing has them ("동물빼고 다 가지고와", everything but the animals), ported from
 * Campsite's Profile.tsx: who you are here, what you kept, your tiffins, how the app opens, the AI apps and the plan the
 * agent runs on, then the papers and the way out. One page; AI apps and ChatGPT open inside it and Back returns.
 * Signed out, it is the same page with what needs a person left out, and the way in on top: You is a door either way. Every row is real. State is carried by shape (a switch, a filled pill, a dimmed row), not by sentences; every change
 * is saved as it is made, the screen first.
 */
type Page = 'main' | 'apps' | 'plan' | 'hermes' | 'appearance' | 'tiffins' | 'turn' | 'journal' | 'trash' | 'hidden' | 'templates';
const TITLE: Record<Page, string> = { main: 'Profile', apps: 'AI apps', plan: 'ChatGPT', hermes: 'Hermes', appearance: 'Look & Tone', tiffins: 'Mine', turn: 'Page turn', journal: 'Journal tokens', trash: 'Trash', hidden: 'Hidden', templates: 'Templates' };
export type Shelf = 'like' | 'favorite' | 'mine';

const I = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const CHEVRON = <svg {...I} className="pf-chev"><path d="M9 5l7 7-7 7" /></svg>;
const OUT = <svg {...I} className="pf-chev"><path d="M7 17L17 7M9 7h8v8" /></svg>;
const PENCIL = <svg {...I} width={14} height={14} className="pf-chev"><path d="M4 20l1-4L16 5l3 3L8 19z" /></svg>;
const CHECK = <svg {...I} width={18} height={18} strokeWidth={2}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const PLUS = <svg {...I} width={14} height={14} strokeWidth={2}><path d="M12 5v14M5 12h14" /></svg>;
const COPY = <svg {...I} width={16} height={16}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;
const MINE = <svg {...I} width={20} height={20}><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="M9 9h6M9 13h6" /></svg>;

/** A square photo, small: what the server keeps (src/account/profile.ts). */
async function squarePhoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height), c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('NO_IMAGE'))), 'image/jpeg', 0.85));
}

export interface ProfileProps {
  me: Me; marks: Marks; plan: PlanView | null; hermes: HermesView | null; onHermesOff: (name: string) => Promise<void>;
  /** Opened on Profile → Hermes (a QR the phone's camera opened, or "Hermes" answered in the first talk), with that QR's link. */
  start?: 'hermes'; link?: { link: string; host: string; code: string } | null; onSeated: () => void;
  autoNext: boolean; onAutoNext: (on: boolean) => void;
  /** How the pages turn up and down (turning.ts), and the talk's language for the row's one word. */
  turning: Turning; onTurning: (t: Turning) => void; ko: boolean;
  onBack: () => void; onOpen: (s: Shelf) => void; onNewTiffin: () => void;
  /** Mine's covers, as Mine shows them (P1-9): Profile's Mine counts and lists the same, and a row plays as a cover does. */
  covers: Cover[]; onCover: (c: Cover) => void;
  /** A page shown in Mine again from Profile → Hidden: Mine's covers are fetched again. */
  onMineChanged: () => void;
  /** The journal's page, made the first time (src/squirrel/page.ts): opened in Focus once the strip has it. */
  onJournal: (page: string) => void;
  onChanged: () => Promise<void>; onPlan: (b: { use?: boolean; off?: boolean }) => Promise<void>;
  onLogout: () => void; onDelete: () => void; onSay: (title: string) => void;
  /** Signed out: the test person's way in (the talk takes it from there). */
  onTest: () => void;
}

export function Profile(p: ProfileProps): JSX.Element {
  const person = p.me.person;
  const [page, setPage] = useState<Page>(p.start ?? 'main');
  const [confirm, setConfirm] = useState(false);
  const [look, setLook] = useState<Look>(currentLook);
  const [apps, setApps] = useState<string[] | null>(null);
  useEffect(() => {
    if (page !== 'main' || !person) return;
    let on = true;
    void fetch('/api/connectors', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ apps: { name: string; live: boolean }[] }>)
      .then((c) => { if (on) setApps([...new Set(c.apps.filter((a) => a.live).map((a) => a.name))]); }, () => undefined);
    return () => { on = false; };
  }, [page, person?.email]);
  const back = (): void => (page === 'main' ? p.onBack() : setPage('main'));
  const plan = p.plan;
  const coverRow = (c: Cover): JSX.Element => <button key={c.tr} className="tap pf-row" type="button" onClick={() => p.onCover(c)}>
    <span className="pf-disc" style={c.cover ? { backgroundImage: `url("${c.cover}")`, backgroundSize: 'cover', backgroundPosition: 'center top' } : { background: c.color, color: inkOn(c.color) }}>{c.cover ? '' : c.subject.slice(0, 1)}</span>
    <span className="pf-label">{c.subject}</span><span className="pf-val">{c.count}</span>{CHEVRON}</button>;
  const newTiffin = <button className="tap pf-row" type="button" onClick={p.onNewTiffin}><span className="pf-disc pf-plus">{PLUS}</span><span className="pf-label">New tiffin</span></button>;

  const title = page === 'turn' ? turnWord(p.ko) : TITLE[page];
  return <div className="pf" role="dialog" aria-label={title}>
    <div className="pf-head">
      <button className="tap" type="button" aria-label="Back" onClick={back}><svg {...I} width={18} height={18}><path d="M15 5l-7 7 7 7" /></svg></button>
      <h1>{title}</h1>
    </div>
    <div className="pf-body" key={page}>
      {page === 'main' && <>
        {person ? <Account me={person} onChanged={p.onChanged} onSay={p.onSay} />
          : (p.me.google || p.me.test) && <div className="pf-group">
            {p.me.google && <Row icon={<GoogleG />} label="Continue with Google" chevron={false} onClick={() => location.assign('/auth/google/start')} />}
            {p.me.test && <Row label="Continue as a test person" chevron={false} onClick={p.onTest} />}
          </div>}

        {person && <section className="pf-sec settings-agent">
          <h2>{p.me.agents ? 'Agent & Gateway' : 'Your agents'}</h2>
          <div className="pf-group">
            {p.me.agents && <Row icon={<HermesMark size={22} />} label="Hermes" value={p.hermes?.seats.map((s) => seatName(s.name)).join(' · ') ?? ''} onClick={() => setPage('hermes')} />}
            {plan && <Row label="ChatGPT" value={plan.connected ? (plan.status === 'reconnect' ? 'Reconnect' : plan.email ?? '') : ''} onClick={() => (plan.connected ? setPage('plan') : location.assign('/auth/chatgpt/start'))} />}
            <Row label="AI apps" value={apps ? appsLine(apps) : ''} onClick={() => setPage('apps')} />
          </div>
        </section>}

        {person && <section className="pf-sec settings-journal">
          <h2>Journal</h2>
          <div className="pf-group">
            <Row label="Open journal" onClick={() => void api.journal().then((j) => { if (j.page) p.onJournal(j.page); }, () => p.onSay('That did not go through'))} />
            <Row label="Tokens" onClick={() => setPage('journal')} />
          </div>
        </section>}

        <section className="pf-sec settings-tiffins">
          <h2>My Tiffins</h2>
          {person && <>
          <div className="pf-group">
            <Row icon={MINE} label="Mine" value={p.covers.length} onClick={() => setPage('tiffins')} />
            <Row icon={<Star size={20} />} label="Favorites" value={p.marks.favorite.length} empty={!p.marks.favorite.length} onClick={() => { if (p.marks.favorite.length) p.onOpen('favorite'); }} />
            <Row icon={<Heart size={20} />} label="Liked" value={p.marks.like.length} empty={!p.marks.like.length} onClick={() => { if (p.marks.like.length) p.onOpen('like'); }} />
            <Row icon={<TrashIcon />} label="Trash" onClick={() => setPage('trash')} />
            <Row icon={<Hide />} label="Hidden" onClick={() => setPage('hidden')} />
            {/* Templates' way in is put away (owner 12-21: templates stop growing; review 12-21 decision). The page itself stays. */}
          </div>
          </>}
          <div className="pf-group">
            <button className="tap pf-row" type="button" role="switch" aria-checked={p.autoNext} onClick={() => p.onAutoNext(!p.autoNext)}>
              <span className="pf-label">Play the next one</span><span className="pf-switch" aria-hidden="true"><i /></span></button>
            {/* The turn has its own page, as Look & Tone does: its name here, the four to try there. */}
            <Row label={turnWord(p.ko)} value={turnName(p.turning, p.ko)} onClick={() => setPage('turn')} />
          </div>
        </section>

        <section className="pf-sec settings-appearance">
          <h2>Appearance</h2>
          <div className="pf-group">
            <Row icon={<span className="settings-swatch" aria-hidden="true" />} label="Look & Tone" onClick={() => setPage('appearance')} />
          </div>
        </section>

        <section className="pf-sec settings-account">
          <h2>Account &amp; Legal</h2>
          {person && person.topics.length > 0 && <div className="pf-group">
            <Row label="Forget what I told" red chevron={false} onClick={() => void api.about([]).then(p.onChanged, () => p.onSay('That did not go through'))} />
          </div>}
          <div className="pf-group">
            <Row label="Privacy" href="https://tiffin.club/privacy" />
            <Row label="Terms" href="https://tiffin.club/terms" />
          </div>
          {person && <div className="pf-group">
            {person.picture && <Row label="Remove photo" chevron={false} onClick={() => void api.removePhoto().then(p.onChanged, () => p.onSay('That did not go through'))} />}
            <Row label="Log out" chevron={false} onClick={p.onLogout} />
            <Row label="Delete my data" chevron={false} red onClick={() => setConfirm(true)} />
          </div>}
        </section>
      </>}
      {page === 'appearance' && <>
        <div className="pf-seg" role="radiogroup" aria-label="Look">
          {([['light', 'Light'], ['dark', 'Dark']] as const).map(([id, label]) =>
            <button key={id} className="tap" type="button" role="radio" aria-checked={look === id} onClick={() => { chooseLook(id); setLook(id); }}>{label}</button>)}
        </div>
        {look === 'dark' && <section className="pf-sec settings-tone" aria-label="Tone">
          <Tones />
        </section>}
      </>}
      {page === 'journal' && <Tokens onSay={p.onSay} />}
      {page === 'turn' && <section className="pf-sec settings-turn" aria-label={turnWord(p.ko)}>
        <TurnPicker on={p.turning} ko={p.ko} onPick={p.onTurning} />
      </section>}
      {page === 'tiffins' && <>
        {Boolean(p.covers.length) && <div className="pf-group"><Row icon={MINE} label="All pages" onClick={() => p.onOpen('mine')} /></div>}
        <div className="pf-group" aria-label="Tiffins">
          {p.covers.map(coverRow)}
          {newTiffin}
        </div>
      </>}
      {page === 'apps' && <Linkup />}
      {page === 'trash' && <Trash onBack={() => void p.onChanged()} />}
      {page === 'hidden' && <Hidden onShown={p.onMineChanged} />}
      {page === 'templates' && <Templates onRemixed={p.onJournal} onSay={p.onSay} />}
      {page === 'hermes' && <HermesPage hermes={p.hermes} onOff={p.onHermesOff} link={p.link} onSeated={p.onSeated} />}
      {page === 'plan' && plan && <div className="pf-group">
        <button className="tap pf-row" type="button" role="switch" aria-checked={plan.active !== false} onClick={() => void p.onPlan({ use: plan.active === false })}>
          <span className="pf-label">Run my agent on ChatGPT<small>{plan.email}</small></span><span className="pf-switch" aria-hidden="true"><i /></span></button>
        {plan.status === 'reconnect' && <Row label="Reconnect" onClick={() => location.assign('/auth/chatgpt/start')} />}
        <Row label="Disconnect" red chevron={false} onClick={() => void p.onPlan({ off: true }).then(() => setPage('main'))} />
      </div>}
    </div>
    {confirm && <><button className="tap pf-veil" type="button" aria-label="Cancel" onClick={() => setConfirm(false)} />
      <div className="pf-sheet" role="alertdialog" aria-labelledby="pf-wipe">
        <b id="pf-wipe">Delete everything?</b>
        <button className="tap pf-danger" type="button" onClick={() => { setConfirm(false); p.onDelete(); }}>Delete</button>
        <button className="tap pf-cancel" type="button" onClick={() => setConfirm(false)}>Cancel</button>
      </div></>}
  </div>;
}

/*
 * The person's Hermes Agents (src/hermes/gateway.ts): each machine connected, lit while it is listening, and the way to
 * let one go, and the way to connect one: here alone, never in a tiffin's talk (owner spec 2026-12-13, HermesConnect.tsx).
 */
function HermesPage({ hermes, onOff, link, onSeated }: { hermes: HermesView | null; onOff: (name: string) => Promise<void>; link?: ProfileProps['link']; onSeated: () => void }): JSX.Element {
  return <>
    {Boolean(hermes?.seats.length) && <div className="pf-group">
      {hermes!.seats.map((s) => <div key={s.name} className="pf-row"><span className="hm-av"><HermesMark size={36} /><i data-on={s.live || undefined} aria-label={s.live ? 'listening' : 'away'} /></span><span className="pf-label">{seatName(s.name)}</span>
        <span className="pf-val">{s.live ? 'Listening' : 'Away'}</span>
        <button className="tap pf-off" type="button" onClick={() => void onOff(s.name)}>Disconnect</button></div>)}
    </div>}
    <HermesConnect link={link} onSeated={onSeated} />
  </>;
}

/** One row of a group: what it is, what it holds, and (when it leads somewhere) a chevron, or an arrow for a page outside. */
function Row({ icon, label, value, onClick, href, empty, red, chevron = true }: { icon?: ReactNode; label: string; value?: string | number; onClick?: () => void; href?: string; empty?: boolean; red?: boolean; chevron?: boolean }): JSX.Element {
  const inner = <>{icon}<span className="pf-label">{label}</span>
    {value !== undefined && value !== '' && <span className="pf-val">{value}</span>}
    {href ? OUT : chevron && CHEVRON}</>;
  return href
    ? <a className="tap pf-row" href={href} target="_blank" rel="noopener">{inner}</a>
    : <button className="tap pf-row" type="button" data-empty={empty || undefined} data-red={red || undefined} onClick={onClick}>{inner}</button>;
}

/**
 * Who you are here: Google's name is only where it starts. Tap the name to change it in place; cleared, it goes back
 * to Google's. Tap the picture to change it. Both answer at once and go back if the server refuses.
 */
function Account({ me, onChanged, onSay }: { me: NonNullable<Me['person']>; onChanged: () => Promise<void>; onSay: (t: string) => void }): JSX.Element {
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
      {me.picture ? <img src={me.picture} alt="" width={56} height={56} referrerPolicy="no-referrer" /> : <span aria-hidden="true">{name.slice(0, 1)}</span>}
      <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pick(f); }} /></label>
    {edit === null
      ? <button className="tap pf-name" type="button" aria-label={`Name shown as ${name}. Change it`} onClick={() => setEdit(name)}>
        <b><span>{name || me.email}</span>{PENCIL}</b><small>{me.email}</small></button>
      : <form className="pf-field" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <input aria-label="Name others see" value={edit} maxLength={40} autoFocus placeholder={me.googleName} onChange={(e) => setEdit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEdit(null); } }} />
        <button className="tap" type="submit" aria-label="Save name">{CHECK}</button>
      </form>}
  </div>;
}

/**
 * The tokens a shortcut, a vault script or an agent drops things into the journal with (src/squirrel/tokens.ts): each
 * shown once when made, with a copy; stopped for good with Stop. Five at most.
 */
function Tokens({ onSay }: { onSay: (title: string) => void }): JSX.Element {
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
