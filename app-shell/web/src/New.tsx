import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { Drawer as Held } from '../../src/page/kinds.js';
import { KINDS, type Kind } from '../../src/page/kinds.js';
import { GOES, type Goes } from './agents.js';
import { api, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Ai } from './Beside.js';
import { clothLit } from './cloth.js';
import { copySoon } from './copy-soon.js';
import { DeckFace } from './Deck.js';
import { ideaOf, keptNew, keepNew, lineFor, madeIn, onIn, opensAt, turnsOf, type Sent } from './new.js';
import { OnCloth, type Line } from './PasteAgent.js';
import { Pen, PlayMark, Plus } from './icons.js';
import { titleParts } from './titleparts.js';
import { ACCEPT } from './upload.js';

const LIVES = 300_000, LOOKS = 10_000;
/**
 * New, in the curtain: something of the person's own, made by an AI of theirs. A line is there from the start, in their own words as soon as they touch it; a picture
 * of each kind puts another in its place; a press on a face takes it to that AI, with the way back into their tiffin in the same line; and what was sent stands here
 * until it has come, with its own picture. A file that was made already goes in from here too.
 */
export function New({ on, ko, kinds, mine, onFile, onOpen, onBack }: {
  /** In sight: only then is it asked who is in. */ on: boolean; /** The line is what they say to their own AI: in their language. */ ko: boolean; kinds: Held['kinds'];
  /** Their own works, the last first: the one that came of it is among them. */ mine: readonly PageInfo[]; onFile: (f: File) => void; onOpen: (p: PageInfo) => void; /** They are back from the AI: what came in meanwhile is asked for. */ onBack: () => void;
}): JSX.Element {
  const [kind, setKind] = useState<Kind | null>(kinds[0]?.id ?? 'games'), [words, setWords] = useState(() => ideaOf(kinds[0]?.id ?? 'games', ko)), [ins, setIns] = useState<{ name: string; live: boolean }[]>([]);
  const [sent, setSent] = useState<Sent | null>(keptNew), [hangs, setHangs] = useState<{ to: Goes; line: Line; words: string } | null>(null), [copied, setCopied] = useState<{ ok: boolean } | null>(null);
  const busy = useRef(false), box = useRef<HTMLTextAreaElement>(null), mineNow = useRef(mine), again = useRef(onBack); mineNow.current = mine; again.current = onBack;
  const keep = (s: Sent | null): void => { keepNew(s); setSent(s); }, came = sent && madeIn(sent, mine), to = sent && GOES.find((g) => g.id === sent.to);
  useEffect(() => {
    if (!on) return;
    const look = (): void => { if (document.visibilityState !== 'visible') return; void api.apps().then(setIns, () => undefined); if (keptNew()) again.current(); };
    look(); document.addEventListener('visibilitychange', look); const t = window.setInterval(() => { if (keptNew() && document.visibilityState === 'visible') again.current(); }, LOOKS);
    return () => { document.removeEventListener('visibilitychange', look); clearInterval(t); };
  }, [on]);
  // As tall as what it says.
  useEffect(() => { const e = box.current; if (!e) return; e.style.height = 'auto'; e.style.height = `${e.scrollHeight}px`; }, [words, on]);
  const goes = (g: Goes, by?: string): void => keep({ words: words.trim(), to: g.id, at: Date.now(), had: mineNow.current.slice(0, 200).map((p) => p.id), ...(by ? { by } : {}) });
  /** One that is in already takes the words alone; another gets the way in with them, on the cloth. */
  const give = (g: Goes): void => {
    const say = words.trim(); if (!say || busy.current) { box.current?.focus(); return; }
    const its = onIn(g, ins);
    if (its) { const text = lineFor(say, ko); void copySoon(Promise.resolve(text)); window.open(opensAt(g, text), '_blank', 'noopener'); goes(g, its); return; }
    busy.current = true; setCopied(null); clothLit();
    const at = Date.now(), made = api.pair().then((r) => `${lineFor(say, ko)}\n\n${r.prompt}`), got = copySoon(made);
    void made.then((text) => { setHangs({ to: g, words: say, line: { text, until: at + LIVES } }); goes(g); void got.then((ok) => setCopied({ ok })); }, () => undefined).then(() => { busy.current = false; });
  };
  const recopy = (): void => { if (!hangs) return; if (Date.now() < hangs.line.until) { setCopied(null); void copySoon(Promise.resolve(hangs.line.text)).then((ok) => setCopied({ ok })); } else give(hangs.to); };
  const look = kinds.find((k) => k.id === kind)?.of[0];
  return <div className="new">
    {sent && to && <div className="new-sent" data-is={came ? 'here' : sent.by ? 'at' : 'sent'}>
      {came ? <i className="new-its" style={cardLook(came)} aria-hidden="true" /> : <Ai app={to.wears} />}
      <span><b dir="auto">{came ? titleParts(came.title).name : sent.words}</b><small role="status">{came ? `Here from ${sent.by || to.name}` : sent.by ? `With ${sent.by}` : `Paste it in ${to.name}`}</small></span>
      {came ? <button className="tap" type="button" data-play="" onClick={() => { keep(null); onOpen(came); }}><PlayMark />Play</button>
        : <button className="tap" type="button" aria-label={`Open ${to.name}`} onClick={() => window.open(to.to, '_blank', 'noopener')}>Open</button>}
    </div>}
    <div className="new-in">
      <label className="new-line"><textarea ref={box} rows={1} value={words} maxLength={600} dir="auto" aria-label="What to make" enterKeyHint="done" spellCheck={false}
        onChange={(e) => { setWords(e.target.value.replace(/\n/g, ' ')); setKind(null); }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} /><Pen size={20} /></label>
      {kinds.length > 0 && <div className="new-kinds" role="group" aria-label="Kinds">{kinds.map((k) => { const p = turnsOf(k.of); return p && <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => { setKind(k.id); setWords(ideaOf(k.id, ko)); }}>
        <i style={cardLook(p)}>{p.slides && <DeckFace p={p} s={p.slides} />}</i><span>{KINDS[k.id]}</span></button>; })}</div>}
    </div>
    <div className="new-out">
      <div className="new-with" role="group" aria-label="Make it with">{[...GOES].sort((a, b) => Number(Boolean(onIn(b, ins))) - Number(Boolean(onIn(a, ins)))).map((g, i) => <button key={g.id} type="button" aria-label={`Make it with ${g.name}${onIn(g, ins) ? ', connected' : ''}`} data-in={onIn(g, ins) ? '' : undefined} style={{ '--i': i } as CSSProperties} onClick={() => give(g)}>
        <span><Ai app={g.wears} /></span><b>{g.name}</b></button>)}</div>
      <label className="new-file tap"><input type="file" accept={ACCEPT} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} /><Plus size={18} />Add a file</label>
    </div>
    {hangs && <OnCloth line={hangs.line} copied={copied} first={hangs.to} waits={api.pairWaits} of={{ words: hangs.words, name: 'New', label: 'Something new', color: look?.color ?? '#2c2c2e', ...(look?.cover ? { cover: look.cover } : {}) }}
      onHand={recopy} onTo={(g) => goes(g)} onFile={onFile} onPaired={() => { const s = keptNew(); void api.pairWaits().then((w) => { if (s) keep({ ...s, by: w?.by || GOES.find((g) => g.id === s.to)!.name }); }); }} onClose={() => { setHangs(null); setCopied(null); }} />}
  </div>;
}
