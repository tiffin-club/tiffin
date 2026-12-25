import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { chooseLook, currentLook, type Look } from './look.js';
import { api, feed, type Cover, type HermesView, type Marks, type Me, type PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { type Card, Face } from './CoverGrid.js';
import { HermesMark } from './HermesMark.js';
import { HermesConnect } from './HermesConnect.js';
import { Plugins } from './Plugins.js';
import { Linkup } from './Linkup.js';
import { Tones } from './Tones.js';
import { TurnPicker, turnName, turnWord } from './Turnings.js';
import type { Turning } from './turning.js';
import { GoogleG, Hide, Settings, Trash as TrashIcon } from './icons.js';
import { Hidden } from './Hidden.js';
import { Trash } from './Trash.js';
import { Templates } from './Templates.js';
import { seatName } from './seat.js';
import { appsLine } from './appsline.js';
import { backCloses } from './opener.js';

/*
 * The person and their works: who they are here, then Mine, Favorites and Liked, the first six of each as cards and the rest one tap
 * away (Mine in its own place, the others in a page of this one). What can be set stands behind the button at the top right: the
 * AI apps (and Hermes on hermes.tiffin.club), the journal, what was put away, how the app looks, then the papers and the way out.
 * Each page opens inside it and Back returns the way it came. Signed out there is no person and no work to show: it is the
 * settings that need no one, with the way in on top. State is carried by shape (a switch, a filled pill), not by sentences; every
 * change is saved as it is made, the screen first.
 */
type Page = 'main' | 'settings' | Kept | 'apps' | 'plugins' | 'hermes' | 'appearance' | 'turn' | 'journal' | 'trash' | 'hidden' | 'templates';
const TITLE: Record<Page, string> = { main: 'Profile', settings: 'Settings', favorite: 'Favorites', like: 'Liked', apps: 'AI apps', plugins: 'Plugins', hermes: 'Hermes', appearance: 'Look & Tone', turn: 'Page turn', journal: 'Journal tokens', trash: 'Trash', hidden: 'Hidden', templates: 'Templates' };
type Kept = 'like' | 'favorite';
/** The cards a shelf shows before the rest is a tap away: two rows on a phone, one on a wide screen. */
const FIRST = 6;

const I = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const CHEVRON = <svg {...I} className="pf-chev"><path d="M9 5l7 7-7 7" /></svg>;
const OUT = <svg {...I} className="pf-chev"><path d="M7 17L17 7M9 7h8v8" /></svg>;
const PENCIL = <svg {...I} width={14} height={14} className="pf-chev"><path d="M4 20l1-4L16 5l3 3L8 19z" /></svg>;
const CHECK = <svg {...I} width={18} height={18} strokeWidth={2}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const PLUS = <svg {...I} width={14} height={14} strokeWidth={2}><path d="M12 5v14M5 12h14" /></svg>;
const COPY = <svg {...I} width={16} height={16}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;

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
  /** Mine itself, and a work played along the shelf it stands in. */
  onMine: () => void; onOpen: (line: PageInfo[], id: string) => void;
  /** Nothing of theirs yet: the way to connect the agents that upload. */
  onConnect: () => void;
  /** Mine's covers, as Mine shows them (P1-9): Profile's Mine counts and shows the same, and a card plays as a cover does. */
  covers: Cover[]; onCover: (c: Cover) => void;
  /** A page shown in Mine again from Profile → Hidden: Mine's covers are fetched again. */
  onMineChanged: () => void;
  /** The journal's page, made the first time (src/squirrel/page.ts): opened in Focus once the strip has it. */
  onJournal: (page: string) => void;
  onChanged: () => Promise<void>;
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
    if (page !== 'settings' || !person) return;
    let on = true;
    void fetch('/api/connectors', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ apps: { name: string; live: boolean }[] }>)
      .then((c) => { if (on) setApps([...new Set(c.apps.filter((a) => a.live).map((a) => a.name))]); }, () => undefined);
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
  const up: Page = page === 'settings' || page === 'favorite' || page === 'like' || !person ? 'main' : 'settings';
  const back = (): void => (page === 'main' ? p.onBack() : setPage(up));
  // Escape and the system's back go the way of the button in its head: out of a page of it, then out of it (review 12-23: Escape did nothing, and back left the site).
  const backNow = useRef(back); backNow.current = back;
  useEffect(() => backCloses(p.onBack), []);
  useEffect(() => (page === 'main' ? undefined : backCloses(() => setPage(up))), [page]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.defaultPrevented) backNow.current(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const mine = [...p.covers].sort((a, b) => b.latest - a.latest).map((c): Card => ({ key: c.tr, name: c.subject, label: c.count > 1 ? `${c.subject}, ${c.count} chapters` : c.subject, ...(c.count > 1 ? { count: `${c.count}` } : {}), faces: [faceOf(c, c.subject)], go: () => p.onCover(c) }));
  const works = (k: Kept): (Card | null)[] => kept[k]?.map((w): Card => ({ key: w.id, name: w.title, label: w.title, faces: [faceOf(w, w.title)], go: () => p.onOpen(kept[k]!, w.id) })) ?? p.marks[k].map(() => null);
  const main = page === 'main' && person, settings = page === 'settings' || (page === 'main' && !person);

  const title = page === 'turn' ? turnWord(p.ko) : TITLE[page];
  return <div className="pf" role="dialog" aria-label={title}>
    <div className="pf-head">
      <button className="tap" type="button" aria-label="Back" onClick={back}><svg {...I} width={18} height={18}><path d="M15 5l-7 7 7 7" /></svg></button>
      <h1>{title}</h1>
      {main && <button className="tap pf-set" type="button" aria-label="Settings" onClick={() => setPage('settings')}><Settings /></button>}
    </div>
    <div className="pf-body" key={page} data-works={main || page === 'favorite' || page === 'like' ? '' : undefined}>
      {main && <>
        <Account me={person} onChanged={p.onChanged} onSay={p.onSay} />
        <Shelf name="Mine" n={mine.length} list={mine} onAll={p.onMine}>
          {!mine.length && <button className="cover pf-none tap" type="button" onClick={p.onConnect}><i className="cover-face">Connect</i></button>}
        </Shelf>
        {(['favorite', 'like'] as const).map((k) => { const list = works(k); return list.length > 0 && <Shelf key={k} name={TITLE[k]} n={list.length} list={list} onAll={() => setPage(k)} />; })}
      </>}
      {(page === 'favorite' || page === 'like') && <Works list={works(page)} />}
      {settings && <>
        {!person && (p.me.google || p.me.test) && <div className="pf-group">
            {p.me.google && <Row icon={<GoogleG />} label="Continue with Google" chevron={false} onClick={() => location.assign('/auth/google/start')} />}
            {p.me.test && <Row label="Continue as a test person" chevron={false} onClick={p.onTest} />}
          </div>}

        {person && <section className="pf-sec settings-agent">
          <h2>{p.me.agents ? 'Agent & Gateway' : 'Your agents'}</h2>
          <div className="pf-group">
            {p.me.agents && <Row icon={<HermesMark size={22} />} label="Hermes" value={p.hermes?.seats.map((s) => seatName(s.name)).join(' · ') ?? ''} onClick={() => setPage('hermes')} />}
            <Row label="AI apps" value={apps ? appsLine(apps) : ''} onClick={() => setPage('apps')} />
            {p.me.agents && <Row label="Plugins" onClick={() => setPage('plugins')} />}
          </div>
        </section>}

        {person && <section className="pf-sec settings-journal">
          <h2>Journal</h2>
          <div className="pf-group">
            <Row label="Open journal" onClick={() => void api.journal().then((j) => { if (j.page) p.onJournal(j.page); }, () => p.onSay('That did not go through'))} />
            <Row label="Tokens" onClick={() => setPage('journal')} />
          </div>
        </section>}

        {person && <section className="pf-sec settings-tiffins">
          <h2>My Tiffins</h2>
          <div className="pf-group">
            <Row icon={<TrashIcon />} label="Trash" onClick={() => setPage('trash')} />
            <Row icon={<Hide />} label="Hidden" onClick={() => setPage('hidden')} />
            {/* Templates' way in is put away (owner 12-21: templates stop growing; review 12-21 decision). The page itself stays. */}
          </div>
        </section>}

        <section className="pf-sec settings-appearance">
          <h2>Appearance</h2>
          <div className="pf-group">
            <Row icon={<span className="settings-swatch" aria-hidden="true" />} label="Look & Tone" onClick={() => setPage('appearance')} />
            {/* The turn has its own page, as Look & Tone does: its name here, the four to try there. */}
            <Row label={turnWord(p.ko)} value={turnName(p.turning, p.ko)} onClick={() => setPage('turn')} />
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
      {page === 'apps' && <Linkup />}
      {page === 'plugins' && <Plugins hermes={p.hermes} onHermes={() => setPage('hermes')} />}
      {page === 'trash' && <Trash onBack={() => void p.onChanged()} />}
      {page === 'hidden' && <Hidden onShown={p.onMineChanged} />}
      {page === 'templates' && <Templates onRemixed={p.onJournal} onSay={p.onSay} />}
      {page === 'hermes' && <HermesPage hermes={p.hermes} onOff={p.onHermesOff} link={p.link} onSeated={p.onSeated} />}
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

/** Works as cards, in rows. Null: a card's place, until it comes. */
const Works = ({ list, children }: { list: (Card | null)[]; children?: ReactNode }): JSX.Element => <div className="pf-works">
  {list.map((c, i) => (c ? <Face key={c.key} c={c} /> : <span key={i} className="cover" aria-hidden="true"><i className="cover-face" /><span className="cover-tag" /></span>))}
  {children}
</div>;

/** One shelf: its name and how many, and the first of them. Its name leads to all of them where there are more. */
function Shelf({ name, n, list, onAll, children }: { name: string; n: number; list: (Card | null)[]; onAll: () => void; children?: ReactNode }): JSX.Element {
  const inner = <>{name}{n > 0 && <span className="cover-n">{n}</span>}</>;
  return <section className="pf-shelf" aria-label={name}>
    <h2>{n > FIRST ? <button className="tap" type="button" onClick={onAll}>{inner}{CHEVRON}</button> : inner}</h2>
    <Works list={list.slice(0, FIRST)}>{children}</Works>
  </section>;
}

/** One row of a group: what it is, what it holds, and (when it leads somewhere) a chevron, or an arrow for a page outside. */
function Row({ icon, label, value, onClick, href, red, chevron = true }: { icon?: ReactNode; label: string; value?: string | number; onClick?: () => void; href?: string; red?: boolean; chevron?: boolean }): JSX.Element {
  const inner = <>{icon}<span className="pf-label">{label}</span>
    {value !== undefined && value !== '' && <span className="pf-val">{value}</span>}
    {href ? OUT : chevron && CHEVRON}</>;
  return href
    ? <a className="tap pf-row" href={href} target="_blank" rel="noopener">{inner}</a>
    : <button className="tap pf-row" type="button" data-red={red || undefined} onClick={onClick}>{inner}</button>;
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
