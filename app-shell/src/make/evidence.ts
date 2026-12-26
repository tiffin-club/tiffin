/*
 * What a page's own code and canvas show that its layout does not (2026-12-26): a page passed every check there was while
 * the words it drew on its canvas were cut by the screen's edge, its past days were bars of Math.sin, its tall bar grew by a
 * logarithm nobody was told of, and its source link could not be tapped. Told to the agent that made it, and never a gate.
 *
 * Two kinds, kept apart. CANVAS_CUT and DEAD_LINKS are measured on the page as it plays. asksOf reads the code, which cannot
 * tell a figure from scenery (a skyline may well be random), so each is a question with the line it is about.
 */

/** Before anything of the page's own: keeps where each line of words was last drawn on a canvas. Never changes what is drawn. */
export const CANVAS_WORDS = `<script>(function(){try{var P=CanvasRenderingContext2D.prototype,kept=window.__tiffinDrawn=new Map(),N=300;['fillText','strokeText'].forEach(function(k){var own=P[k];P[k]=function(t,x,y){
  try{var c=this.canvas,s=String(t).trim();if(s&&c&&c.isConnected){var m=this.getTransform(),key=s+'|'+Math.round(m.a*x+m.c*y+m.e)+'|'+Math.round(m.b*x+m.d*y+m.f);var had=kept.get(key);
    if(had)had.at=performance.now();else{if(kept.size>=N)kept.delete(kept.keys().next().value);var w=this.measureText(s),l=w.actualBoundingBoxLeft,r=w.actualBoundingBoxRight;
      kept.set(key,{s:s,c:c,at:performance.now(),x1:m.a*(x-l)+m.c*y+m.e,x2:m.a*(x+r)+m.c*y+m.e,y:m.b*x+m.d*y+m.f,flat:!m.b&&!m.c})}}}catch(e){}
  return own.apply(this,arguments)}})}catch(e){}})();</script>`;
/**
 * The words on a canvas that the screen's left or right edge cuts, still there in the same place a moment later: what is on
 * its way in, or passing by, is not called cut. Drawn again in the last frames, or drawn once and never since.
 */
export const CANVAS_CUT = `(async function(){var kept=window.__tiffinDrawn;if(!kept||!kept.size)return null;var W=innerWidth,H=innerHeight;
  function cut(){var out={},all=[].concat(Array.from(kept.entries())),last=Math.max.apply(null,all.map(function(e){return e[1].at}));
    all.forEach(function(e){var d=e[1];if(last-d.at>120||!d.flat||!d.c.isConnected)return;var b=d.c.getBoundingClientRect(),k=b.width/d.c.width;if(!(b.width>0)||!d.c.checkVisibility({opacityProperty:true,visibilityProperty:true}))return;
      var l=b.left+d.x1*k,r=b.left+d.x2*k,y=b.top+d.y*k,w=r-l;if(y<0||y>H||w<8)return;var over=Math.max(0,-l)+Math.max(0,r-W);if(over>=3&&over<w*0.97)out[e[0]]=d.s.slice(0,40)});return out}
  var a=cut();await new Promise(function(r){setTimeout(r,300)});var b=cut();return Object.keys(b).filter(function(k){return a[k]}).map(function(k){return b[k]}).filter(function(s,i,all){return all.indexOf(s)===i}).slice(0,4)})()`;
/** The links a person sees and cannot tap: pointer-events: none on them, mostly taken from the layer they lie in. Null where one can be. */
export const DEAD_LINKS = `(function(){var dead=[],on=0;document.querySelectorAll('a[href^="http"]').forEach(function(a){var b=a.getBoundingClientRect();if(!(b.width>0&&b.height>0)||!a.checkVisibility({opacityProperty:true,visibilityProperty:true}))return;
  if(getComputedStyle(a).pointerEvents==='none')dead.push((a.textContent.trim()||a.href).replace(/\\s+/g,' ').slice(0,60));else on++});return on?null:dead.slice(0,3)})()`;

/** What the page as it plays showed: null where it was not measured. */
export interface Evidence { /** Words on its canvas cut by an edge; null where it draws none. */ cut: string[] | null; /** Links seen, not one of them to be tapped. */ dead: string[] | null }
export const strings = (v: unknown): string[] | null => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 60)) : null);

/** Code past this, or on lines longer than this, is a bundle: its one-letter names say nothing of one another. */
const CODE_MOST = 400_000, LINE_MOST = 1_000;
interface Set { name: string; is: string }
/** Each name given a value, with the words of the value: up to its comma, semicolon or closing bracket. */
function setsOf(code: string): Set[] {
  const out: Set[] = [];
  for (const m of code.matchAll(/(?<![\w.$])([A-Za-z_$][\w$]*)\s*=(?![=>])/g)) {
    let i = m.index + m[0].length, depth = 0;
    const from = i;
    for (; i < code.length && i - from < 300; i++) { const c = code[i]!; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (!depth) break; depth--; } else if (!depth && (c === ',' || c === ';' || c === '\n')) break; }
    out.push({ name: m[1]!, is: code.slice(from, i).trim() });
  }
  return out;
}
const names = (words: string, name: string): boolean => new RegExp(`(?<![\\w.$])${name.replace(/\$/g, '\\$')}(?![\\w$])`).test(words);
/** Every name whose value comes from what `source` finds, by itself or through a name that does. */
function comesFrom(sets: readonly Set[], source: RegExp): Map<string, string> {
  const from = new Map<string, string>();
  for (const s of sets) if (source.test(s.is) && !from.has(s.name)) from.set(s.name, `${s.name} = ${s.is}`);
  for (let round = 0; round < 2; round++) for (const s of sets) if (!from.has(s.name)) { const via = [...from].find(([n]) => names(s.is, n)); if (via) from.set(s.name, via[1]); }
  return from;
}
/** The width and height each box on a canvas is drawn with. */
function boxesOf(code: string): { w: string; h: string }[] {
  const out: { w: string; h: string }[] = [];
  for (const m of code.matchAll(/\.(?:fillRect|roundRect|rect)\(/g)) {
    const args: string[] = ['']; let depth = 0;
    for (let i = m.index + m[0].length; i < code.length && args.join().length < 300; i++) { const c = code[i]!; if (c === ')' && !depth) break; if ('([{'.includes(c)) depth++; if (')]}'.includes(c)) depth--; if (c === ',' && !depth) args.push(''); else args[args.length - 1] += c; }
    if (args.length >= 4) out.push({ w: args[2]!.trim(), h: args[3]!.trim() });
  }
  return out;
}

/** The words written into the code, which a canvas may draw. */
const written = (code: string): string => [...code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '').join('\n');

/** What to ask of a page that shows figures (on its screen, or as data in its code): only of one whose code can be read, and only with the line it is about. */
export function asksOf(code: string, words: string): string[] {
  if (code.length > CODE_MOST || ((words.match(/\d[\d.,:]*/g) ?? []).length < 3 && (code.match(/[\w"']\s*:\s*-?\d/g) ?? []).length < 12)) return [];
  const read = code.split('\n').filter((l) => l.length <= LINE_MOST).join('\n').replace(/^\s*\/\/.*$/gm, '');
  const sets = setsOf(read), boxes = boxesOf(read).filter((b) => b.w !== b.h);
  const grown = (source: RegExp): string | null => { const from = comesFrom(sets, source); for (const b of boxes) for (const side of [b.h, b.w]) { if (source.test(side)) return side; for (const [n, is] of from) if (names(side, n)) return is; } return null; };
  const made = grown(/Math\.(?:sin|cos|random)\(/), log = /\blog(?:arithm\w*|\s*scale)?\b|로그/i.test(words + '\n' + written(read)) ? null : grown(/Math\.log(?:10|2|1p)?\(/);
  return [
    ...(made ? [`invented: the size of a bar or box comes from ${made.slice(0, 90)}, which is no number the page was given. If a reader could take it for data, draw the real values, or take it out; scenery may stay`] : []),
    ...(log ? [`scale: a bar grows by a logarithm (${log.slice(0, 90)}) and nothing on the screen says so, so 200 times looks like twice: say it on the scale, or draw it in proportion`] : []),
  ];
}
