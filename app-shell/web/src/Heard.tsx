import { useEffect, useRef, useState, type JSX } from 'react';
import { GOES, type Goes } from './agents.js';
import { api, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Ai, Who } from './Beside.js';
import { clothLit } from './cloth.js';
import { copySoon } from './copy-soon.js';
import { OnCloth, type Line } from './PasteAgent.js';
import { PutUp } from './upload.js';

type Said = Awaited<ReturnType<typeof api.heard>>;
/**
 * For whoever runs an open source project, on its page (Library.tsx): what people said under the works it is in, each with the work it was
 * said of, and one press that gives all of it to an AI of theirs by a line (src/page/heard.ts). Nothing stands here where nothing was said.
 */
export function Heard({ url, name, works, onOpen }: { url: string; name: string; works: readonly PageInfo[]; onOpen: (id: string) => void }): JSX.Element | null {
  const [said, setSaid] = useState<Said>([]), [hangs, setHangs] = useState<{ to: Goes; line: Line } | null>(null), [copied, setCopied] = useState<{ ok: boolean } | null>(null), busy = useRef(false), to = useRef<Goes | null>(null);
  useEffect(() => { let on = true; void api.heard(url).then((s) => { if (on) setSaid(s); }); return () => { on = false; }; }, [url]);
  const shown = said.flatMap((s) => { const p = works.find((w) => w.id === s.page); return p ? [{ ...s, p }] : []; }); if (!shown.length) return null;
  const give = (g: Goes): void => {
    to.current = g; const l = hangs?.line; setCopied(null);
    if (l && Date.now() < l.until) { void copySoon(Promise.resolve(l.text)).then((ok) => setCopied({ ok })); return; }
    if (busy.current) return; busy.current = true; clothLit();
    const made = api.heardLine(url), got = copySoon(made.then((r) => r.line));
    void made.then((r) => { setHangs({ to: g, line: { text: r.line, until: r.until } }); void got.then((ok) => setCopied({ ok })); }, () => undefined).then(() => { busy.current = false; });
  };
  const lead = works[0]!;
  return <section className="lib-heard" aria-label="What people said"><h3>What people said</h3>
    <div className="lib-heard-row">{shown.map((s) => <button key={s.id} type="button" onClick={() => onOpen(s.page)}><p dir="auto">{s.text}</p><span><Who name={s.name} picture={s.picture} />{s.name}</span><i style={cardLook(s.p)} role="img" aria-label={s.title} /></button>)}</div>
    <div className="lib-give"><b>Give it to</b>{GOES.slice(0, 3).map((g) => <button key={g.id} type="button" aria-label={`Give it to ${g.name}`} onClick={() => give(g)}><Ai app={g.wears} /></button>)}</div>
    {/* No file comes back of this one. */}
    {hangs && <PutUp.Provider value={null}><OnCloth line={hangs.line} copied={copied} first={hangs.to} of={{ words: 'What people said', color: lead.color, name, label: `What people said, for ${name}`, ...(lead.cover ? { cover: lead.cover } : {}) }}
      waits={async () => { const w = await api.heardWaits(url); return w && { ...w, by: to.current?.name ?? '' }; }} onHand={() => give(to.current ?? hangs.to)} onTo={(g) => { to.current = g; }} onClose={() => { setHangs(null); setCopied(null); }} /></PutUp.Provider>}
  </section>;
}
