// A work's words in its viewer's tongue: added to a page that has a translation, waits for one, or plays where the browser
// translates on the device (src/play/tongue.ts). There it tells the app the lines it shows, and is told each in that tongue.
// Plain ES2020 in one function: it runs inside other people's pages, before any script of theirs. It takes the words as data,
// and what it writes is the text of a text node (`data`), never markup. A string is looked up by its key (src/tongue/key.ts);
// one it does not find stands as it was written. What the page writes later is put over as it comes, before it is painted.
// What the page wrote is kept for each node, so a page that adds to its own text goes on from what it had written.
import { filled, keyOf, rawOf } from '../tongue/key.ts';

(function() {
  const here = document.currentScript, block = here.previousElementSibling, given = JSON.parse(block.textContent), to = given.to;
  // The page's own scripts find the document as they would without these.
  block.remove();
  here.remove();

  /** Written in words with a space between them. */
  const SPACED = !/^(?:ja|zh)/.test(to);
  const SKIP = /^(?:script|style|noscript|template|title|textarea)$/i, INLINE = /^(?:a|b|i|u|s|em|strong|span|mark|small|sub|sup|code|q|cite|time|label|ruby)$/i;
  /** What is a name or the person's own: left as it is. */
  const KEPT = '[translate="no"],.notranslate', OWN = '[contenteditable],' + KEPT;
  const JOINED = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u, LETTER = /[\p{L}\p{N}]/u, CURSOR = /[\u2588-\u258f|_]$/;
  const PLACE = /\{\d+\}/g, NBSP = '\u00a0', MOST = 4000, CELLS = 120, WEEK = 7, STEP = 5;
  /** By node: what the page wrote and what stands there for it. And by element, for text the page adds to. */
  const was = new WeakMap(), last = new WeakMap(), tries = new WeakMap();
  let words = new Map(), found = new Map(), order = null, bare = null, runs = new WeakMap();
  /** Played as its maker wrote it, for now ({tiffin: 'tongue', off}): nothing is put over what the page writes. */
  let off = false;

  const letters = (s) => [...s.trim()];
  const close = (s) => s.replace(/\s+/g, '');
  /** The translation of one text, with its own numbers and the spaces around it; null for none. */
  function said(t) {
    let out = found.get(t);
    if (out !== undefined) return out;
    // A text of many lines is known line by line, and keeps its breaks: whole where not every line is.
    const rows = /\S\s*\n\s*\S/.test(t) ? t.split('\n') : [], each = rows.map((l) => (/\S/.test(l) ? said(l) : l));
    // A count alone needs no words, only its size as this tongue writes it.
    const k = keyOf(t), w = k && (/\p{L}/u.test(k.key) ? words.get(k.key) || words.get(rawOf(k)) : k.key);
    out = w ? /^\s*/.exec(t)[0] + filled(w, k.nums, to) + /\s*$/.exec(t)[0] : null;
    if (rows.length && (!each.includes(null) || (out === null && each.some((l) => l && /\S/.test(l))))) out = rows.map((l, i) => each[i] ?? l).join('\n');
    if (found.size > MOST) found.clear();
    found.set(t, out);
    return out;
  }
  /** A line being typed out: as much of its translation as there is of it. */
  function typed(t, before) {
    const end = CURSOR.test(t) ? t.slice(-1) : '', s = end ? t.slice(0, -1) : t, had = before && before.was.replace(CURSOR, '');
    if (!had || s.length <= had.length || s.length - had.length > STEP || !s.startsWith(had)) return null;
    const k = keyOf(s);
    if (!k) return null;
    order = order || [...words.keys()].sort();
    let a = 0, b = order.length;
    while (a < b) { const m = (a + b) >> 1; if (order[m] < k.key) a = m + 1; else b = m; }
    if (a === order.length || !order[a].startsWith(k.key)) return null;
    const w = [...filled(words.get(order[a]), k.nums, to).replace(PLACE, '')];
    return w.slice(0, Math.ceil(w.length * k.key.length / order[a].length)).join('') + end;
  }
  /** A line that comes out of noise letter by letter, as long as it will be from the first: as much of its translation as there is of it, and the noise after. */
  function decoded(t) {
    const k = JOINED.test(t) && keyOf(t);
    if (!k) return null;
    order = order || [...words.keys()].sort();
    let a = 0, b = order.length, best = 0, line = '', noise = '';
    while (a < b) { const m = (a + b) >> 1; if (order[m] < k.key) a = m + 1; else b = m; }
    // The lines that begin as it does stand to either side of it, those that go with it the longest first.
    for (const by of [-1, 1]) for (let j = by < 0 ? a - 1 : a, i; order[j]; j += by) {
      for (i = 0; i < order[j].length && order[j][i] === k.key[i]; ) i++;
      if (i <= best || !JOINED.test(k.key.slice(0, i))) break;
      const rest = rawOf({ key: k.key.slice(i), nums: k.nums }), left = order[j].slice(i), most = left.replace(PLACE, '0').length;
      // Noise is no letter of the page's own tongue, and stands where such letters will.
      if (JOINED.test(rest) || !JOINED.test(left) || (left.includes('{') ? rest.length < most : rest.length !== most)) continue;
      best = i; line = order[j]; noise = rest;
    }
    const w = line && [...filled(words.get(line), k.nums, to).replace(PLACE, '')];
    return w ? w.slice(0, Math.floor(w.length * best / line.length)).join('') + noise : null;
  }
  /** What is written right before a node on its line, with no space between: its last letter as the page wrote it. */
  function lead(n) {
    let p = n.previousSibling;
    if (!p && INLINE.test(n.parentElement.tagName)) p = n.parentElement.previousSibling;
    while (p && p.nodeType === 1 && INLINE.test(p.tagName) && p.lastChild) p = p.lastChild;
    return p && p.nodeType === 3 ? written(p).slice(-1) : '';
  }
  /**
   * The lines put over the page's own, without their spaces. One that stands where no line was put, once the page's own are
   * back, the page has made itself of what it read here: a copy, or its letters each apart.
   */
  const laid = new Set();
  function lay(w, t) {
    const s = close(w);
    if (s === close(t) || !/\p{L}/u.test(s) || s.length < (JOINED.test(s) ? 2 : 4)) return;
    if (laid.size >= MOST) laid.clear();
    laid.add(s);
  }
  const written = (n) => { const w = was.get(n); return w && w.says === n.data ? w.was : n.data; };
  function write(n, t, says) {
    const p = n.parentElement;
    was.set(n, { was: t, says });
    if (n.data !== says) n.data = says;
    if (says === t || !p) return;
    if (worded.has(p)) again(p); else { worded.add(p); sides.observe(p); }
  }
  /** A line that changes where it stands is measured anew once it has stood a moment: nothing else tells that it is cut now, or that it no longer is. */
  const worded = new WeakSet(), stood = new Map();
  function again(p) {
    clearTimeout(stood.get(p));
    stood.set(p, setTimeout(() => {
      stood.delete(p);
      if (off || !p.isConnected || [...p.childNodes].some((n) => alone.has(n))) return;
      const by = [...sized].find(([, g]) => g.lines.some(([l]) => l === p));
      if (by) undo(by[0]);
      (by ? by[1].lines.map(([l]) => l) : [p]).forEach((l) => { goes.delete(l); sides.unobserve(l); sides.observe(l); });
    }, 200));
  }

  /** What is known, by its letters without a space between them. */
  function lines() {
    if (!bare) { bare = new Map(); for (const [k, w] of words) if (!k.includes('{')) bare.set(close(k), w); }
    return bare;
  }

  /**
   * A line set one letter to an element, to move each by itself. The letters say nothing alone, so the line is looked up
   * whole, and its translation shared out over the same elements: a word to each, or, where each letter has its own place, as many letters to each.
   */
  function lettered(n) {
    let row = n.parentElement.parentElement;
    for (let up = 0; row && up < 3; row = row.parentElement, up++) {
      const tried = tries.get(row) || 0;
      if (tried > CELLS) return false;
      tries.set(row, tried + 1);
      const cells = [], gaps = [], walk = document.createTreeWalker(row, 4);
      for (let c; (c = walk.nextNode()); ) {
        const one = letters(written(c)).length;
        if (one > 1 || cells.length > CELLS) return false;
        if (one) cells.push(c); else if (c.data.includes(NBSP)) gaps.push(c);
      }
      if (cells.length < 2) continue;
      const w = lines().get(close(cells.map(written).join('')));
      if (!w) continue;
      lay(w, '');
      // Letters that each have their own place: a word to each where they stand one under another, for it is read across.
      const placed = /absolute|fixed/.test(getComputedStyle(cells[1].parentElement).position), at = placed ? cells.map((c) => c.parentElement.getBoundingClientRect()) : [];
      const under = at.length && at.every((r, i) => !i || (Math.abs(r.left - at[0].left) < 2 && r.top > at[i - 1].top)), apart = !SPACED || (placed && !under), parts = apart ? [...w] : w.split(' '), all = cells.length;
      const share = (i) => ((under || !apart) && parts.length <= all ? parts.slice(i, i + 1) : parts.slice(Math.floor(i * parts.length / all), Math.floor((i + 1) * parts.length / all)));
      let left = parts.length;
      gaps.forEach((c) => write(c, written(c), ''));
      cells.forEach((c, i) => {
        const mine = share(i);
        left -= mine.length;
        write(c, written(c), (mine.join(apart ? '' : ' ') + (!apart && !under && mine.length && left ? ' ' : '')).replace(/ /g, NBSP));
        if (placed) { alone.add(c); sides.unobserve(c.parentElement); c.parentElement.style.setProperty('overflow-wrap', 'normal'); }
      });
      return true;
    }
    return false;
  }

  /**
   * Where the letters' places of a line are moved to, once the page shows them. What the page sets one by, its left edge (0),
   * its middle or its right one (1), is seen by making it wider for a moment. Only where the page's places are as wide as its
   * letters were, and all of a line or none of it.
   */
  const seats = new WeakMap(), seated = new IntersectionObserver((es) => {
    const lines = new Set(es.map(({ target: e, isIntersecting }) => (isIntersecting && (seated.unobserve(e), seats.get(e)) || {}).line));
    // And once more when the page has had time to lay itself out for its typeface.
    lines.forEach((line) => { if (line) { seat(line); setTimeout(() => seat(line), 300); } });
  });
  /** Where a place stood before the page turned it: on a curve, letters that are side by side at their foot are not so at their middle. */
  function placed(e) {
    const r = e.getBoundingClientRect(), css = getComputedStyle(e), m = new DOMMatrix(css.transform), [ox, oy] = css.transformOrigin.split(' ').map(parseFloat), x = ox - e.offsetWidth / 2, y = oy - e.offsetHeight / 2;
    return [(r.left + r.right) / 2 + m.a * x + m.c * y - ox, (r.top + r.bottom) / 2 + m.b * x + m.d * y - oy];
  }
  function seat(line) {
    const there = line.filter((e) => (seats.get(e) || {}).line === line && e.offsetWidth), was = there.map(placed);
    if (!there.length) return;
    let by;
    set(there, () => {
      const had = there.map((e) => e.style.paddingRight), all = (px) => there.forEach((e, k) => { e.style.paddingRight = px || had[k]; });
      all('20px'); by = there.map((e, k) => Math.min(1, Math.max(0, Math.round((was[k][0] - placed(e)[0]) / 10) / 2))); all();
    });
    // How far apart the first and the last place in sight are set, beside how far their letters were.
    const [a, b] = [0, there.length - 1].map((k) => [was[k][0] + by[k] * there[k].offsetWidth - parseFloat(getComputedStyle(there[k]).marginLeft), was[k][1], seats.get(there[k]).at(by[k])]);
    const apart = a[2] === b[2] ? 1 : Math.hypot(b[0] - a[0], b[1] - a[1]) / ((b[2] - a[2]) * parseFloat(getComputedStyle(there[0]).fontSize));
    // Letters set a little apart stand so far from the line's middle that what comes in their places would come apart with them.
    there.forEach((e, k) => { const own = seats.get(e); e.style.marginLeft = Math.abs(apart - 1) > 0.1 ? '' : (own.move(by[k]) - (own.at(by[k]) - own.mid) * (apart - 1)).toFixed(3) + 'em'; });
  }
  /**
   * Lines set one letter to an element, all of them in one place, each letter put where it goes by the page. They are told
   * apart by the lines that are known, where those are nearly all of it. A letter's place is as wide as the letter was, so
   * what comes in it is set smaller; a line that would be too small for that stays as the page wrote it.
   */
  function inRun(n) {
    const row = n.parentElement.parentElement;
    let run = runs.get(row);
    if (run && run.has(n)) return run.get(n);
    if (row.children.length <= WEEK || !/absolute|fixed/.test(getComputedStyle(n.parentElement).position)) return false;
    const every = [...row.children].map((e) => e.firstChild).filter((c) => c && c.nodeType === 3 && !c.nextSibling), cells = every.filter((c) => letters(written(c)).length === 1);
    const all = cells.map((c) => close(written(c))), text = all.join(''), long = [...new Set([...lines().keys()].map((k) => k.length))].filter((l) => l > 1).sort((a, b) => b - a), sets = [];
    runs.set(row, (run = new Map(cells.map((c) => [c, false]))));
    if (text.length !== cells.length || cells.length > MOST) return false;
    let known = 0;
    for (let i = 0; i < text.length; ) {
      const l = long.find((l) => i + l <= text.length && lines().has(text.slice(i, i + l)));
      if (l) { sets.push([i, l]); known += l; }
      i += l || 1;
    }
    if (known < text.length * 0.7) return false;
    const ink = document.createElement('canvas').getContext('2d'), css = getComputedStyle(n.parentElement), wide = (t) => ink.measureText(t).width;
    ink.font = `${css.fontWeight} 100px ${css.fontFamily}`;
    // How high its small letters are to its size: what it is set smaller by, under whatever size the page gives it.
    const high = ink.measureText('x').actualBoundingBoxAscent / 100 || 0.5;
    for (const [i, l] of sets) {
      // The spaces the page left in it too: the words are other ones.
      const own = every.slice(every.indexOf(cells[i]), every.indexOf(cells[i + l - 1]) + 1), rooms = own.map((c) => wide(written(c))), room = rooms.reduce((a, b) => a + b, 0), w = lines().get(text.slice(i, i + l)), small = room * 0.96 / wide(w);
      if (!(small >= 0.45)) continue;
      lay(w, '');
      // Set as a word is: a letter goes to the place its middle comes over where the word stands in the middle of the line's room, and is moved to where it is in the word (seat).
      const mine = own.map(() => ''), from = own.map(() => 0), size = Math.min(1, small), spare = room - wide(w) * size, line = own.map((c) => c.parentElement);
      let k = 0, end = rooms[0], head = '', left = 0;
      for (const c of w) {
        // As far as the letters before it go, set together: some stand closer than each alone.
        const at = wide(head) * size;
        while (k < own.length - 1 && spare / 2 + at + wide(c) * size / 2 > end) end += rooms[++k];
        // A space at either end of what a place holds is where it stands, not in it: it may be of another typeface.
        if (!mine[k] && c !== ' ') from[k] = at;
        if (mine[k] || c !== ' ') mine[k] += c;
        head += c;
      }
      own.forEach((c, k) => {
        const e = line[k], says = mine[k].trimEnd(), start = left;
        left += rooms[k];
        run.set(c, true); write(c, written(c), says.replace(/ /g, NBSP)); alone.add(c); sides.unobserve(e);
        if (small < 1) e.style.setProperty('font-size-adjust', (small * high).toFixed(3));
        seats.set(e, { line, mid: room / 200, at: (by) => (start + by * rooms[k]) / 100, move: (by) => (from[k] - start + by * (spare + wide(says) * size - rooms[k])) / 100 });
        if (says) seated.observe(e);
      });
    }
    return run.get(n);
  }

  /**
   * The sentence a text is a part of, where it runs on through elements set in its line (a word in bold): its texts in order,
   * each marked or not, and the whole with those marked in <b>. None where nothing stands beside them, as in a row of labels.
   */
  function sentence(n) {
    let top = n.parentElement;
    const inline = (e) => INLINE.test(e.tagName) && !e.matches(OWN) && getComputedStyle(e).display === 'inline';
    if (top.childNodes.length < 2 && !INLINE.test(top.tagName)) return null;
    while (top.parentElement && inline(top)) top = top.parentElement;
    let at = n;
    while (at.parentNode !== top) at = at.parentNode;
    const texts = [];
    /** Its one text; undefined for what ends the sentence. */
    const one = (c) => {
      if (c.nodeType === 3) return [c, false];
      if (c.nodeType !== 1 || !inline(c)) return undefined;
      const w = document.createTreeWalker(c, 4), t = w.nextNode();
      return t && !w.nextNode() && c.querySelectorAll('br,img,svg,canvas,input,button').length === 0 ? [t, true] : undefined;
    };
    const mine = one(at);
    if (!mine) return null;
    texts.push(mine);
    for (let c = at.previousSibling, t; c && (c.nodeType === 8 || (t = one(c))); c = c.previousSibling) if (c.nodeType !== 8) texts.unshift(t);
    for (let c = at.nextSibling, t; c && (c.nodeType === 8 || (t = one(c))); c = c.nextSibling) if (c.nodeType !== 8) texts.push(t);
    const marks = texts.filter(([, m]) => m).length, says = texts.map(([c, m]) => [written(c), m]);
    if (!marks || marks > WEEK || says.some(([t]) => t.includes('<')) || !says.some(([t, m]) => !m && /\p{L}/u.test(t)) || !says.some(([t, m]) => m && LETTER.test(t))) return null;
    return { texts, text: says.map(([t, m]) => (m ? `<b>${t}</b>` : t)).join('') };
  }
  /** A sentence put over its texts: what is marked to the text that was, and the rest to the texts between, or to the one beside it. */
  function sentenced(n) {
    const s = sentence(n), w = s && said(s.text);
    if (!w) return false;
    lay(w.replace(/<\/?b>/g, ''), s.text.replace(/<\/?b>/g, ''));
    const parts = w.split(/<\/?b>/), to = new Map(s.texts.map(([c]) => [c, '']));
    let mark = -1;
    // By the mark it comes after: the text there, and the marked one.
    const between = [], marked = [];
    for (const [c, m] of s.texts) { if (m) marked[++mark] = c; else between[mark + 1] = between[mark + 1] || c; }
    parts.forEach((t, i) => {
      const at = i >> 1, c = i % 2 ? marked[at] : between[at] || marked[at] || marked[at - 1];
      to.set(c, to.get(c) + t);
    });
    to.forEach((t, c) => write(c, written(c), t));
    return true;
  }

  /** One of many letters side by side whose line is not known: put into another tongue one by one they would say nothing. */
  function spelt(p) {
    let many = 0;
    for (let e = p.parentElement.firstElementChild; e && many <= WEEK; e = e.nextElementSibling) if (letters(e.textContent).length === 1 && /\p{L}/u.test(e.textContent)) many++;
    return many > WEEK;
  }

  function put(n) {
    const p = n.parentElement, w = was.get(n);
    if (!p || SKIP.test(p.tagName) || (w && w.says === n.data) || !/\S/.test(n.data)) return;
    let t = n.data;
    const alone = p.childNodes.length === 1, before = alone ? last.get(p) : undefined;
    // The page read its own text back, and wrote it again with more after it.
    if (before && before.says !== before.was && t !== before.was && t.startsWith(before.says)) t = before.was + t.slice(before.says.length);
    if (given.here && !p.closest(OWN) && sentenced(n)) return;
    if (letters(t).length === 1 && p.parentElement && (lettered(n) || inRun(n) || spelt(p))) return;
    let out = said(t);
    if (out === null) out = typed(t, before) ?? decoded(t);
    if (out !== null && p.closest(OWN)) out = null;
    if (out !== null && SPACED && LETTER.test(t[0]) && LETTER.test(out[0])) { const l = lead(n); if (LETTER.test(l) && (JOINED.test(l) || JOINED.test(t[0]))) out = ' ' + out; }
    if (alone) last.set(p, { was: t, says: out === null ? n.data : out });
    if (out === null) was.delete(n); else { lay(out, t); write(n, t, out); }
  }
  /**
   * A line that leaves the screen to a side in this tongue, that its own box cuts, or that runs into a control or the one
   * beside its own, where the page's own would not, is set smaller with the lines beside it, down to SMALL. It is looked at once
   * it stands still, and again from its own size where it has come to stand otherwise: a page lays itself out late, and moves.
   */
  const SMALL = 0.6, NEAR = 3, ROOM = 4, due = new Map(), sized = new Map(), goes = new WeakMap(), alone = new WeakSet();
  let looks = 0;
  /** How far a box is out of the screen, to either side. */
  const out = (r) => (r.width ? Math.max(r.right - innerWidth, -r.left) : 0);
  function box(e) { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }
  /** How far a line is past the box around it that cuts it, to either side. */
  function past(e, r) {
    for (let up = e, n = 0; r.width && up && up !== document.body && n < 4; up = up.parentElement, n++) {
      if (up.scrollWidth > up.clientWidth && /hidden|clip/.test(getComputedStyle(up).overflowX)) { const b = up.getBoundingClientRect(); return Math.max(r.right - b.right, b.left - r.left); }
    }
    return -Infinity;
  }
  const PRESSED = ['button', 'a'].map((t) => document.getElementsByTagName(t)), clear = (s) => s.checkVisibility && s.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  /** How far a line that is no control's runs into one's words, line by line of it: one that is in sight, with nothing lying over it. */
  function onto(e, r, room) {
    let far = 0, rows;
    for (const all of PRESSED) for (const s of all.length > CELLS ? [] : all) {
      const b = s.getBoundingClientRect();
      if (!b.width || b.left - room > r.right || b.right + room < r.left || b.top > r.bottom || b.bottom < r.top || e.contains(s)) continue;
      const q = box(s);
      if (!rows) { const g = document.createRange(); g.selectNodeContents(e); rows = [...g.getClientRects()]; }
      const by = Math.max(0, ...rows.map((l) => (q.width && Math.min(l.bottom, q.bottom) - Math.max(l.top, q.top) > Math.min(l.height, q.height) / 4 ? Math.min(l.right, q.right) - Math.max(l.left, q.left) + room : 0)));
      // What lies over it is asked last, and only of one that is met: it is the one question that can take long.
      if (by <= Math.max(1, far) || !clear(s)) continue;
      const top = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2);
      if (top && s.contains(top)) far = by;
    }
    return far > 1 ? { far, row: e } : null;
  }
  /** The control beside a line's own, of its kind, whose words it runs into or comes nearer to than `room`: how far, and the row of them. */
  function into(e, r, room) {
    const own = r.width && e.closest('button,a,li,[role=tab]');
    if (r.width && !own) return onto(e, r, room);
    for (const s of own ? [own.previousElementSibling, own.nextElementSibling] : []) {
      if (!s || s.tagName !== own.tagName || !clear(s)) continue;
      const q = box(s), far = Math.min(r.right, q.right) - Math.max(r.left, q.left) + room;
      if (q.width && far > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > Math.min(r.height, q.height) / 2) return { far, row: own.parentElement };
    }
    return null;
  }
  function textOff(e, room = NEAR) { const r = box(e), i = into(e, r, room); return Math.max(out(r), past(e, r), i ? i.far : -Infinity); }
  /** Where a line stands, and how the page sets what it is in. */
  function stands(e) {
    const r = e.getBoundingClientRect(), p = e.parentElement, o = p && p.getBoundingClientRect();
    return [innerWidth, innerHeight, r.left, r.width, o ? o.width : 0, o ? o.height : 0, p ? parseFloat(getComputedStyle(p).fontSize) : 0];
  }
  /** Whether it stands otherwise than it did: by a pixel, for a page sets the same words a hair wider or narrower at times. */
  const moved = (at, then) => at.some((v, i) => Math.abs(v - then[i]) >= 1);
  function beside(e) {
    let row = e;
    while (out(row.getBoundingClientRect()) > 1 && row.parentElement && row.parentElement !== document.body) row = row.parentElement;
    const at = box(e), met = into(e, at, NEAR), all = new Set([e]);
    if (met) row = met.row;
    const w = document.createTreeWalker(row, 4);
    for (let n; (n = w.nextNode()); ) {
      const p = was.get(n), l = n.parentElement;
      if (!p || p.says !== n.data || p.says === p.was || all.has(l)) continue;
      const r = box(l);
      if (Math.min(r.bottom, at.bottom) - Math.max(r.top, at.top) > Math.min(r.height, at.height) / 2) all.add(l);
    }
    return [...all];
  }
  /** Sets styles where an element's own easing does not hold them back. */
  function set(lines, how) {
    const eased = lines.map((l) => [l.style.getPropertyValue('transition'), l.style.getPropertyPriority('transition')]);
    lines.forEach((l) => l.style.setProperty('transition', 'none', 'important'));
    how();
    lines.forEach((l) => getComputedStyle(l).fontSize);
    lines.forEach((l, i) => l.style.setProperty('transition', ...eased[i]));
  }
  const stays = ([l, , , px]) => l.style.getPropertyPriority('font-size') === 'important' && l.style.getPropertyValue('font-size') === px;
  /** The size the page gives a line now, under the one it was given here. */
  function pageSize([l, own, how, px]) {
    let now = '';
    set([l], () => { l.style.setProperty('font-size', own, how); now = getComputedStyle(l).fontSize; l.style.setProperty('font-size', px, 'important'); });
    return now;
  }
  /** The page's own sizes again, but for a line the page has since set itself. */
  function undo(e) {
    const { lines } = sized.get(e);
    sized.delete(e);
    set(lines.map(([l]) => l), () => lines.forEach((h) => { if (stays(h)) h[0].style.setProperty('font-size', h[1], h[2]); else goes.set(e, (goes.get(e) || 0) + 1); }));
  }
  function fit(e) {
    if (goes.get(e) > 3 || [...sized.values()].some((g) => g.lines.some(([l]) => l === e)) || textOff(e) <= 1) return;
    for (let up = e; up && up !== document.body; up = up.parentElement) if (up.scrollWidth > up.clientWidth && /auto|scroll/.test(getComputedStyle(up).overflowX)) return;
    // What the page has written since is put over first: what is done here is not the page's.
    heard(eye.takeRecords());
    const lines = beside(e), full = textOff(e), left = out(box(e)) >= full, room = lines.map((l) => (textOff(l) > 1 ? ROOM : NEAR)), puts = [];
    lines.forEach((l) => l.childNodes.forEach((n) => { const p = was.get(n); if (p && p.says === n.data) puts.push([n, p]); }));
    puts.forEach(([n, p]) => { n.data = p.was; });
    const own = lines.map((l, i) => textOff(l, room[i]));
    puts.forEach(([n, p]) => { n.data = p.says; });
    // As near the edge as the page's own came, or a little from it. What the page itself sends past the edge is let go.
    const most = Math.max(own[0], -innerWidth * EDGE / 2), over = () => lines.some((l, i) => own[i] <= 1 && textOff(l, room[i]) > (i ? 1 : most));
    const held = lines.map((l) => [l, l.style.getPropertyValue('font-size'), l.style.getPropertyPriority('font-size'), '']);
    if (own[0] <= 1) set(lines, () => {
      const px = lines.map((l) => parseFloat(getComputedStyle(l).fontSize));
      for (let s = 0.95; s >= SMALL - 0.01 && over(); s -= 0.05) lines.forEach((l, i) => { l.style.setProperty('font-size', px[i] * s + 'px', 'important'); held[i][3] = l.style.getPropertyValue('font-size'); });
      sized.set(e, { lines: held, size: px[0] + 'px' });
    });
    // Not one that a smaller size would bring back either, nor one that is cut or crossed all the same.
    const now = textOff(e), back = own[0] <= 1 && now < full - 1 && (left || now <= 1);
    if (sized.has(e) && !back) undo(e);
    if (back) sized.get(e).at = stands(e); else goes.set(e, (goes.get(e) || 0) + 1);
    eye.takeRecords();
  }
  function look() {
    looks = 0;
    let soon = false;
    [...sized].forEach(([e, g]) => {
      if (!e.isConnected) { sized.delete(e); return; }
      if (sized.get(e) !== g) return;
      const at = stands(e);
      if (!moved(at, g.at) && stays(g.lines[0]) && pageSize(g.lines[0]) === g.size) { g.now = null; return; }
      // Measured anew once it stands still, in one go: the size between the two is never seen.
      if (g.now && moved(at, g.now) && (g.n = (g.n || 0) + 1) >= 50) undo(e);
      else if (g.now && !moved(at, g.now)) { undo(e); g.lines.forEach(([l]) => fit(l)); } else { g.now = at; soon = true; }
    });
    due.forEach((d, e) => {
      const at = e.isConnected && stands(e);
      if (at && moved(at, d.at) && (d.n = (d.n || 0) + 1) < 50) { d.at = at; return; }
      due.delete(e);
      if (at && !moved(at, d.at)) fit(e);
    });
    if (due.size || sized.size) looks = setTimeout(look, due.size || soon ? 60 : 500);
  }
  const sides = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting && textOff(e.target) > 1 && !due.has(e.target)) due.set(e.target, { at: stands(e.target) }); });
    if (due.size) { clearTimeout(looks); looks = setTimeout(look, 60); }
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  // A typeface that comes later sets every line wider or narrower than it was measured.
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => {
    [...sized.keys()].forEach((e) => { undo(e); fit(e); });
    const w = document.createTreeWalker(document.body || document.documentElement, 4), apart = [];
    for (let n; (n = w.nextNode()); ) { const p = was.get(n); if (p && alone.has(n)) apart.push(n); else if (p && p.says !== p.was) { sides.unobserve(n.parentElement); sides.observe(n.parentElement); } }
    // Letters set by themselves are shared out anew: what goes to each place is told by how wide they are.
    if (off || !apart.length) return;
    heard(eye.takeRecords());
    apart.forEach(back);
    runs = new WeakMap();
    apart.forEach((n) => { tries.delete(n.parentElement.parentElement); put(n); });
    eye.takeRecords();
  });

  /** What a screen or a reader aloud says of an element beside its text. A loading bar's is for the bridge, which reads it. */
  const LABELS = ['placeholder', 'aria-label', 'title', 'alt'], LABELLED = '[placeholder],[aria-label],[title],[alt]';
  const told = new WeakMap();
  function label(e, k) {
    const t = e.getAttribute(k), had = told.get(e) || {};
    if (!t || (had[k] && had[k].says === t) || e.matches('[role=progressbar]')) return;
    const out = said(t);
    if (out === null || out === t || e.closest(KEPT)) return;
    had[k] = { was: t, says: out };
    told.set(e, had);
    e.setAttribute(k, out);
  }
  const labels = (e) => LABELS.forEach((k) => label(e, k));

  /**
   * What is drawn on a canvas: the translation where the text would be. A canvas breaks no line, so one that would leave it
   * is drawn smaller, down to SMALL, and then narrower. A letter alone is a picture of itself.
   */
  const EDGE = 0.04;
  /** Whether a text with a translation was last drawn on a canvas as written, by canvas; and those canvases. */
  const inked = new WeakMap(), inks = [];
  function drawn(t, canvas, ink) {
    if (given.here && typeof t === 'string') drew(t, canvas);
    const w = words.size && typeof t === 'string' && letters(t).length > 1 ? said(t) : null;
    if (w === null || (canvas.closest && canvas.closest(KEPT))) return null;
    if (ink) { if (!inked.has(canvas) && inks.length < CELLS) inks.push(new WeakRef(canvas)); inked.set(canvas, off); }
    return off ? null : w;
  }
  /** What a canvas shows, small; the same for one that cannot be read. */
  function shows(canvas) {
    try {
      const x = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }).getContext('2d');
      x.drawImage(canvas, 0, 0, 48, 48);
      return x.getImageData(0, 0, 48, 48).data.join();
    } catch (_) { return ''; }
  }
  /** How far a text may go from where it is anchored, in the canvas's own measure; none told where it is turned. */
  function room(x2d, x) {
    const m = x2d.getTransform(), wide = x2d.canvas.width, at = m.a * x + m.e, by = Math.abs(m.a), edge = wide * EDGE;
    if (m.b || m.c || !by || at < 0 || at > wide) return Infinity;
    const right = wide - at, side = x2d.textAlign, rtl = x2d.direction === 'rtl';
    if (side === 'center') return Math.max(0, 2 * (Math.min(at, right) - Math.min(edge, at, right) / 2)) / by;
    const back = side === 'right' || side === (rtl ? 'start' : 'end');
    return Math.max(0, back ? at - Math.min(edge, right) : right - Math.min(edge, at)) / by;
  }
  [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].forEach((C) => {
    if (!C) return;
    const own = C.prototype, measure = own.measureText;
    own.measureText = function(t) { const w = drawn(t, this.canvas); return measure.call(this, w === null ? t : w); };
    ['fillText', 'strokeText'].forEach((k) => {
      const draw = own[k];
      own[k] = function(t, x, y, most) {
        const w = drawn(t, this.canvas, true);
        if (w === null) return draw.apply(this, arguments);
        const has = measure.call(this, w).width, may = Math.max(measure.call(this, t).width, Math.min(room(this, x), most === undefined ? Infinity : most));
        if (has <= may) return most === undefined ? draw.call(this, w, x, y) : draw.call(this, w, x, y, most);
        const s = Math.max(SMALL, may / has);
        this.save();
        this.transform(s, 0, 0, s, x - x * s, y - y * s);
        draw.call(this, w, x, y, may / s);
        this.restore();
      };
    });
  });

  function walk(root) {
    const all = [], w = document.createTreeWalker(root, 4);
    while (w.nextNode()) all.push(w.currentNode);
    all.forEach(put);
    if (root.matches && root.matches(LABELLED)) labels(root);
    root.querySelectorAll(LABELLED).forEach(labels);
  }
  /** What the page wrote, in place again of what stands there for it. */
  function back(root) {
    const one = (n) => {
      const w = was.get(n), p = n.parentElement;
      if (w && w.says === n.data) n.data = w.was;
      if (w) was.delete(n);
      if (!p) return;
      last.delete(p);
      if (alone.has(n)) { seats.delete(p); ['font-size-adjust', 'overflow-wrap', 'margin-left'].forEach((k) => p.style.removeProperty(k)); }
    };
    if (root.nodeType === 3) { one(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    const w = document.createTreeWalker(root, 4), at = (e) => { const had = told.get(e) || {}; LABELS.forEach((k) => { if (had[k] && had[k].says === e.getAttribute(k)) e.setAttribute(k, had[k].was); }); told.delete(e); };
    while (w.nextNode()) one(w.currentNode);
    if (root.nodeType === 1) at(root);
    root.querySelectorAll(LABELLED).forEach(at);
  }
  function heard(ms) {
    if (given.here) for (const m of ms) if (m.type === 'attributes') tag(m.target, m.attributeName); else for (const n of m.type === 'childList' ? m.addedNodes : [m.target]) hears(n);
    if (!words.size) return;
    // As written: only what the page puts back in, that it had taken out while it was in this tongue.
    if (off) {
      for (const m of ms) if (m.type === 'childList') m.addedNodes.forEach(back);
      if (ms.some((m) => (m.type === 'characterData' ? [m.target] : m.type === 'childList' ? [...m.addedNodes] : []).some((n) => laid.has(close(n.textContent))))) anew();
      return;
    }
    for (const m of ms) if (m.type === 'characterData') put(m.target); else if (m.type === 'attributes') label(m.target, m.attributeName); else m.addedNodes.forEach((n) => { if (n.nodeType === 3) put(n); else if (n.nodeType === 1) walk(n); });
  }
  const eye = new MutationObserver(heard);
  const watch = (root) => eye.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: LABELS });
  const roots = [document], shadow = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function(o) { const r = shadow.call(this, o); roots.push(new WeakRef(r)); watch(r); return r; };

  /**
   * The lines the page shows, for the app to have translated on this device. A text is told once it has stood a moment, so
   * not each letter of one being typed out; a count that runs, a few times at most; a line set one letter to an element, as
   * the line it is. Nothing of the page is changed by it.
   */
  const HOLD = 150, FEW = 4, asked = new Map(), news = new Map(), seen = new Map(), before = new WeakMap(), lang = document.documentElement.lang;
  let fresh = new Set(), telling = 0;
  const soon = () => { telling = telling || setTimeout(() => tell(false), HOLD); };
  function tells(t, e) {
    const k = t && asked.size < MOST && keyOf(t);
    if (!k || words.has(k.key) || (e && e.closest(OWN))) return;
    const raw = rawOf(k), had = asked.get(k.key) || new Set();
    if (had.has(raw) || had.size >= FEW || words.has(raw)) return;
    asked.set(k.key, had.add(raw));
    fresh.add(raw);
    soon();
  }
  /** What stands in an element that comes, or is there as the page begins. */
  function hears(n) {
    if (n.nodeType === 3) {
      const p = n.parentElement, w = was.get(n), k = p && !SKIP.test(p.tagName) && !(w && w.says === n.data) && keyOf(n.data);
      if (!k || words.has(k.key)) { news.delete(n); return; }
      const raw = rawOf(k), had = before.get(p);
      before.set(p, { key: k.key, raw });
      // The same words with another number: a count that runs never stands.
      if (had && had.key === k.key && had.raw !== raw) tells(n.data, p); else if (news.size < MOST) { news.set(n, performance.now()); soon(); }
      return;
    }
    if (n.nodeType !== 1 && n.nodeType !== 9) return;
    const w = document.createTreeWalker(n, 4);
    while (w.nextNode()) hears(w.currentNode);
    [...(n.matches && n.matches(LABELLED) ? [n] : []), ...n.querySelectorAll(LABELLED)].forEach((e) => LABELS.forEach((k) => tag(e, k)));
  }
  /** A label of an element, but one put there here. */
  function tag(e, k) { const t = e.getAttribute(k), had = (told.get(e) || {})[k]; if (!had || had.says !== t) tells(t, e); }
  /** The line a letter alone in its element is of: the most of what is around it that is set so. */
  function rowOf(n) {
    let row = n.parentElement.parentElement, line = null;
    for (let up = 0; row && up < 3; row = row.parentElement, up++) {
      const w = document.createTreeWalker(row, 4);
      let s = '', many = 0;
      while (w.nextNode()) { const t = written(w.currentNode), l = letters(t).length; if (l > 1 || many > CELLS) return line; many += l; s += l ? t.trim() : t && ' '; }
      if (many > 1) line = s;
    }
    return line;
  }
  /** Tells the app what has stood long enough; all there is as the page begins. */
  function tell(all) {
    const now = performance.now();
    telling = 0;
    for (const [n, at] of [...news]) {
      if (!all && now - at < HOLD) continue;
      news.delete(n);
      if (!n.isConnected || !n.parentElement) continue;
      const s = sentence(n), line = s ? s.text : letters(n.data).length === 1 && n.parentElement.parentElement && rowOf(n);
      tells(line || n.data, n.parentElement);
    }
    if (fresh.size) parent.postMessage({ tiffin: 'tongue', lines: [...fresh], lang }, '*');
    fresh = new Set();
    clearTimeout(telling); telling = 0;
    if (news.size) soon();
  }
  /** On a canvas: what is drawn there for that long, and is drawn again as it is told. */
  function drew(t, canvas) {
    const at = performance.now(), first = seen.get(t);
    if (first === undefined) { if (seen.size < MOST && letters(t).length > 1) seen.set(t, at); } else if (first && at - first > HOLD) { seen.set(t, 0); if (!(canvas.closest && canvas.closest(KEPT))) tells(t); }
  }

  const every = (f) => roots.forEach((r) => { const at = r === document ? document.documentElement : r.deref(); if (at) f(at); });
  let css = null;
  function take(more) {
    for (const [k, w] of Object.entries(more)) if (typeof w === 'string' && w) words.set(k, w);
    if (!off) wear();
  }
  function wear() {
    found = new Map(); order = bare = null; runs = new WeakMap();
    if (!words.size) return;
    document.documentElement.lang = to;
    if (!css) try {
      // A line that breaks only between its words has none to break at in Japanese or Chinese; a long word goes on to the next
      // line. A line of Korean breaks between its words, and no line of Japanese begins with a small letter or a long mark.
      const own = new CSSStyleSheet();
      own.replaceSync('body *{overflow-wrap:break-word}' + (SPACED ? to === 'ko' ? 'body *{word-break:keep-all}' : '' : `body,body *{word-break:normal!important;${to === 'ja' ? 'word-break:auto-phrase!important;' : ''}line-break:strict}`));
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, own];
      css = own;
      // Japanese and Chinese have their characters from the device (src/play/fonts.ts), from when there are any here.
      if (given.here && !SPACED) document.querySelectorAll('link[href*="assets/fonts"]').forEach((l) => { if (!l.href.includes('?')) l.href += '?han=device'; });
    } catch (_) {
    }
    every(walk);
  }
  /** Asks the app to load the page anew: what it shows is not to be turned where it stands. */
  function anew() { laid.clear(); parent.postMessage({ tiffin: 'tongue', anew: true }, '*'); }
  /** Whether a line put here is still to be read on the page. */
  function remains() {
    let all = '';
    every((root) => { const w = document.createTreeWalker(root, 4); while (w.nextNode()) { const p = w.currentNode.parentElement; if (!p || !(SKIP.test(p.tagName) || p.closest(OWN))) all += close(w.currentNode.data); } });
    return [...laid].some((s) => all.includes(s));
  }
  /**
   * As its maker wrote it, or in this tongue again, where it stands: the page plays on. It is asked for anew where it has made
   * more of a translation it read back, or where a canvas shows the other of the two and is not drawn again.
   */
  function turn(so) {
    if (off === so) return;
    heard(eye.takeRecords());
    off = so;
    if (off) {
      [...sized.keys()].forEach(undo);
      due.clear();
      sides.disconnect();
      every(back);
      if (words.size) document.documentElement.lang = lang;
      if (css) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== css);
      css = null;
    } else { laid.clear(); wear(); }
    // None of this is the page's.
    eye.takeRecords();
    if (off && remains()) { anew(); return; }
    const at = inks.map((r) => r.deref()).filter(Boolean).map((c) => [c, shows(c)]);
    if (at.length) setTimeout(() => { if (off === so && at.some(([c, had]) => inked.get(c) !== so && shows(c) === had)) anew(); }, 400);
  }
  watch(document);
  // For the bridge, which finds the page's own name on it (bridge.client.js words): what the page wrote there.
  Object.defineProperty(window, '__tiffinWritten', { value: written });
  take(given.words);
  // Not all there yet: the app is asked for it, and tells it as it comes ({tiffin: 'tongue', words}, web/src/tongue.ts).
  addEventListener('message', (e) => {
    const m = e.source === parent && e.data && e.data.tiffin === 'tongue' ? e.data : {};
    if ((given.wait || given.here) && m.words && typeof m.words === 'object') take(m.words);
    if (typeof m.off === 'boolean') turn(m.off);
  });
  if (given.wait) parent.postMessage({ tiffin: 'tongue' }, '*');
  if (given.here) {
    // Read before the page is seen; and a tap is said, as a browser fetches a tongue only for one (web/src/translator.ts).
    addEventListener('DOMContentLoaded', () => { hears(document); clearTimeout(telling); tell(true); });
    ['pointerup', 'keydown'].forEach((k) => addEventListener(k, (e) => { if (e.isTrusted) parent.postMessage({ tiffin: 'tongue', tap: true }, '*'); }, { capture: true, passive: true }));
  }
})();
