/*
 * A browser's translation (Chrome, Safari) works on the page it is in. A tiffin page plays sandboxed with no origin,
 * inside a frame the translation does not reach (src/play/serve.ts). So the page's bridge tells the app the words it
 * shows ({tiffin:'words'}, src/play/bridge.ts), the app holds them here as plain text in its own page, where the
 * browser translates them like any other, and what they became goes back ({tiffin:'said'}) into the page's own text.
 * Turning the translation off puts the original back the same way. Nothing here is the page's markup: words only.
 */

import { heard } from './heard.js';

interface Row { src: string; sent: string; el: HTMLElement }

/**
 * Mirrors the words of the given frames into `host`, one section per frame, and answers each frame with what the
 * browser made of them. `frames` is the pages the app plays now; a message from anything else is not heard.
 * Returns what undoes it.
 */
export function mirrorWords(host: HTMLElement, frames: () => Window[]): () => void {
  const held = new Map<Window, { section: HTMLElement; rows: Map<number, Row> }>();
  let timer = 0;

  const hear = (e: MessageEvent): void => {
    const w = e.source as Window | null, h = heard(e.data);
    if (!w || !h || !frames().includes(w)) return;
    for (const [gone, m] of held) if (!frames().includes(gone)) { m.section.remove(); held.delete(gone); }
    let m = held.get(w);
    if (!m) { m = { section: document.createElement('section'), rows: new Map() }; held.set(w, m); host.append(m.section); }
    if (h.lang) m.section.lang = h.lang; else m.section.removeAttribute('lang');
    const now = new Set(h.words.map(([id]) => id));
    for (const [id, row] of m.rows) if (!now.has(id)) { row.el.remove(); m.rows.delete(id); }
    h.words.forEach(([id, text], at) => {
      let row = m.rows.get(id);
      // The same words stay as the browser left them; changed words are new text for it to translate.
      if (!row || row.src !== text) {
        const el = document.createElement('p');
        el.textContent = text;
        if (row) row.el.replaceWith(el);
        row = { src: text, sent: text, el };
        m.rows.set(id, row);
      }
      if (m.section.children[at] !== row.el) m.section.insertBefore(row.el, m.section.children[at] ?? null);
    });
  };

  // The browser rewrites the text in place (often wrapped in <font>): what it holds now goes back to its page.
  const answer = (): void => {
    timer = 0;
    for (const [w, m] of held) {
      const said: [number, string, string][] = [];
      for (const [id, row] of m.rows) {
        const text = (row.el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text && text !== row.sent) { row.sent = text; said.push([id, row.src, text]); }
      }
      if (said.length) w.postMessage({ tiffin: 'said', words: said }, '*');
    }
  };
  const watch = new MutationObserver(() => { clearTimeout(timer); timer = window.setTimeout(answer, 120); });
  watch.observe(host, { subtree: true, childList: true, characterData: true });
  addEventListener('message', hear);
  return () => { removeEventListener('message', hear); watch.disconnect(); clearTimeout(timer); host.replaceChildren(); held.clear(); };
}
