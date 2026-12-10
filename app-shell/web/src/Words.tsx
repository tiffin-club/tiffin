import type { JSX, ReactNode } from 'react';
import { blocks, type Inline } from './markdown.js';
import { inApp, openOut } from './opener.js';

const run = (c: Inline[]): ReactNode[] => c.map((x, i) => {
  if (typeof x === 'string') return x;
  if (x.t === 'code') return <code key={i}>{x.text}</code>;
  if (x.t === 'br') return <br key={i} />;
  const kids = run(x.c);
  // A tap goes where a page's link would: a clip into the player, a page into the in-app browser (src/opener.ts).
  if (x.t === 'a') return <a key={i} href={x.href} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (inApp(e)) { e.preventDefault(); openOut(x.href); } }}>{kids}</a>;
  return x.t === 'b' ? <strong key={i}>{kids}</strong> : x.t === 'i' ? <em key={i}>{kids}</em> : <s key={i}>{kids}</s>;
});

/** The agent's words, with the markdown a model writes shown as what it means. A plain line is only its text. */
export function Markdown({ text }: { text: string }): JSX.Element {
  const bs = blocks(text);
  if (bs.length === 1 && bs[0]!.t === 'p') return <>{run(bs[0]!.c)}</>;
  return <>{bs.map((b, i) => {
    switch (b.t) {
      case 'p': return <p key={i}>{run(b.c)}</p>;
      case 'h': return <p key={i} className="md-h">{run(b.c)}</p>;
      case 'quote': return <p key={i} className="md-quote">{run(b.c)}</p>;
      case 'pre': return <pre key={i}><code>{b.text}</code></pre>;
      case 'ul': return <ul key={i}>{b.items.map((it, j) => <li key={j}>{run(it)}</li>)}</ul>;
      case 'ol': return <ol key={i}>{b.items.map((it, j) => <li key={j}>{run(it)}</li>)}</ol>;
    }
  })}</>;
}
