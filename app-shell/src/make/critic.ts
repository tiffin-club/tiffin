import { ask, type Rails } from '../model/ask.js';
import type { CSideEnv } from './capture.js';
import { withKitInline } from '../play/microkit.js';

/*
 * Stage 3 of making a page the finger moves (owner 12-11): after it is built, tiffin's browser (C-Side) plays it on a
 * phone's screen and takes pictures of what a person would see; a critic that sees only those pictures, never the
 * code, names what is wrong; the builder fixes the major ones, and the page is kept once only minor ones are left.
 * Stages 1 and 2 (the scene in numbers, references not adjectives) are in the work order (src/page/make.ts SPEC).
 *
 * What a machine can say without a model is said by the machine: a script error, and the page's own work per frame
 * over its budget. That time is the page's script inside requestAnimationFrame, measured in C-Side's Chromium (software
 * WebGL, no phone GPU): it says when a frame's own work is too heavy, never that a phone holds 60 frames a second.
 * Where C-Side is not bound (anywhere but staging), or it does not answer, the page is kept as the machine check left it.
 */
export const CRITIC_ROUNDS = 2;
/** How long the browser and the critic each have for one look (owner 12-10): past it, the page is kept as it is. */
export const CSIDE_MS = 25_000;
/** How long the whole loop may run once the page is built: past it, the page it has is kept. */
export const LOOK_BUDGET_MS = 90_000;
/** What a fix may run past the budget it started inside. */
export const FIX_GRACE_MS = 15_000;
export const SHOT = { width: 390, height: 844 } as const;
/** The wide screen the front is also played on (owner 12-11: a phone column on a desktop left the rest of it dark). */
export const WIDE = { width: 1440, height: 900 } as const;
/** Under this share of the wide screen's width, the front keeps to one side. */
export const WIDE_SPAN_MIN = 0.5;

/** What the critic is told: it judges pictures of a phone screen. A constant of this repository. */
export const CRITIC = [
  'You are the critic of one page made for a phone. You see only pictures of its screen, 390 by 844, taken as a person would see it: each picture is named by when it was taken. You never see its code.',
  'The app lays its own header over the top 96 pixels, its rail over the right 72 and the page\'s name over the bottom 150: these zones are meant to hold only background.',
  // Owner 12-10: the bar is an editorial page in motion (as Le Monde d'Hermès is), never a widget or a still card; it is
  // written as what a picture shows, so the critic can see it.
  'Name what a person would see as wrong. Major: a face that reads as a still card or a widget (a box of labels and numbers, a form, a list of rows) rather than a composed page; a face crowded: more than three blocks of text, or less than a third of it left as open space; a side margin under 24 pixels; body text under 15 pixels or display type under 32; more than two typefaces; nothing moved between the front at 1.5 s and at 6 s; text or a control under those zones; text cut off, overlapping or unreadable on its background; a region left blank, black or white where something should show; a front face that is one flat colour plane, with no photograph, gradient, grain or second layer behind its type; the main object cut by the screen\'s edge, too small to touch, or out of frame; a drag that changed nothing on the screen; a broken or missing picture; a layout that runs off the screen. Minor: matters of taste, spacing a few pixels off, a color that could be better.',
  'Say each as what to change on the screen, in one sentence, naming where it is (which picture, which part). Do not praise. Do not guess at code.',
  'Answer with JSON only: {"major":["…"],"minor":["…"]}. Empty lists when there is nothing.',
].join('\n');

export interface Shot { at: string; b64: string }
/** still: the front was the same at 1.5 s and at 6 s; dead: a drag left the screen as it was; voids: where nothing shows that should (VOIDS); wide: the front's spread on a wide screen (SPREAD), null when not measured. */
export interface Floor { code: string; at: string }
export interface Look { shots: Shot[]; frameMs: number | null; errors: string[]; still?: boolean; dead?: boolean; voids?: string[]; floor?: Floor[]; wide?: Spread | null }
/** How much of the wide screen's width what the front shows spans, and from where to where (px). */
export interface Spread { span: number; from: number; to: number }
export interface Critique { major: string[]; minor: string[] }

/*
 * Put in the page for the look only. It times the page's own work in each frame, and lets a synthetic touch be
 * captured (a real browser refuses to capture a pointer it did not see pressed).
 */
const METER = `<script>(function(){var raf=window.requestAnimationFrame.bind(window),by={};window.__tiffinFrames=by;
window.requestAnimationFrame=function(f){return raf(function(ts){var a=performance.now();try{f(ts)}finally{by[ts]=(by[ts]||0)+performance.now()-a}})};
var cap=Element.prototype.setPointerCapture;Element.prototype.setPointerCapture=function(id){try{cap.call(this,id)}catch(e){}};})();</script>`;

const settle = 'new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,120)})})})';
const seek = (t: number): string => `(dispatchEvent(new CustomEvent('tiffinseek',{detail:{t:${t}}})), ${settle})`;
/** A finger drags across the largest thing on the screen that takes touch (a canvas, or what has touch-action none). */
const DRAG = `(async function(){
  var best=null,area=0;document.querySelectorAll('canvas,[style*="touch-action"],input[type=range],*').forEach(function(e){
    var s=getComputedStyle(e);if(!(e.tagName==='CANVAS'||s.touchAction==='none'||e.type==='range'))return;
    var b=e.getBoundingClientRect();if(s.visibility==='hidden'||+s.opacity===0||b.width<40||b.height<40)return;
    var a=Math.min(b.width,390)*Math.min(b.height,844);if(a>area){area=a;best=e}});
  if(!best)return false;var b=best.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
  function p(t,dx,dy){best.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x+dx,clientY:y+dy,buttons:t==='pointerup'?0:1}))}
  p('pointerdown',0,0);for(var i=1;i<=10;i++){await new Promise(function(r){requestAnimationFrame(r)});p('pointermove',i*14,i*4)}p('pointerup',140,40);
  await new Promise(function(r){setTimeout(r,450)});return true;})()`;
const FRAMES = `(function(){var v=Object.values(window.__tiffinFrames||{}).slice(10).sort(function(a,b){return a-b});return v.length?v[Math.floor(v.length*.95)]:null})()`;
/*
 * How far across a wide screen the front reaches (owner 12-11). What it shows is its words, by their own extent (a range
 * over each text node, not the block that holds it, which runs the full width), and its pictures, drawings and media.
 * Decor drawn by pseudo-elements and a face's own background are not content. Only what is in the screen counts.
 */
export const SPREAD = `(function(){var W=innerWidth,H=innerHeight,lo=W,hi=0;
  function seen(e){for(var x=e;x&&x!==document.documentElement;x=x.parentElement){var s=getComputedStyle(x);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false}return true}
  function take(b){if(b.width<2||b.height<2||b.right<=0||b.left>=W||b.bottom<=0||b.top>=H)return;lo=Math.min(lo,Math.max(0,b.left));hi=Math.max(hi,Math.min(W,b.right))}
  var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;while((n=w.nextNode())){if(!n.textContent.trim()||!n.parentElement||!seen(n.parentElement))continue;var r=document.createRange();r.selectNodeContents(n);take(r.getBoundingClientRect())}
  document.querySelectorAll('img,svg,canvas,video,picture,iframe').forEach(function(e){if(seen(e))take(e.getBoundingClientRect())});
  return hi>lo?{span:Math.round((hi-lo)/W*100)/100,from:Math.round(lo),to:Math.round(hi)}:null})()`;
/*
 * Where nothing shows that should (owner 12-11: never an empty canvas, a wireframe box in place of a picture or a widget,
 * a solid square or a broken picture). Both faces are measured by layout (offset sizes), so the face turned away counts:
 * - a picture that did not load (complete, no natural width);
 * - a 2D canvas, 120 by 120 or more, whose pixels are all one colour (never drawn). A WebGL canvas cannot be read back
 *   here, so it is left to its script errors and the critic's eye;
 * - a box, 120 by 80 or more and under nine tenths of the screen, painted in one flat fill or a border, holding no words,
 *   no picture, no drawing, and nothing painted inside it (a band drawn of painted parts is a drawing, not a void),
 *   and not see-through (a translucent slab is a shade laid over something, as a carousel dims its far cards).
 * Each is named as the builder can find it: tag, id or first class, size and place. At most six.
 */
export const VOIDS = `(function(){var out=[],W=innerWidth,H=innerHeight;
  function name(e){return e.tagName.toLowerCase()+(e.id?'#'+e.id:e.classList[0]?'.'+e.classList[0]:'')}
  function at(e){var b=e.getBoundingClientRect();return ' ('+name(e)+', '+e.offsetWidth+'\u00d7'+e.offsetHeight+' at '+Math.round(b.left)+','+Math.round(b.top)+')'}
  document.querySelectorAll('img').forEach(function(e){if(e.offsetWidth&&e.getAttribute('src')&&e.complete&&!e.naturalWidth)out.push('a picture that did not load'+at(e))});
  document.querySelectorAll('canvas').forEach(function(e){if(e.offsetWidth<120||e.offsetHeight<120||!e.width||!e.height)return;var c;try{c=e.getContext('2d')}catch(x){return}if(!c)return;
    var d;try{d=c.getImageData(0,0,e.width,e.height).data}catch(x){return}var step=Math.max(4,Math.floor(d.length/4/4096)*4);
    for(var i=step;i<d.length;i+=step){if(d[i]!==d[0]||d[i+1]!==d[1]||d[i+2]!==d[2]||d[i+3]!==d[3])return}out.push('a canvas that was never drawn'+at(e))});
  var FULL='img,svg,canvas,video,picture,iframe,object,embed',boxes=[];
  document.querySelectorAll('body *').forEach(function(e){if(out.length>5||!(e instanceof HTMLElement)||e.matches(FULL+',script,style,html,body'))return;
    var w=e.offsetWidth,h=e.offsetHeight;if(w<120||h<80||w*h>W*H*.9)return;
    var s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||parseFloat(s.opacity)<1)return;
    function painted(x){var t=getComputedStyle(x);return !/rgba\\(0, 0, 0, 0\\)|transparent/.test(t.backgroundColor)||parseFloat(t.borderTopWidth)>0||parseFloat(t.borderLeftWidth)>0||t.backgroundImage!=='none'}
    if(!painted(e)||s.backgroundImage!=='none'||(e.textContent||'').trim()||e.querySelector(FULL))return;
    var inner=e.querySelectorAll('*');for(var i=0;i<inner.length;i++){if(painted(inner[i]))return}
    if(boxes.some(function(b){return b.contains(e)||e.contains(b)}))return;boxes.push(e);out.push('an empty box'+at(e))});
  return out.slice(0,6)})()`;
/*
 * The floor of the look (QA of the staging make 2026-12-11): what a page's own layout says when it is played, with no
 * model. Run once with the page turned (side 'back') and once after it has been turned back to its start (side 'front'),
 * so both faces and the way between them are measured, by layout. Each answer is [code, where]:
 * - back-hidden / front-over-back (turned), front-hidden / back-over-front (turned back): the face that should show is
 *   not shown (display, visibility, opacity under a half, or turned away behind it), or the one that should not is;
 * - no-size: a canvas, video, iframe, picture or diagram drawn at no width or height (a canvas in a box of no height);
 * - cut (back only, where nothing plays): a line of text that is part on and part off the screen, and not clipped by a
 *   box of its own by design (a parked piece wholly off screen, or inside an overflow box, is left alone);
 * - font (back only): a typeface the page asked for that failed to load.
 */
export const MEASURE = (side: 'front' | 'back'): string => `(async function(side){var out=[],W=innerWidth,H=innerHeight;
  function name(e){return e.tagName.toLowerCase()+(e.id?'#'+e.id:e.classList[0]?'.'+e.classList[0]:'')}
  function at(e){var b=e.getBoundingClientRect();return name(e)+', '+Math.round(b.width)+'×'+Math.round(b.height)+' at '+Math.round(b.left)+','+Math.round(b.top)}
  function alpha(e){var a=1;for(;e&&e.nodeType===1;e=e.parentElement)a*=parseFloat(getComputedStyle(e).opacity);return a}
  function away(e){var m=new DOMMatrix();for(var x=e;x&&x.nodeType===1;x=x.parentElement){var t=getComputedStyle(x).transform;if(t&&t!=='none')m=new DOMMatrix(t).multiply(m)}return getComputedStyle(e).backfaceVisibility==='hidden'&&m.m33<0}
  function shows(e){if(!e)return false;var s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&alpha(e)>=.5&&e.getClientRects().length>0&&r.width>=8&&r.height>=8&&!away(e)}
  try{await Promise.race([Promise.all(document.getAnimations().filter(function(a){var t=a.effect&&a.effect.getComputedTiming();return t&&isFinite(t.endTime)&&t.endTime<3000}).map(function(a){return a.finished.catch(function(){})})),new Promise(function(r){setTimeout(r,1500)})])}catch(x){}
  var f=document.querySelector('.face.front'),b=document.querySelector('.face.back');
  if(f&&b){
    if(side==='back'){if(!shows(b))out.push(['back-hidden','.face.back']);if(shows(f))out.push(['front-over-back','.face.front'])}
    else{if(!shows(f))out.push(['front-hidden','.face.front']);if(shows(b))out.push(['back-over-front','.face.back'])}
  }
  document.querySelectorAll('canvas,video,iframe,img[src],svg.diagram').forEach(function(e){
    if(out.length>7||getComputedStyle(e).display==='none'||!e.getClientRects().length)return;
    var r=e.getBoundingClientRect();if(r.width<1||r.height<1)out.push(['no-size',at(e)])});
  if(side==='back'&&b){
    var seen=0;b.querySelectorAll('*').forEach(function(e){
      if(seen>2||!Array.prototype.some.call(e.childNodes,function(n){return n.nodeType===3&&n.nodeValue.trim()}))return;
      var s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||alpha(e)<.3)return;
      var r=e.getBoundingClientRect();if(r.width<4||r.height<4)return;
      var w=Math.max(0,Math.min(r.right,W)-Math.max(r.left,0)),h=Math.max(0,Math.min(r.bottom,H)-Math.max(r.top,0)),shown=w*h/(r.width*r.height);
      if(shown<=.02||shown>=.9)return;
      for(var p=e.parentElement;p&&p!==b;p=p.parentElement){var o=getComputedStyle(p);if(o.overflowX!=='visible'||o.overflowY!=='visible')return}
      seen++;out.push(['cut',name(e)+', '+Math.round(shown*100)+'% shown'])});
    try{await document.fonts.ready;document.fonts.forEach(function(x){if(x.status==='error'&&out.length<8)out.push(['font',String(x.family).replace(/["']/g,'')])})}catch(x){}
  }
  return out.slice(0,8)})(${JSON.stringify(side)})`;
/*
 * Whether the back can be used (spec 12-11: the back is where a person decides, never a text summary under the same
 * buttons). With the back showing, each control on it (buttons, tabs, switches, fields, summaries; up to four, links
 * aside, as they leave the page) is tapped, and the back is read before and after: its words and the state its
 * elements carry. A tap counts only if the back still shows after it (a replay that turns to the front does not use the
 * back). None that changes it: back-inert. Three or more controls with the same words: back-same.
 */
export const BACK_USE = `(async function(){var b=document.querySelector('.face.back');if(!b)return [];var out=[];
  function up(){for(var x=b;x&&x.nodeType===1;x=x.parentElement){var c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<.5)return false}return true}
  function state(){var s=b.textContent;b.querySelectorAll('*').forEach(function(e){s+='|'+e.className+(e.getAttribute('aria-pressed')||'')+(e.getAttribute('aria-selected')||'')+(e.getAttribute('aria-expanded')||'')+(e.checked?'c':'')+(e.open?'o':'')+(e.getAttribute('style')||'')});return s}
  function wait(){return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,250)})})})}
  var cs=Array.prototype.filter.call(b.querySelectorAll('button,[role="button"],[role="tab"],[role="switch"],input,select,summary'),function(e){var r=e.getBoundingClientRect();return r.width>=8&&r.height>=8&&getComputedStyle(e).visibility!=='hidden'});
  var words={};cs.forEach(function(e){var w=(e.innerText||e.value||e.getAttribute('aria-label')||'').trim().toLowerCase();if(w)words[w]=(words[w]||0)+1});
  Object.keys(words).forEach(function(w){if(words[w]>=3)out.push(['back-same','"'+w.slice(0,30)+'" \u00d7'+words[w]])});
  var moved=false;for(var i=0;i<cs.length&&i<4&&!moved;i++){var before=state();try{var e=cs[i];if(e.tagName==='INPUT'&&/^(range|number)$/.test(e.type)){e.value=String(+e.value+1||1);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}else if(e.tagName==='SELECT'&&e.options.length>1){e.selectedIndex=(e.selectedIndex+1)%e.options.length;e.dispatchEvent(new Event('change',{bubbles:true}))}else e.click()}catch(x){}
    await wait();if(up()&&state()!==before)moved=true}
  if(!moved)out.push(['back-inert',cs.length?cs.length+' control'+(cs.length>1?'s':'')+', none changes the back':'no control']);
  return out.slice(0,4)})()`;
const SHOOT = { shot: { qualities: [70, 50], maxChars: 500_000 } };

/** The page as the look plays it: its own files inline (it has no address of its own there), and the meter first. */
export function forLook(html: string, files: readonly { name: string; base64: string; type?: string }[] = []): string {
  let h = withKitInline(html);
  for (const f of files) {
    const type = f.type ?? (/\.png$/i.test(f.name) ? 'image/png' : /\.webp$/i.test(f.name) ? 'image/webp' : 'image/jpeg');
    h = h.split('assets/' + f.name).join(`data:${type};base64,${f.base64}`);
  }
  const head = h.match(/<head[^>]*>/i);
  return head?.index !== undefined ? h.slice(0, head.index + head[0].length) + METER + h.slice(head.index + head[0].length) : METER + h;
}

/** Plays the page in C-Side and takes its pictures: the front early and late, after a drag, and the back. */
export async function lookAt(env: CSideEnv, box: string, html: string, files: readonly { name: string; base64: string; type?: string }[] = []): Promise<Look | null> {
  if (!env.CSIDE) return null;
  const steps = [{ eval: seek(1.5) }, SHOOT, { eval: seek(6) }, SHOOT, { eval: DRAG }, SHOOT, { eval: `(${seek(999)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})` }, SHOOT, { eval: FRAMES }, { eval: VOIDS }, { eval: MEASURE('back') }, { eval: `(${seek(0)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})` }, { eval: MEASURE('front') }, { eval: `(${seek(999)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})` }, { eval: BACK_USE }];
  try {
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: [
        { html: forLook(html, files), net: 'work', settleMs: 4000, viewport: { ...SHOT, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps },
        // The same front on a wide screen, beside the phone's look (C-Side plays the loads at once).
        { html: forLook(html, files), net: 'work', settleMs: 4000, viewport: { ...WIDE, deviceScaleFactor: 1 }, steps: [{ eval: seek(6) }, { eval: SPREAD }] },
      ] }),
      signal: AbortSignal.timeout(CSIDE_MS),
    });
    if (!r.ok) return null;
    const outs = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[]; errors?: unknown[] }[] }).outs, o = outs?.[0], wo = outs?.[1];
    if (!o?.ok || !Array.isArray(o.outputs)) return null;
    const out = o.outputs, dragged = out[4] === true;
    const at = ['the front at 1.5 s', 'the front at 6 s', dragged ? 'the same screen after a finger dragged across its largest touchable part' : 'the front later (nothing on it takes a drag)', 'the back, once the front has played'];
    const shots = [out[1], out[3], out[5], out[7]].flatMap((b, i) => (typeof b === 'string' && b ? [{ at: at[i]!, b64: b }] : []));
    if (!shots.length) return null;
    const ms = out[8];
    const same = (a: unknown, b: unknown): boolean => typeof a === 'string' && a !== '' && a === b;
    return { shots, frameMs: typeof ms === 'number' && Number.isFinite(ms) ? Math.round(ms * 10) / 10 : null, errors: (o.errors ?? []).map(String).slice(0, 5), still: same(out[1], out[3]), dead: dragged && same(out[3], out[5]), voids: Array.isArray(out[9]) ? out[9].filter((v): v is string => typeof v === 'string').slice(0, 6) : [], floor: floorOf(out[10], out[12], out[14]), wide: spreadOf(wo?.ok ? wo.outputs?.[1] : null) };
  } catch { return null; }
}

/** What the two measures of the floor said: pairs of a code and a place; anything else is no fault. */
export function floorOf(...answers: unknown[]): Floor[] {
  return answers.flatMap((a) => (Array.isArray(a) ? a : [])).flatMap((p): Floor[] => (Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string' ? [{ code: p[0], at: p[1].slice(0, 120) }] : [])).slice(0, 8);
}

/** The wide look's measure, read strictly, or null. */
function spreadOf(v: unknown): Spread | null {
  const o = v as Partial<Spread> | null;
  return o && [o.span, o.from, o.to].every((x) => typeof x === 'number' && Number.isFinite(x)) ? { span: o.span!, from: o.from!, to: o.to! } : null;
}

/** What the critic said, read strictly, or null. */
export function critiqueOf(answer: string): Critique | null {
  try {
    const o = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as { major?: unknown; minor?: unknown };
    const strs = (v: unknown): string[] | null => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 300)) : null);
    const major = strs(o.major), minor = strs(o.minor);
    return major && minor ? { major: major.slice(0, 8), minor: minor.slice(0, 8) } : null;
  } catch { return null; }
}

/** The critic's call: the pictures, named by when they were taken. It sees nothing else of the page. */
export async function critique(rails: Rails, look: Look, ms = CSIDE_MS): Promise<Critique | null> {
  // A critic that does not answer in time is stopped, and is no critique; the person's own stop still ends the run.
  const late = AbortSignal.timeout(ms);
  try {
    const a = await ask(rails, {
      tier: 'write', system: CRITIC, maxTokens: 1500, json: true,
      user: [{ name: 'pictures', text: look.shots.map((s, i) => `${i + 1}. ${s.at}`).join('\n') }],
      files: look.shots.map((s, i) => ({ type: 'image/jpeg', data: s.b64, name: `screen-${i + 1}.jpg` })),
    }, undefined, late);
    return critiqueOf(a.text);
  } catch (e) {
    if (late.aborted) return null;
    throw e;
  }
}

const FLOOR_SAYS: Record<string, (at: string) => string> = {
  'back-hidden': () => 'the turn does not show the back: once the front has ended (t at d, or tiffinseek past d) .face.back is still hidden ; it shows in full, opacity 1, and the front goes',
  'front-over-back': () => 'the front still shows after the turn: .face.front fades out (opacity 0, visibility hidden) when the back shows',
  'front-hidden': () => 'the front does not come back: after tiffinseek to t = 0 .face.front is still hidden; the front shows again from its first frame',
  'back-over-front': () => 'the back still shows after the way back to the start: .face.back is hidden again when the front plays',
  'no-size': (at) => `an element with no size: ${at}; give it the width and height of the space it fills (set in CSS, a canvas takes its container's size) or take it out`,
  cut: (at) => `text cut off by the screen's edge: ${at}; keep every line of text whole inside the screen, with its side margins`,
  'back-inert': (at) => `the back cannot be used: ${at}; make the back where a person decides: controls that change it in place (sort or filter chips, tabs, a switch, a slider, a checklist), a comparison they work, and the next action`,
  'back-same': (at) => `the back repeats one button: ${at}; give each row its own action, or one action for the whole back`,
  font: (at) => `a typeface did not load: ${at}; use a Google Fonts family named exactly, or a system font`,
};

/** What a machine saw in the look, as faults the builder can fix. */
export function machineFaults(look: Look, frameMs = 11): string[] {
  return [
    ...look.errors.map((e) => `the page throws: ${e}`),
    ...(look.still ? ['the front does not move: its screen at 6 s is the same as at 1.5 s; make it a motion piece where something moves in every second'] : []),
    ...(look.dead ? ['a drag across the largest touchable part changed nothing on the screen: make it follow the finger at once and settle with inertia or a spring'] : []),
    ...(look.voids ?? []).map((v) => `nothing shows where something should: ${v}; fill it with what it was meant to hold (a photograph from "pictures", a drawn chart or scene, real words) or take the box out`),
    ...(look.wide && look.wide.span < WIDE_SPAN_MIN ? [`on a wide screen (${WIDE.width} by ${WIDE.height}) the front shows something only from x ${look.wide.from} to x ${look.wide.to}, ${Math.round(look.wide.span * 100)}% of the width, and leaves the rest as bare background: compose the front for the width too (with a media query), setting its pictures, type and moving parts across the screen, not a phone column on one side`] : []),
    ...(look.floor ?? []).flatMap((f) => (FLOOR_SAYS[f.code] ? [FLOOR_SAYS[f.code]!(f.at)] : [])),
    ...(look.frameMs !== null && look.frameMs > frameMs ? [`the page's own work in a frame is ${look.frameMs} ms at the 95th percentile, over the ${frameMs} ms budget: build geometry, materials and gradients once, never inside a frame`] : []),
  ];
}

/** `left`: the major faults a page was kept with, once its fixes were used up. */
export type Refined = { html: string; rounds: number; minor: string[]; looked: boolean; left?: string[] } | { failed: string[]; rounds: number };

/** What the machine measured that is never kept (owner 12-11): a page that throws, an empty canvas or box, a broken picture. */
const unkeepable = (look: Look): boolean => look.errors.length > 0 || (look.voids?.length ?? 0) > 0;

const fixTime = (d: { until?: number; grace?: number; now?: () => number }): AbortSignal | undefined => {
  const ms = d.until === undefined ? NaN : Math.max(1000, d.until - (d.now ?? Date.now)() + (d.grace ?? FIX_GRACE_MS));
  return Number.isFinite(ms) ? AbortSignal.timeout(Math.min(ms, 600_000)) : undefined;
};

/**
 * The loop: look, criticise, fix the major faults, look again, at most `rounds` fixes. The page is kept once only minor
 * faults are left. A page that still has major ones after the last fix is kept too, left as it is (staging 2026-12-11: two
 * pages built to their order were failed whole after 3 to 4 minutes on the critic's eye), unless the machine found it
 * throwing or holding an empty box, canvas or broken picture: that is never kept. No eyes (no C-Side, or it did
 * not answer, or the critic's answer could not be read: `critique` answers null) keep the page as it is, and so does
 * a loop past `until` (owner 12-10: the person sees the page built to its order, not minutes of waiting or a failure).
 * Each look and fix is given its round, from 1, so the run can tell it.
 */
export async function refine(first: string, d: { look(html: string, round: number): Promise<Look | null>; critique(look: Look): Promise<Critique | null>; build(faults: string[], round: number, html: string, stop?: AbortSignal): Promise<string | null>; show?(html: string): Promise<void>; frameMs?: number; until?: number; grace?: number; now?: () => number }, rounds = CRITIC_ROUNDS): Promise<Refined> {
  let html = first;
  const late = (): boolean => d.until !== undefined && (d.now ?? Date.now)() >= d.until;
  for (let i = 0; ; i++) {
    if (late()) return { html, rounds: i, minor: [], looked: false };
    const look = await d.look(html, i + 1);
    // The first page the machine finds keepable is shown at once; the critic and the fixes go on behind it (owner 12-11).
    if (look && !unkeepable(look)) await d.show?.(html);
    const said = look ? await d.critique(look) : null;
    if (!look || !said) return { html, rounds: i, minor: [], looked: false };
    const major = [...machineFaults(look, d.frameMs), ...said.major];
    if (!major.length) return { html, rounds: i, minor: said.minor, looked: true };
    if (i === rounds) return unkeepable(look) ? { failed: major, rounds: i } : { html, rounds: i, minor: said.minor, looked: false, left: major };
    if (late()) return { html, rounds: i, minor: [], looked: false };
    // A fix in flight is given what is left of the budget and a short grace for a patch that is nearly done, never more:
    // a page rebuilt whole took a minute, and the person waited minutes for a page they already had (QA of the staging make).
    const next = await d.build(major, i + 1, html, fixTime(d));
    // A fix that could not be made keeps the page it had: it met its order (owner 12-10).
    if (!next) return late() ? { html, rounds: i + 1, minor: [], looked: false } : unkeepable(look) ? { failed: major, rounds: i + 1 } : { html, rounds: i + 1, minor: said.minor, looked: false, left: major };
    html = next;
  }
}
