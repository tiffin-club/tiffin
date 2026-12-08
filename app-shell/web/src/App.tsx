import { useCallback, useEffect, useState, type JSX } from 'react';
import { feed, type PageInfo } from './api.js';
import { Curtain, type Choice, type CurtainState, type Step, type Turn } from './Curtain.js';
import { Header, type Tab } from './Header.js';
import { Notice, type Note } from './Notice.js';
import { Pages } from './Pages.js';
import { Info, Rail } from './Rail.js';

/*
 * The talk before a person has signed in. The agent opens by saying who it is and what it keeps, never with a
 * question about the person; signing in or just watching are the two answers.
 */
const STEPS: Record<string, Step> = {
  hello: {
    lines: ['Hi, I’m your tiffin agent.', 'I keep a tiffin of pages on what you follow, and bring the new ones as they happen.'],
    choices: [{ label: 'Continue with Google', kind: 'solid', icon: 'google', href: '/auth/google' }, { label: 'Just watch', kind: 'quiet', go: 'watch' }],
  },
  watch: { lines: ['Enjoy the pages. Pull me down whenever you want a tiffin of your own.'], foldAfter: 1600 },
};

/** How long after the first page is in that the agent leans in, and how long it waits there before stepping back. */
const LEAN_IN = 2800, LEAN_OUT = 9000;
const PEEK_PUSH = 72;

/** A page shared as /?p={id} opens on that page. */
const sharedPage = new URLSearchParams(location.search).get('p');

export function App(): JSX.Element {
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [at, setAt] = useState(0);
  const [tab, setTab] = useState<Tab>('tiffin');
  const [curtain, setCurtain] = useState<CurtainState>('closed');
  const [bottom, setBottom] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([{ step: 'hello' }]);
  const [waiting, setWaiting] = useState(true);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Note[]>([]);
  const [flip, setFlip] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    feed().then((ps) => {
      setPages(ps);
      const i = sharedPage ? ps.findIndex((p) => p.id === sharedPage) : -1;
      if (i > 0) setAt(i);
    }, () => notify({ title: 'Pages did not load', line: 'Pull down to try again' }));
  }, []);

  const notify = useCallback((n: Omit<Note, 'id'>) => setNotes((q) => [...q, { ...n, id: Date.now() + Math.random() }]), []);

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

  const answer = (c: Choice | string): void => {
    if (typeof c === 'string') return; // typed talk reaches the agent once a person has signed in
    if (c.href) { location.href = c.href; return; }
    setTurns((t) => {
      const done = t.map((x, i) => (i === t.length - 1 ? { ...x, answer: c.label } : x));
      return c.go ? [...done, { step: c.go }] : done;
    });
    if (c.fold) setCurtain('closed');
  };
  const back = (): void => {
    if (turns.length <= 1) { setCurtain('closed'); return; }
    setTurns((t) => t.slice(0, -1).map((x, i, a) => (i === a.length - 1 ? { step: x.step } : x)));
  };
  // Folding after the talk ended starts it over next time it opens.
  useEffect(() => { if (curtain === 'closed' && turns.length > 1 && STEPS[turns[turns.length - 1]!.step]?.foldAfter) setTurns([{ step: 'hello' }]); }, [curtain]);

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
      <Header tab={tab} onTab={setTab} waiting={waiting && curtain === 'closed'} onAgent={() => setCurtain('open')} onPerson={() => setCurtain('open')} />
      {page && <Rail page={page} liked={Boolean(liked[page.id])} onLike={like} onShare={() => void share()} onMore={() => setFlip((f) => f + 1)} />}
      <Info pages={pages} at={at} />
    </div>
    {open && <button className="curtain-back" type="button" aria-label="Back to the page" style={{ top: bottom }} onClick={() => setCurtain('closed')} />}
    <Curtain state={curtain} steps={STEPS} turns={turns} onState={setCurtain} onAnswer={answer} onBack={back} onBottom={setBottom} />
    <Notice note={notes[0] ?? null} onDone={() => setNotes((q) => q.slice(1))} />
  </div>;
}
