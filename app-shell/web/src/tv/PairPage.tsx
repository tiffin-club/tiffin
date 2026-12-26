import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { Kicker, MicIcon, PlayPauseIcon } from './Bits.js';
import { useVoice } from './useVoice.js';
import { voiceMissSaid } from './tvVoice.js';
import {
  askStatus, mineForPhone, tvAsk, tvAsks, tvClaim, tvCommand, tvMe, tvPhoneState,
  type AskLite, type Me, type TvKind, type TvPage, type TvState,
} from './tvData.js';

const LAST = 'tiffin.tv.last';
const storedTv = (): string | null => { try { const v = localStorage.getItem(LAST); return v && /^tv_[A-Za-z0-9_-]{8,32}$/.test(v) ? v : null; } catch { return null; } };
const keepTv = (tv: string | null): void => { try { if (tv) localStorage.setItem(LAST, tv); else localStorage.removeItem(LAST); } catch { /* private mode */ } };

const PAIR_ERR: Record<string, string> = {
  NO_CODE: '코드가 만료됐거나 틀려요. TV 화면의 QR을 다시 찍어 주세요.',
  TOO_MANY: '시도가 너무 많았어요. 10분 뒤에 다시 시도해 주세요.',
  BAD_CODE: '4자리 코드를 확인해 주세요.',
  OFFLINE: '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
};

/**
 * `/tv/pair?c=XXXX` — the phone's half of Tiffin TV (390×844, one hand): sign in with the app's own session, claim the
 * 4-digit code the set shows once, and then the controller: what the TV plays now (live), the remote pad (next, play /
 * pause, prev, shelf, again), 🎤 말하기 (the app's own hearing.ts; a command drives the TV, anything said in the comment
 * voice fills the comment box), one tap to send a work of Mine to the TV, and the @agent ask on the work that is playing.
 * One poll every 1.5 s keeps it in step with the set (src/tv/tv.ts).
 */
export function PairPage({ code }: { code: string | null }): JSX.Element {
  const asked = useMemo(() => new URLSearchParams(location.search), []);
  const askedTv = asked.get('tv'), listedTv = askedTv && /^tv_[A-Za-z0-9_-]{8,32}$/.test(askedTv) ? askedTv : null;
  const [me, setMe] = useState<Me | null>(null);
  const [checking, setChecking] = useState(true);
  const [tv, setTv] = useState<string | null>(() => listedTv ?? storedTv());
  /** A code in the address asks to claim this TV (a new scan); once claimed, the address names the TV (`?tv=`) and a reload goes straight back to it. */
  const [claiming, setClaiming] = useState<boolean>(() => Boolean(code) && !listedTv);
  const [state, setState] = useState<TvState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<{ id: number; text: string } | null>(null);
  const [mine, setMine] = useState<TvPage[]>([]);
  const [words, setWords] = useState('');
  const [sending, setSending] = useState(false);
  const [ask, setAsk] = useState<AskLite | null>(null);
  const [fresh, setFresh] = useState(false);
  const revRef = useRef<{ id: string; rev: string } | null>(null);
  const noteTimer = useRef<number | undefined>(undefined);

  const say = useCallback((text: string): void => {
    setNote({ id: Date.now(), text });
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(null), 3000);
  }, []);
  useEffect(() => () => { if (noteTimer.current) clearTimeout(noteTimer.current); }, []);

  useEffect(() => { void tvMe().then((m) => { setMe(m); setChecking(false); }); }, []);

  // Claim with the scanned code (once); a TV already connected on this phone is picked up again from storage.
  const claim = useCallback(async (): Promise<void> => {
    if (!code) return;
    setConnecting(true); setErr(null);
    const r = await tvClaim(code);
    setConnecting(false);
    if ('error' in r) { setErr(PAIR_ERR[r.error] ?? '연결하지 못했어요.'); return; }
    keepTv(r.tv); setTv(r.tv); setClaiming(false);
    try { history.replaceState(null, '', '/tv/pair?tv=' + encodeURIComponent(r.tv)); } catch { /* no history */ }
    say(`TV에 연결됐어요${r.user ? ' · ' + r.user.name : ''}`);
  }, [code, say]);

  // Poll what the TV plays (and when a new revision of it arrived).
  useEffect(() => {
    if (!tv || !me?.person) return;
    let live = true, timer: number | undefined;
    const tick = async (): Promise<void> => {
      const st = await tvPhoneState(tv);
      if (!live) return;
      if (st) {
        setState(st);
        const p = st.playing, had = revRef.current;
        if (p) {
          if (had && had.id === p.id && had.rev !== p.rev) { setFresh(true); say('새 수정본이 도착했어요'); }
          if (!had || had.id !== p.id) setFresh(false);
          revRef.current = { id: p.id, rev: p.rev };
        } else revRef.current = null;
      }
      if (live) timer = window.setTimeout(() => { void tick(); }, 1500);
    };
    void tick();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [tv, me?.person, say]);

  // What has been asked on the page playing, and what came of it (the app's own ask of src/ask/asks.ts).
  const playing = state?.playing ?? null;
  const pageId = playing?.id ?? null;
  useEffect(() => {
    if (!pageId) { setAsk(null); return; }
    let live = true;
    const askNow = (): void => { void tvAsks(pageId).then((list) => { if (live) setAsk(list[0] ?? null); }); };
    askNow();
    const timer = window.setInterval(askNow, 4000);
    return () => { live = false; clearInterval(timer); };
  }, [pageId]);

  useEffect(() => { if (me?.person && tv) void mineForPhone().then(setMine); }, [me?.person, tv]);

  const send = useCallback(async (kind: TvKind, page?: string): Promise<void> => {
    if (!tv) return;
    const ok = await tvCommand(tv, kind, page);
    if (!ok) say('TV에 닿지 않았어요');
  }, [tv, say]);

  // ----- 🎤 말하기: a command drives the TV; anything else goes into the comment box -----
  const voiceFor = useRef<'remote' | 'ask'>('remote');
  const sayRef = useRef(say); sayRef.current = say;
  const sendRef = useRef(send); sendRef.current = send;
  const onHeardRef = useRef<(text: string) => void>(() => {});
  const voice = useVoice((text) => onHeardRef.current(text));
  const onHeard = useCallback((text: string): void => {
    if (voiceFor.current === 'ask') { setWords((w) => (w ? w + ' ' : '') + text); sayRef.current('말한 내용을 코멘트에 넣었어요 · 보내기를 누르세요'); return; }
    const t = text.normalize('NFKC').toLowerCase().replace(/[^a-z가-힣]+/g, '');
    const pick = (re: RegExp): boolean => re.test(t);
    if (pick(/(처음부터|다시|리플레이|again|replay|restart)/)) { void sendRef.current('again'); sayRef.current(`“${text}” → 처음부터`); return; }
    if (pick(/(다음|넥스트|next)/)) { void sendRef.current('next'); sayRef.current(`“${text}” → 다음 채널`); return; }
    if (pick(/(이전|앞으로|뒤로|previous|prev)/)) { void sendRef.current('prev'); sayRef.current(`“${text}” → 이전 채널`); return; }
    if (pick(/(선반|목록|리스트|shelf|list)/)) { void sendRef.current('shelf'); sayRef.current(`“${text}” → 채널 선반`); return; }
    if (pick(/(일시정지|정지|멈춰|스톱|pause|stop)/)) { void sendRef.current('pause'); sayRef.current(`“${text}” → 일시정지`); return; }
    if (pick(/(재생|계속|플레이|play|resume)/)) { void sendRef.current('play'); sayRef.current(`“${text}” → 재생`); return; }
    // Not a command: the person is saying what they want changed, so it goes where they would type it.
    setWords((w) => (w ? w + ' ' : '') + text);
    sayRef.current('명령이 아니어서 코멘트에 넣었어요');
  }, []);
  onHeardRef.current = onHeard;
  const listening = voice.state === 'listening' || voice.state === 'starting';
  const startVoice = useCallback((forWhat: 'remote' | 'ask'): void => {
    voiceFor.current = forWhat;
    if (listening) { void voice.stop(); return; }
    if (voice.state === 'error') voice.dismiss();
    void voice.start();
  }, [voice, listening]);
  const heard = [voice.words.said, voice.words.soon].filter(Boolean).join(' ');

  const submitAsk = useCallback(async (): Promise<void> => {
    const w = words.replace(/\s+/g, ' ').trim();
    if (!w || !pageId || sending) return;
    setSending(true);
    const r = await tvAsk(pageId, w);
    setSending(false);
    if ('error' in r) { say(r.error === 'ASK_LIMIT' ? '열린 요청이 너무 많아요' : r.error === 'SIGN_IN' ? '다시 로그인해 주세요' : '보내지 못했어요'); return; }
    setAsk(r.ask); setWords(''); say('에이전트에게 남겼어요');
  }, [words, pageId, sending, say]);

  // ----- the views -----
  if (checking) return <div className="tvp"><div className="tvp-body"><Kicker>TIFFIN TV</Kicker><p className="tvp-lead">확인하는 중…</p></div></div>;

  const then = code ? '/tv/pair?c=' + code : '/tv/pair';
  if (!me?.person) {
    const testIn = async (): Promise<void> => {
      const post = async (path: string, body?: object): Promise<Response> => fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      await post('/auth/test?then=' + encodeURIComponent(then), {});
      await post('/api/age', { year: 1990 });
      const j = await (await post('/api/join', {})).json().catch(() => null) as { then?: string } | null;
      location.assign(j?.then ?? then);
    };
    return (
      <div className="tvp">
        <div className="tvp-body">
          <Kicker>TIFFIN TV</Kicker>
          <h1 className="tvp-title">TV 연결</h1>
          {code ? <div className="tvp-code" aria-label={`페어링 코드 ${code.split('').join(' ')}`}>{code.split('').map((d, i) => <span key={i}>{d}</span>)}</div> : null}
          <p className="tvp-lead">TV를 내 계정에 연결하려면 티핀에 로그인해 주세요. 로그인하면 이 화면으로 돌아옵니다.</p>
          {me?.google ? <a className="tvp-btn tvp-btn-primary" href={'/auth/google/start?then=' + encodeURIComponent(then)}>Google로 로그인</a> : null}
          {me?.test ? <button type="button" className="tvp-btn tvp-btn-primary" onClick={() => { void testIn(); }}>테스트로 로그인</button> : null}
          {!me?.google && !me?.test ? <a className="tvp-btn tvp-btn-primary" href="/">티핀 앱에서 로그인하기</a> : null}
          <p className="tvp-dim">tiffin.club/tv</p>
        </div>
      </div>
    );
  }

  if (claiming || !tv) {
    return (
      <div className="tvp">
        <div className="tvp-body">
          <Kicker>TIFFIN TV</Kicker>
          <h1 className="tvp-title">TV 연결</h1>
          {code ? (
            <>
              <div className="tvp-code" aria-label={`페어링 코드 ${code.split('').join(' ')}`}>{code.split('').map((d, i) => <span key={i}>{d}</span>)}</div>
              <p className="tvp-lead">TV 화면의 4자리 코드와 같은지 확인한 뒤 <b>이 TV 연결하기</b>를 누르세요.</p>
              <button type="button" className="tvp-btn tvp-btn-primary tvp-claim" disabled={connecting} onClick={() => { void claim(); }}>
                {connecting ? '연결하는 중…' : '이 TV 연결하기'}
              </button>
              {err ? <p className="tvp-err" role="alert">{err}</p> : null}
            </>
          ) : (
            <p className="tvp-lead">TV 화면의 QR을 폰 카메라로 찍어 주세요. 이 화면에 연결한 TV가 없어요.</p>
          )}
          <p className="tvp-dim">{me.person.name} · tiffin.club/tv</p>
        </div>
      </div>
    );
  }

  const statusWord = playing ? (playing.paused ? '일시정지' : '재생 중') : '대기 중';
  const askText = ask ? askStatus(ask) : null;
  return (
    <div className="tvp tvp-ctl">
      <header className="tvp-head">
        <div className="tvp-head-top"><Kicker>TIFFIN TV</Kicker><span className="tvp-who">{state?.user?.name ?? me.person.name}</span></div>
        <div className="tvp-now" data-playing={playing ? '' : undefined}>
          <div className="tvp-now-title">{playing ? playing.title : 'TV에서 재생 중인 작품이 없어요'}</div>
          <div className="tvp-state" data-state={playing ? (playing.paused ? 'paused' : 'playing') : 'idle'}><i aria-hidden="true" />{statusWord}{fresh ? ' · 새 수정본 도착' : ''}</div>
        </div>
      </header>

      <main className="tvp-main">
        <section className="tvp-pad" aria-label="가상 리모컨">
          <button type="button" className="tvp-key tvp-key-side" data-kind="prev" onClick={() => { void send('prev'); }}>◀ 이전</button>
          <button type="button" className="tvp-key tvp-key-main" data-kind="playpause" aria-label={playing?.paused ? '재생' : '일시정지'} onClick={() => { void send(playing?.paused ? 'play' : 'pause'); }}>
            <PlayPauseIcon size={30} />
          </button>
          <button type="button" className="tvp-key tvp-key-side" data-kind="next" onClick={() => { void send('next'); }}>다음 ▶</button>
          <button type="button" className="tvp-key tvp-key-small" data-kind="shelf" onClick={() => { void send('shelf'); }}>선반</button>
          <button type="button" className="tvp-key tvp-key-small" data-kind="again" onClick={() => { void send('again'); }}>처음부터</button>
        </section>

        <section className="tvp-voice" aria-label="말하기로 조종">
          <button type="button" className="tvp-mic" data-on={listening ? '' : undefined} onClick={() => startVoice('remote')} aria-label="말하기로 TV 조종 — 다음 채널, 일시정지, 재생">
            <MicIcon size={26} /><span>{listening ? '듣고 있어요… (눌러서 끝내기)' : '🎤 말하기로 조종'}</span>
          </button>
          {voice.state === 'error' ? <p className="tvp-err" role="alert">{voice.miss ? voiceMissSaid(voice.miss) : ''}</p> : null}
          {listening && heard ? <p className="tvp-heard">“{heard}”</p> : null}
        </section>

        <section className="tvp-ask" aria-label="현재 작품에 에이전트 코멘트">
          <label className="tvp-label" htmlFor="tvp-words">지금 TV 작품에 @에이전트 코멘트</label>
          <div className="tvp-ask-row">
            <input
              id="tvp-words" className="tvp-ask-input" type="text" value={words} placeholder={pageId ? '바꿀 것을 적거나 말해 주세요' : 'TV에서 작품이 재생 중일 때 보낼 수 있어요'}
              disabled={!pageId || sending} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submitAsk(); } }}
            />
            <button type="button" className="tvp-icon-btn" disabled={!pageId} aria-label="코멘트 받아쓰기" onClick={() => startVoice('ask')}><MicIcon size={22} /></button>
          </div>
          <button type="button" className="tvp-btn tvp-btn-primary tvp-ask-send" disabled={!pageId || !words.trim() || sending} onClick={() => { void submitAsk(); }}>
            {sending ? '보내는 중…' : '에이전트에게 보내기'}
          </button>
          {askText ? <p className="tvp-ask-status" data-state={ask?.state} role="status">{askText}</p> : null}
        </section>

        <section className="tvp-mine" aria-label="Mine 내 작품 — 한 번에 TV로">
          <div className="tvp-label">Mine · TV로 바로 보내기</div>
          {mine.length === 0 ? <p className="tvp-dim">Mine에 작품이 아직 없어요.</p> : (
            <ul className="tvp-mine-list">
              {mine.slice(0, 12).map((p) => (
                <li key={p.id} className="tvp-mine-item" data-on={p.id === pageId ? '' : undefined}>
                  <span className="tvp-mine-title">{p.title}</span>
                  <button type="button" className="tvp-mine-send" onClick={() => { void send('openPage', p.id); }}>{p.id === pageId ? 'TV에서 보는 중' : 'TV로 보내기'}</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      {note ? <div key={note.id} className="tvp-note" role="status">{note.text}</div> : null}
    </div>
  );
}
