import { withTongue } from '../play/tongue.js';
import { keysOf, wordsIn, type Source } from './gather.js';
import { needs, speechOf, type Tongue } from './which.js';

/*
 * A page with words as wide as another tongue's in place of its own, for its maker to see before it goes up (preview.ts):
 * the same script puts them there as puts a translation (play/tongue.client.js), so what is cut here is what a reader in
 * that tongue finds cut. Nothing is translated: the words only take up the room.
 */
/** How much wider a string comes out in German, Spanish or French, by its own width in ems: three in four strings of 115 works come out no wider. */
const WIDER = { joined: [[3, 2.6], [12, 2], [Infinity, 1.75]], spaced: [[6, 1.2], [Infinity, 1.3]] } as const;
const JOINED = /[\p{sc=Hangul}\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;
/** Words with the tall letters and the long ones a European tongue has. */
const FILL = ['Über', 'größere', 'Räume', 'hören', 'Sie', 'später', 'schöne', 'Möglichkeiten', 'für', 'ruhige', 'Übergänge'];

const letter = (c: string): number => (/\p{sc=Hangul}/u.test(c) ? 0.88 : /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u3000-\u303f\uff00-\uffef]/u.test(c) ? 1
  : /\s/.test(c) ? 0.26 : /[ilIjtfr.,:;'!|]/.test(c) ? 0.28 : /[mwMW]/.test(c) ? 0.82 : /\p{Lu}/u.test(c) ? 0.66 : 0.53);
/** About how wide a string is set, in ems, a number in it as two digits. */
export const ems = (s: string): number => [...s.replace(/\{\d+\}/g, '00')].reduce((n, c) => n + letter(c), 0);

/** For each string, words as wide as its translation, with its own numbers. */
export function standIn(keys: readonly string[]): Record<string, string> {
  let at = 0;
  return Object.fromEntries(keys.map((k) => {
    const own = ems(k), want = own * WIDER[JOINED.test(k) ? 'joined' : 'spaced'].find(([to]) => own < to)![1];
    let out = (k.match(/\{\d+\}/g) ?? []).join(' ');
    for (let left = want - ems(out); left >= 0.8; left = want - ems(out)) {
      let w = FILL[at++ % FILL.length]!;
      while (w.length > 2 && ems(w) > left) w = w.slice(0, -1);
      out += (out ? ' ' : '') + w;
    }
    return [k, out || k];
  }));
}

export interface Wider {
  /** A page made ready for them, before anything else in it. */
  page: (html: string) => string;
  /** The step that sets them on the page as it stands: the lines that had to be set smaller to fit (Smaller), null where they did not come. */
  set: string;
  /** The one that puts its own back: true once they are there. */
  back: string;
}
/** A line the box around it, or the screen, has no room for at the size it is set. */
export interface Smaller { where: string; measured: string; css: string }
/** Every line's own size, and then those the script has since set under it by a tenth or more. */
const SIZES = `var had=new Map();for(var w=document.createTreeWalker(e,4),n;n=w.nextNode();){var p=n.parentElement;if(p&&n.data.trim()&&!had.has(p))had.set(p,parseFloat(getComputedStyle(p).fontSize))}`;
const SMALLER = `var out=[],px=function(v){return Math.round(v*10)/10+'px'};had.forEach(function(own,p){var now=parseFloat(getComputedStyle(p).fontSize);
if(!p.isConnected||p.style.getPropertyPriority('font-size')!=='important'||now>own*0.9||out.length>5)return;
var b=p;for(var u=p,k=0;u&&u!==document.body&&k<4;u=u.parentElement,k++)if(/hidden|clip/.test(getComputedStyle(u).overflowX)){b=u;break}
var s=getComputedStyle(b);out.push({where:p.tagName.toLowerCase()+(p.id?'#'+p.id:p.classList[0]?'.'+p.classList[0]:'')+' "'+p.textContent.trim().slice(0,24)+'"',measured:px(own)+' type set at '+px(now)+' to fit',css:['overflow','white-space','width'].map(function(c){return c+':'+s.getPropertyValue(c)}).join('; ')})});`;
/** Null for a page with no words to be read in another tongue. */
export function longer(src: Source): Wider | null {
  const { shown, carried } = wordsIn(src), speech = speechOf([...shown, ...carried]), to: Tongue = speech.main === 'de' ? 'es' : 'de';
  // A name or a term in another script than the page's own is left as it is by a translation, most of the time.
  const joined = /^(?:ko|ja|zh)/.test(speech.main), keys = keysOf(shown, carried).keys.filter((k) => needs(k, to, speech) && (!joined || JOINED.test(k)));
  if (!keys.length) return null;
  // The time a line that leaves the screen takes to be set smaller, as it is for a reader (play/tongue.client.js fit).
  // As the app gives a play the words that come after it has begun (web/src/tongue.ts): here the page is its own parent.
  const step = (words: Record<string, string>, then = '', first = '', says = 'true'): string => `(async function(){var e=document.documentElement,wait=function(ms){return new Promise(function(r){setTimeout(r,ms)})};${first}e.lang='';postMessage(${JSON.stringify({ tiffin: 'tongue', words })},'*');${then}await wait(900);${says === 'true' ? '' : SMALLER}return e.lang==='${to}'?${says}:null})()`;
  return {
    page: (html) => withTongue(html, { to, words: {}, wait: true }),
    set: step(standIn(keys), '', SIZES, 'out'), // Each word for itself first, so what is written back stays as it is written.
    back: step(Object.fromEntries(keys.map((k) => [k, k])), 'await wait(60);for(var w=document.createTreeWalker(e,4),n;n=w.nextNode();){var t=__tiffinWritten(n);if(t!==n.data)n.data=t}'),
  };
}
