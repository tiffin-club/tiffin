/*
 * What a viewer's own browser would not read whole on a page (CONTEXT.md Translation), measured on the page as it plays and
 * told to its maker before it goes up. Each kind is one that Chrome's translator or Firefox's page translation was seen to get wrong:
 * a line whose letters or words stand in boxes of their own, each read as a sentence by itself; words drawn on a canvas or
 * set in an SVG; and code that asks the words on the screen what they say.
 *
 * It is told and never a gate: how a page is written is its maker's.
 */
export type ApartKind = 'letters' | 'words' | 'drawn' | 'svg' | 'compared';
export interface Apart { kind: ApartKind; /** The place, and its words as they stand; or the code. */ where: string }
const KINDS: readonly string[] = ['letters', 'words', 'drawn', 'svg', 'compared'], MOST = 6;

/** In the page, at the second it is at: changes nothing of it. */
export const APART = String.raw`(function(){try{
  var L=/\p{L}/u,out=[],W=innerWidth,H=innerHeight,PRESS='a,button,label,li,td,th,option,[role=button],[role=tab],[role=option]';
  function one(s){return Array.from(s).length===1}
  function flat(s){return s.replace(/\s+/g,' ').trim()}
  function say(kind,where){if(!out.some(function(o){return o.where===where}))out.push({kind:kind,where:where.slice(0,90)})}
  function at(e,s){var c=typeof e.className==='string'&&e.className.trim().split(/\s+/)[0];return e.tagName.toLowerCase()+(e.id?'#'+e.id:c?'.'+c:'')+' "'+flat(s).slice(0,60)+'"'}
  function box(n){var r=document.createRange();r.selectNodeContents(n);var b=r.getBoundingClientRect();return b.width>0&&b.bottom>0&&b.right>0&&b.top<H&&b.left<W?b:null}
  function shown(e){return e.checkVisibility({opacityProperty:true,visibilityProperty:true})}
  // The words in the order they stand, each with its box.
  var all=[],w=document.createTreeWalker(document.body,4),n;
  while((n=w.nextNode())&&all.length<4000){var e=n.parentElement,s=n.data.trim();if(!s||!e||/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(e.tagName)||e.closest('svg')||!shown(e))continue;var b=box(n);if(b)all.push({n:n,e:e,s:s,b:b,em:parseFloat(getComputedStyle(e).fontSize)||16})}
  function meet(a,b){var p=a;while(p&&!p.contains(b))p=p.parentElement;return p}
  /** The box a piece stands in under the line's own element: none where it only runs on in the line. */
  function boxed(e,top){for(;e&&e!==top;e=e.parentElement)if(getComputedStyle(e).display!=='inline')return true;return /flex|grid/.test(getComputedStyle(top).display)}
  /** Two pieces that are read on, one after the other: beside each other, or at the end of a line and the start of the next. */
  function on(a,b,top){if(a.e===b.e)return false;var pa=a.e.closest(PRESS),pb=b.e.closest(PRESS);if(pa!==pb)return false;
    var gap=b.b.left-a.b.right,same=Math.min(a.b.bottom,b.b.bottom)-Math.max(a.b.top,b.b.top)>Math.min(a.b.height,b.b.height)*.3;
    return same?gap<a.em*.5&&gap>-a.em:!!top&&top.contains(b.e)&&b.b.left<a.b.left&&b.b.top>=a.b.top+a.b.height*.5&&b.b.top<a.b.bottom+a.em*1.5}
  function runs(kind,fits,least){var run=[],top=null;
    function end(){if(run.length>=least&&top&&(kind==='letters'||run.every(function(p){return boxed(p.e,top)}))&&!out.some(function(o){return o.top&&(o.top===top||o.top.contains(top))})){
      var said=flat(top.innerText);if(said.length<=240){say(kind,at(top,said));out[out.length-1].top=top}}run=[];top=null}
    all.forEach(function(p){if(!fits(p.s)){end();return}var last=run[run.length-1];if(last&&!on(last,p,top))end();last=run[run.length-1];if(last)top=top&&top.contains(p.e)?top:meet(top||last.e,p.e);run.push(p)});end()}
  runs('letters',function(s){return one(s)&&(L.test(s)||/\p{P}/u.test(s))},3);
  runs('words',function(s){return !/\s/.test(s)&&!one(s)&&(L.test(s)||/\d/.test(s))||one(s)&&L.test(s)},3);
  // Two words or more, or one of Hangul, kana or Han: a figure, a unit or an axis's letter reads the same in any tongue.
  function drawn(kind,s){s=flat(s);if((s.match(/\p{L}{2,}/gu)||[]).length>1||/[\p{sc=Hangul}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}]{2}/u.test(s))say(kind,'"'+s.slice(0,60)+'"')}
  document.querySelectorAll('svg text').forEach(function(t){if(shown(t)&&box(t))drawn('svg',t.textContent)});
  if(window.__tiffinDrawn)window.__tiffinDrawn.forEach(function(d){if(d.c.isConnected&&shown(d.c))drawn('drawn',d.s)});
  return out.map(function(o){return {kind:o.kind,where:o.where}})}catch(e){return null}})()`;

/** Code that asks an element's words what they say: `el.textContent === 'Sound on'`. It begins only where a run of code does: a file's data written into its code is one run of any length. */
const COMPARED = /(?<![\w$.\])])[\w$.\])]*\.(?:textContent|innerText)(?:\.trim\(\))?\s*[!=]==?\s*(['"`])(?:(?!\1)[^\\\n]){0,80}\1/gu;
const scripts = (html: string): string[] => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!);

/** What the page as it stood (APART) and its code have of it, a few of each kind at most; `drawn` last, as scenery may well stay as it is. */
export function apartOf(measured: unknown, html: string, js: readonly string[]): Apart[] {
  const page = (Array.isArray(measured) ? measured as Partial<Apart>[] : []).filter((a): a is Apart => KINDS.includes(a?.kind ?? '') && typeof a.where === 'string').map((a) => ({ kind: a.kind, where: a.where.slice(0, 100) }));
  const code = [...new Set([...scripts(html), ...js].flatMap((s) => [...s.matchAll(COMPARED)].filter((m) => /\p{L}{2}/u.test(m[0].slice(m[0].indexOf(m[1]!)))).map((m) => m[0].slice(0, 100))))].map((where): Apart => ({ kind: 'compared', where }));
  const few = (kind: ApartKind, most: number): Apart[] => page.filter((a) => a.kind === kind).slice(0, most);
  return [...few('letters', 2), ...few('words', 2), ...code.slice(0, 2), ...few('drawn', 3), ...few('svg', 2)].slice(0, MOST);
}

/** What was seen to happen to each, and what was read whole in its place. */
const SAID: Record<ApartKind, string> = {
  letters: 'its letters stand in elements of their own, and each was translated by itself. Written back as one line once its intro ends, it was read as a sentence',
  words: 'its words stand in boxes of their own, and each was translated by itself. Written back as one line once its intro ends, it was read as a sentence',
  drawn: 'drawn on a canvas, which Firefox left as it was written, and Chrome too where it was drawn once and not again. Scenery may well stay as it is; what a person reads was translated as HTML over the canvas',
  svg: 'text in an SVG, which Firefox translated roughly. As HTML over the drawing it was read as any other line',
  compared: 'the browser puts its own words there, and this no longer holds. The code\'s own state still does',
};
/** Each with what was seen of it, for an app that hands its model the data and not the words between the pictures. */
export const apartData = (all: readonly Apart[]): (Apart & { seen: string })[] => all.map((a) => ({ ...a, seen: SAID[a.kind] }));
/** Null where nothing was found. */
export const apartSaid = (all: readonly Apart[]): string | null => (all.length
  ? `As seen in Chrome and Firefox, a viewer's browser would read apart:\n${[...new Set(all.map((a) => a.kind))].map((kind) => `- ${all.filter((a) => a.kind === kind).map((a) => a.where).join(', ')}: ${SAID[kind]}.`).join('\n')}`
  : null);
