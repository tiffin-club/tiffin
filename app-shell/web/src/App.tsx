import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { api, feed, type Attachment, type Lead, type Me, type PageInfo, type Rail as Rails, type Said } from './api.js';
import { Agree, TOPICS, Topics } from './Join.js';
import { Wheels } from './Wheels.js';
import { Connect } from './Connect.js';
import { Curtain, linesOf, type Choice, type CurtainState, type Making, type Step, type Turn } from './Curtain.js';
import { Header, type Tab } from './Header.js';
import { Notice, type Note } from './Notice.js';
import { Pages } from './Pages.js';
import { Player } from './Player.js';
import { Info, Rail } from './Rail.js';

/** How long after the first page is in that the agent leans in, and how long it waits there before stepping back. */
const LEAN_IN = 2800, LEAN_OUT = 9000;
const PEEK_PUSH = 72;

/** A page shared as /?p={id} opens on that page. Back from Google, the address says how it went; it is read once. */
const query = new URLSearchParams(location.search);
const sharedPage = query.get('p');
const arrival = { join: query.get('join') === '1', ok: query.get('auth') === 'ok', error: query.get('auth_error'), young: query.get('age') === 'no', chatgpt: query.get('chatgpt') };
if (arrival.join || arrival.ok || arrival.error || arrival.young || arrival.chatgpt) history.replaceState(null, '', sharedPage ? `/?p=${sharedPage}` : '/');

/** Back from OpenAI: what the person is told, once. */
const CHATGPT: Record<string, { title: string; line?: string }> = {
  first: { title: 'ChatGPT connected', line: 'Your agent now runs on your ChatGPT plan' },
  ok: { title: 'ChatGPT connected' },
  DENIED: { title: 'ChatGPT was not connected' },
  NO_PLAN: { title: 'No ChatGPT plan to share', line: 'Your agent stays on tiffin' },
  OFF: { title: 'ChatGPT can’t be connected here yet' },
};
/** When the agent cannot answer, it says why in its own voice: never a code, never a stand-in reply. */
const STUMBLE: Record<string, string> = {
  HOUSE_LIMIT: 'That’s all the talk I have in me today. Connect your ChatGPT and we can keep going.',
  HOUSE_FULL: 'I’m talked out for now. Try me again a little later.',
  MODEL_BUSY: 'Too many voices at once. Say that again in a moment.',
  MODEL_OFF: 'I can’t talk here yet.',
  MODEL_REFUSED: 'That one I’ll leave alone.',
  SIGN_IN: 'Sign in and we can talk.',
  OFFLINE: 'You seem to be offline. Say it again once you’re back.',
  FILE_REFUSED: 'I can look at photos and PDFs, up to three at a time.',
  BAD_URL: 'That address doesn’t look like a store.',
  STORE_UNREACHABLE: 'That store didn’t answer. Is the address right?',
  NO_PRODUCTS: 'I couldn’t find products there. Try the store’s front page.',
  MAKE_LIMIT: 'That’s all the tiffins I can make today.',
  NOT_PUBLISHED: 'That one didn’t go out. Pick again?',
  PAGE_FAILED: 'That page didn’t come together. Ask me again?',
};
/** How many product pages a tiffin can carry, past its cover. */
const PAGE_COUNTS = [1, 3, 6];
const firstName = (name: string): string => name.split(/\s+/)[0] || 'there';

export function App(): JSX.Element {
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [at, setAt] = useState(0);
  const [tab, setTab] = useState<Tab>('mine');
  const [curtain, setCurtain] = useState<CurtainState>('closed');
  const [bottom, setBottom] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([{ step: 'hello' }]);
  const [me, setMe] = useState<Me | null>(null);
  const [waiting, setWaiting] = useState(true);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Note[]>([]);
  const [flip, setFlip] = useState(0);
  const [started, setStarted] = useState(false);
  const [rail, setRail] = useState<Rails | null>(null);
  // A tiffin just made and not yet published: which product leads it, then how many pages it carries.
  // Where Open goes once a tiffin is made: Mine, or the Lounge for a store someone else holds.
  const [openIn, setOpenIn] = useState<Tab>('mine');
  const [making, setMaking] = useState<{ id: string; name: string; leads: Lead[]; lead?: string } | null>(null);

  // The pages of the tab: Lounge is every store's tiffin; Mine is the ones you made. A shared page opens where it is.
  const [fresh, setFresh] = useState(0);
  const opened = useRef(false);
  // A page to land on once the feed has it: one just made, asked for from its notice.
  const want = useRef<string | null>(null);
  useEffect(() => {
    feed(tab).then((ps) => {
      setPages(ps);
      const i = ps.findIndex((p) => p.id === (want.current ?? (!opened.current ? sharedPage : null)));
      opened.current = true;
      want.current = null;
      setAt(i > 0 ? i : 0);
    }, () => notify({ title: 'Pages did not load', line: 'Pull down to try again' }));
  }, [tab, fresh, me?.person?.email]);

  const notify = useCallback((n: Omit<Note, 'id'>) => setNotes((q) => [...q, { ...n, id: Date.now() + Math.random() }]), []);

  // Where the talk goes forward: the answer shown (if any), then the next step.
  const advance = (answer: string | undefined, go: string): void => setTurns((t) => [...t.map((x, i) => (i === t.length - 1 ? { ...x, answer } : x)), { step: go }]);
  const begin = (step: string, open = true): void => { setTurns([{ step }]); if (open) setCurtain('open'); };

  /*
   * The talk. Before signing in, the agent says who it is and what it keeps, never a question about the person.
   * After Google: the birth date, then the agreement, then what they would like more of; each answer is a tap or a
   * roll, never a form to fill. Every step has the way back at the curtain's top left.
   */
  const steps = useMemo<Record<string, Step>>(() => {
    const name = firstName(me?.person?.name ?? me?.joining?.name ?? '');
    // A plan that can be connected, or one OpenAI signed out, is one tap away; a working one needs nothing.
    const plan = rail?.chatgpt;
    const planChoice: Choice[] = !plan ? [] : !plan.connected ? [{ label: 'Use my ChatGPT', kind: 'quiet', href: '/auth/chatgpt/start' }]
      : plan.status === 'reconnect' ? [{ label: 'Reconnect ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }] : [];
    const signIn: Choice[] = me?.google ? [{ label: 'Continue with Google', kind: 'solid', icon: 'google', href: '/auth/google/start' }]
      : me?.test ? [{ label: 'Continue as a test person', kind: 'solid', go: 'test' }] : [];
    return {
      hello: { lines: ['Hi, I’m your tiffin agent.', 'I keep a tiffin of pages on what you follow, and bring the new ones as they happen.'], choices: [...signIn, { label: 'Just watch', kind: 'quiet', go: 'watch' }] },
      watch: { lines: ['Enjoy the pages. Pull me down whenever you want a tiffin of your own.'], foldAfter: 1600 },
      test: { lines: ['One moment.'] },
      born: {
        lines: [`Good to meet you, ${name}.`, 'When were you born?'],
        body: <Wheels onDone={async (b) => { const r = await api.age(b); setMe(await api.me()); advance(undefined, r.ok ? 'agree' : 'young'); }} />,
      },
      young: { lines: ['Accounts open at a later age where you are.', 'The pages are still yours to watch.'], choices: [{ label: 'Keep watching', kind: 'quiet', fold: true }] },
      agree: {
        lines: ['And the part every service asks for.'],
        body: <Agree onLater={() => setCurtain('closed')} onAgree={async (personal) => { const r = await api.join(personal); if (!r.ok) { begin('hello'); return; } if (r.then) { location.assign(r.then); return; } setMe(await api.me()); advance('Agreed', 'about'); }} />,
      },
      about: {
        lines: [`Your tiffin is yours now, ${name}.`, 'What would you like more of?'],
        body: <Topics start={me?.person?.topics ?? []} onDone={async (t) => { await api.about(t); setMe(await api.me()); advance(t.length ? TOPICS.filter(([k]) => t.includes(k)).map(([, l]) => l).join(', ') : 'Rather not say', 'ready'); }} />,
      },
      ready: { lines: [me?.person?.topics.length ? 'I’ll start from those.' : 'I’ll start from what you watch.', 'New pages come as they happen.'], foldAfter: 2200 },
      home: { lines: [`${name}, your tiffin is on.`, 'Tell me what you’re into, or send me a link.'], choices: [{ label: 'What I like', kind: 'quiet', go: 'about' }, ...planChoice], ask: 'Ask me anything' },
      you: { lines: [me?.person?.name ?? '', me?.person?.email ?? ''], choices: [{ label: 'Connect an AI app', kind: 'quiet', go: 'apps' }, ...planChoice, ...(rail?.chatgpt?.connected ? [{ label: 'Disconnect ChatGPT', kind: 'quiet', go: 'unplug' } satisfies Choice] : []), { label: 'Sign out', kind: 'quiet', go: 'out' }] },
      unplug: { lines: ['ChatGPT is disconnected. I’ll run on tiffin.'], foldAfter: 1800 },
      talk: { lines: [], ask: 'Say more' },
      made: { lines: [], choices: [{ label: 'Open', kind: 'solid', go: 'open-made' }], ask: 'Say more' },
      lead: {
        lines: ['Which one leads?'],
        body: <Leads leads={making?.leads ?? []} onPick={(lead) => { setMaking((m) => (m ? { ...m, lead } : m)); advance(lead, 'count'); }} />,
      },
      // Only as many pages as the store has products to fill; one more than that would repeat.
      count: {
        lines: ['How many pages?'],
        choices: PAGE_COUNTS.filter((n, i) => i === 0 || PAGE_COUNTS[i - 1]! < (making?.leads.length ?? 0)).map((n) => ({ label: n === 1 ? '1 page' : `${n} pages`, kind: 'quiet', go: `pages-${n}` })),
      },
      // Connected apps, from the talk's + menu and from You: the AI apps that make tiffins through tiffin's MCP
      // address (Connect.tsx), and the ChatGPT plan the agent can run on.
      apps: {
        lines: ['Connect your AI app and it makes tiffins for you.'],
        body: <Connect />,
        choices: [...planChoice, ...(plan?.connected ? [{ label: 'Disconnect ChatGPT', kind: 'quiet', go: 'unplug' } satisfies Choice] : [])],
        ask: 'Say more',
      },
      out: { lines: ['Signed out. The pages stay.'], foldAfter: 1400 },
    };
  }, [me, rail, making]);
  // What the agent runs on is asked once someone is signed in.
  useEffect(() => { if (me?.person) void api.rail().then(setRail); else setRail(null); }, [me?.person?.email]);

  useEffect(() => {
    void api.me().then((m) => {
      setMe(m);
      if (arrival.young || m.age === 'no' && m.joining === null && arrival.join) { begin('young'); return; }
      if ((arrival.join || m.joining) && !m.person) { begin(m.age === 'ok' ? 'agree' : 'born'); return; }
      if (arrival.error) { notify({ title: 'Google sign-in did not finish' }); begin('hello', false); return; }
      if (m.person) begin('home', false);
      if (arrival.ok && m.person) notify({ title: 'Signed in', line: m.person.email });
      if (arrival.chatgpt && m.person) notify(CHATGPT[arrival.chatgpt] ?? { title: 'ChatGPT did not connect' });
    }).catch(() => undefined);
  }, []);

  // The mark leaves once the first page is in; then the agent leans in, once, with its first words.
  const first = useCallback(() => {
    if (started) return;
    setStarted(true);
    document.getElementById('opening')?.classList.add('gone');
  }, [started]);
  useEffect(() => {
    if (!started) return;
    const a = setTimeout(() => setCurtain((c) => (c === 'closed' ? 'peek' : c)), LEAN_IN);
    const b = setTimeout(() => setCurtain((c) => (c === 'peek' ? 'closed' : c)), LEAN_IN + LEAN_OUT);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [started]);

  const open = curtain === 'open';
  useEffect(() => { if (open) setWaiting(false); }, [open]);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => { if (e.key === 'Escape' && curtain !== 'closed') setCurtain('closed'); };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [curtain]);

  const answer = (c: Choice | string, files: Attachment[] = []): void => {
    if (typeof c === 'string') { talk(c, files); return; }
    if (c.say) { talk(c.label, [], true); return; }
    if (c.make) { makeStore(c.label, c.make); return; }
    if (c.href) { location.href = c.href; return; }
    if (c.go === 'test') { advance(c.label, 'test'); void api.testIn().then(async () => { setMe(await api.me()); setTurns((t) => [...t.slice(0, -1), { step: 'born' }]); }); return; }
    if (c.go === 'unplug') { advance(c.label, 'unplug'); void api.plan({ off: true }).then(() => api.rail()).then(setRail); return; }
    if (c.go === 'open-made') { setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer: c.label } : x))); setTab(openIn); setFresh((f) => f + 1); setCurtain('closed'); return; }
    if (c.go?.startsWith('pages-')) {
      const m = making;
      if (!m) return;
      setTurns((t) => [...t.map((x, i) => (i === t.length - 1 ? { ...x, answer: c.label } : x)), { step: 'talk', lines: [], waiting: true }]);
      void api.publish(m.id, m.lead ?? m.leads[0]?.name ?? '', Number(c.go.slice(6))).then((r) => setTurns((t) => t.map((x, i) => (i === t.length - 1 && x.waiting
        ? (r.tiffin ? { step: 'made', lines: [`${r.tiffin.name} is ready, ${r.pages === 1 ? 'one product page' : `${r.pages} product pages`} after its cover.`] } : { step: 'count', lines: [STUMBLE[r.error] ?? 'I lost that one. Pick again?'] })
        : x))));
      return;
    }
    if (c.go === 'out') { advance(c.label, 'out'); void api.out().then(async () => setMe(await api.me())); return; }
    if (c.go) advance(c.label, c.go);
    else setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer: c.label } : x)));
    if (c.fold) setCurtain('closed');
  };
  // Typed or spoken talk: the person's line and what they attached show at once, the agent's comes when it is
  // written, a paragraph to a bubble. What was said goes along; earlier attachments only as a count.
  const talk = (text: string, files: Attachment[], tapped = false): void => {
    const shown = files.map(({ url, type, name }) => ({ url, type, name }));
    const now: Turn[] = turns.map((x, i) => (i === turns.length - 1 ? { ...x, ...(text ? { answer: text } : {}), ...(shown.length ? { shown } : {}), ...(tapped ? { tapped } : {}) } : x));
    const said: Said[] = now.flatMap((x) => [
      ...linesOf(x, steps).map((l) => ({ who: 'agent' as const, text: l })),
      ...(x.answer || x.shown?.length ? [{ who: 'me' as const, text: x.answer ?? '', ...(x.shown?.length ? { att: x.shown.length } : {}), ...(x.tapped ? { tap: true } : {}) }] : []),
    ]);
    setTurns([...now, { step: 'talk', lines: [], waiting: true }]);
    void api.talk(said, files).then((r) => {
      const lines = r.text !== undefined ? r.text.split(/\n{2,}/).map((l) => l.trim()).filter(Boolean).slice(0, 4) : [STUMBLE[r.error] ?? 'I lost that one. Say it again?'];
      // A store's link is talked about as its field first; its own tiffin stays one tap away (owner 2026-12-09).
      const choices: Choice[] = [
        ...(r.offers ?? []).map((label) => ({ label, kind: 'quiet' as const, say: true })),
        ...(r.offers && r.unsure ? [{ label: r.unsure, kind: 'quiet' as const, say: true }] : []),
        ...(r.store ? [{ label: `${r.store.name} tiffin`, kind: 'quiet' as const, make: r.store.url }] : []),
      ];
      // The talk named a page: it is made now, from the talk as it stands, and its card joins the agent's reply.
      const making: Making | undefined = r.make ? { id: Date.now() + Math.random(), from: Date.now(), steps: [] } : undefined;
      setTurns((t) => t.map((x, i) => (i === t.length - 1 && x.waiting ? { step: 'talk', lines, ...(choices.length ? { choices } : {}), ...(making ? { making } : {}) } : x)));
      if (r.error === 'HOUSE_LIMIT' || r.error === 'MODEL_OFF') void api.rail().then(setRail);
      if (r.make && making) makePage(making.id, r.make, [...said, ...lines.map((l) => ({ who: 'agent' as const, text: l }))]);
    });
  };
  /*
   * A page being made: each step the maker tells joins its card in the talk, the card ticks the time it has taken,
   * and when the page is in, the card becomes its link (owner 12-09, as Pickle shows a mini app being made). The page
   * is already in Mine, in its tiffin; with the curtain folded it also drops in as a notice. A tap opens it there.
   */
  const curtainNow = useRef(curtain);
  curtainNow.current = curtain;
  const openPage = useCallback((id: string) => { want.current = id; setTab('mine'); setFresh((f) => f + 1); setCurtain('closed'); }, []);
  const makePage = (id: number, make: { brief: string; into?: string }, said: Said[]): void => {
    const on = (f: (m: Making) => Making): void => setTurns((t) => t.map((x) => (x.making?.id === id ? { ...x, making: f(x.making) } : x)));
    void api.page(make.brief, make.into, said, (st) => on((m) => (st.step === 'tiffin' ? { ...m, tiffin: { name: st.name, fresh: st.fresh } } : { ...m, steps: [...m.steps, st] }))).then((r) => {
      if (!r.page) { on((m) => ({ ...m, failed: STUMBLE[r.error] ?? STUMBLE.PAGE_FAILED! })); return; }
      const { page: p, tiffin, link } = r;
      on((m) => ({ ...m, tiffin: { name: tiffin.name, fresh: tiffin.fresh }, made: { id: p.id, title: p.title, color: p.color, link, took: Date.now() - m.from } }));
      if (curtainNow.current !== 'open') notify({ title: p.title, line: tiffin.name, color: p.color, onTap: () => openPage(p.id) });
    });
  };
  // A store's tiffin, asked for: each product's photo joins the talk as it is read, so it is seen being made, row by row.
  const makeStore = (label: string, store: string): void => {
    setTurns((t) => [...t.map((x, i) => (i === t.length - 1 ? { ...x, answer: label } : x)), { step: 'talk', lines: [], waiting: true }]);
    const pics: string[] = [];
    const onLast = (f: (x: Turn) => Turn): void => setTurns((t) => t.map((x, i) => (i === t.length - 1 && x.waiting ? f(x) : x)));
    void api.make(store, (image) => { pics.push(image); onLast((x) => ({ ...x, pics: [...pics] })); }).then((r) => {
      if (!r.tiffin) { onLast(() => ({ step: 'talk', lines: [STUMBLE[r.error] ?? 'I lost that one. Say it again?'] })); return; }
      // Someone else holds this store's tiffin: it is there to open, not to publish again.
      setOpenIn(r.yours ? 'mine' : 'lounge');
      if (!r.yours) { onLast(() => ({ step: 'made', pics, lines: [`${r.tiffin.name} is already in tiffin.`] })); return; }
      // Read: the person picks the product that leads (unless there is only one), then how many pages.
      setMaking({ id: r.tiffin.id, name: r.tiffin.name, leads: r.leads, ...(r.leads.length === 1 ? { lead: r.leads[0]!.name } : {}) });
      onLast(() => ({ step: r.leads.length > 1 ? 'lead' : 'count', pics, lines: [`${r.tiffin.name} is read.`, r.leads.length > 1 ? 'Which one leads?' : 'How many pages?'] }));
    });
  };
  const back = (): void => {
    if (turns.length <= 1) { setCurtain('closed'); return; }
    setTurns((t) => t.slice(0, -1).map((x, i, a) => (i === a.length - 1 ? { step: x.step, ...(x.lines ? { lines: x.lines } : {}), ...(x.making ? { making: x.making } : {}) } : x)));
  };
  // Folding after the talk ended starts it over next time it opens.
  useEffect(() => {
    const now = turns[turns.length - 1]?.step ?? '';
    if (curtain === 'closed' && (steps[now]?.foldAfter || now === 'young')) setTurns([{ step: me?.person ? 'home' : 'hello' }]);
  }, [curtain]);

  const page = pages[at];
  const share = async (): Promise<void> => {
    if (!page) return;
    const url = `${location.origin}/?p=${page.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: page.title, url }); return; }
      await navigator.clipboard.writeText(url);
      notify({ title: 'Link copied', line: page.title, color: page.color });
    } catch { /* the person closed the share sheet */ }
  };
  const like = (): void => {
    if (!page) return;
    const on = !liked[page.id];
    setLiked((l) => ({ ...l, [page.id]: on }));
  };

  const pushed = open ? `translateY(calc(${bottom}px - var(--safe-top) * .94 + 8px)) scale(.94)` : curtain === 'peek' ? `translateY(${PEEK_PUSH}px)` : 'none';
  return <div className="app">
    <div className="scene" data-behind={open ? '' : undefined} inert={open} style={{ transform: pushed, borderRadius: curtain === 'closed' ? 0 : 24 }}>
      {pages.length > 0 && <Pages pages={pages} at={at} onAt={setAt} covered={open} onFirst={first} flip={flip} />}
      <Header tab={tab} onTab={setTab} waiting={waiting && curtain === 'closed'} me={me} onAgent={() => setCurtain('open')} onPerson={() => { if (me?.person) begin('you'); else setCurtain('open'); }} />
      {page && <Rail page={page} liked={Boolean(liked[page.id])} onLike={like} onShare={() => void share()} onMore={() => setFlip((f) => f + 1)} />}
      <Info pages={pages} at={at} />
    </div>
    {open && <button className="curtain-back" type="button" aria-label="Back to the page" style={{ top: bottom }} onClick={() => setCurtain('closed')} />}
    <Curtain state={curtain} steps={steps} turns={turns} onState={setCurtain} onAnswer={answer} onBack={back} onBottom={setBottom}
      onApps={() => advance(undefined, 'apps')} onOpen={openPage}
      onRefuse={(why) => notify(why === 'mic' ? { title: 'The microphone is off for tiffin' } : { title: 'That one can’t go along', line: 'Photos, or PDFs up to 3 MB, three at a time' })} />
    <Notice note={notes[0] ?? null} onDone={() => setNotes((q) => q.slice(1))} />
    <Player />
  </div>;
}

/** The products that could lead a tiffin, by their first photo: one tap picks. */
function Leads({ leads, onPick }: { leads: Lead[]; onPick: (name: string) => void }): JSX.Element {
  return <div className="leads">{leads.map((l) => <button key={l.name} className="lead tap" type="button" onClick={() => onPick(l.name)}>
    <img src={l.image} alt="" loading="lazy" /><span>{l.name}</span>
  </button>)}</div>;
}
