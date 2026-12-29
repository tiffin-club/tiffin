import type { CSideEnv } from './capture.js';
import { boxBody, type LookFile } from './box.js';
import { GEOMETRY, type Defect } from './geometry.js';
import { withKitInline } from '../play/microkit.js';
import { located, namedScripts } from './scripts.js';
import { LOOKED, pinnedThree } from '../play/three.js';
import { withFloor } from './safe.js';
import { withStore } from '../play/bridge.js';
import { withWorkers } from '../play/workers.js';
import { withCanvas } from '../play/canvas.js';
import { GOOGLE_DIR } from '../play/googlefonts.js';

/*
 * Stage 3 of making a page the finger moves: after it is built, tiffin's browser (C-Side) plays it on
 * four phone screens and measures what a person would see, by layout, with no model (the zero-token
 * floor: it was a vision critic reading screenshots); the builder fixes what is wrong, and the page is kept once
 * nothing is. Stages 1 and 2 (the scene in numbers, references not adjectives) are in the work order (src/page/make.ts SPEC).
 *
 * What a machine can say without a model is said by the machine: a script error, and the page's own work per frame
 * over its budget. That time is the page's script inside requestAnimationFrame, measured in C-Side's Chromium (software
 * WebGL, no phone GPU): it says when a frame's own work is too heavy, never that a phone holds 60 frames a second.
 * Where C-Side is not bound (anywhere but staging), or it does not answer, the page is kept as the machine check left it.
 */
export const CRITIC_ROUNDS = 2;
/** How long the browser has for one look, a box that starts cold included: past it, the page is kept as it is. The
 * heaviest 3D look took 65 s on the box's size (2 vCPU), and a box may wait 30 s to start (2026-12-19: at 75 s the
 * look of a 3D page still ran over on staging). */
export const CSIDE_MS = 120_000;
/** What a box asleep may take to wake and to be sent the page (cside/src/index.ts: 30 s for the box, 30 for its port), left out of the time a page is given. */
export const WAKES_MS = 60_000;
/** How long a page still one colour is left to draw before its last shot (frontOf). */
export const LATE_MS = 30_000;
/** How long the whole loop may run once the page is built: past it, the page it has is kept. Two looks and a fix. */
export const LOOK_BUDGET_MS = 300_000;
/** What a fix may run past the budget it started inside. */
export const FIX_GRACE_MS = 15_000;
export const SHOT = { width: 390, height: 844 } as const;
/**
 * The pixel ratio the phone's look and the smoke play at: a phone draws at 3, and a page is told min(dpr, 2). At 1 a
 * 300 by 150 canvas stretched over the screen looked whole (staging 2026-12-16, a 3D page kept blurred); the Duo, the
 * wide screen and the cover's shot stay at 1.
 */
export const PHONE_DPR = 2;
/**
 * Who the look says it is on a phone-size screen: an iPhone, in Safari, as most people who open tiffin are (owner 12-21).
 * A page that chooses what to show by the user agent shows the look what it shows them: Exploded View read C-Side's
 * desktop Chromium, showed tiffin the work and was kept, and showed every iPhone "Open this on a computer". Plain, with no
 * word of tiffin in it, so a page cannot tell the look from a phone. The wide screen stays the desktop it is.
 */
export const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
/**
 * Where a page plays, said once to every agent (publish_page) and again when the phone measured a page sending the person
 * elsewhere (FIX_SAYS ELSEWHERE): it holds whether or not a missing feature has been filled in where pages play.
 */
export const ON_IPHONE = 'It plays where most people open tiffin: on an iPhone, in Safari\'s engine (every iPhone browser is), at a phone\'s size and by touch. A work made for a desktop browser (a feature only Chrome or Edge has, hover, a keyboard, a wide window) is made to play there before it goes up; a screen that asks the person to open it on a computer, or plays a recording instead, is not the work. Never choose what to show by device, browser name or user agent: detect each feature the work uses, and where one is missing keep a path that plays the work at 390 by 844 by touch.';
/** The wide screen the front is also played on (a phone column on a desktop left the rest of it dark). */
export const WIDE = { width: 1440, height: 900 } as const;
/** The wide screen as a defect names where it was seen. */
export const WIDE_NAME = 'Wide 1440';
/** Under this share of the wide screen's width, the front keeps to one side. */
export const WIDE_SPAN_MIN = 0.5;
/**
 * The screens the page is played on: iPhone 16, the iPhone Duo folded, unfolded and turned on its side (90°), and an iPad
 * held upright (iPad Air, 820 by 1180), where the app gives the page the whole width under its header. Each but the first
 * is measured for its geometry, front and back; the wide screen (WIDE) for the front's spread.
 */
export const VIEWPORTS = [
  { name: 'iPhone 16', width: 390, height: 844 },
  { name: 'Duo folded', width: 466, height: 678 },
  { name: 'Duo unfolded', width: 626, height: 890 },
  { name: 'Duo 90°', width: 890, height: 626 },
  { name: 'iPad upright', width: 820, height: 1180 },
] as const;
export interface Floor { code: string; at: string }
/** still: the front was the same at 1.5 s and at 6 s; dead: a drag left the screen as it was; voids: where nothing shows that should (VOIDS); wide: the front's spread on a wide screen (SPREAD), null when not measured; defects: GEOMETRY on every screen; ms: how long the browser took. */
export interface Look { /** Every address the page reached for as it played, let through or not (C-Side's log): G1. Absent where the box keeps no log. */ asked?: string[]; /** Only the smoke played it (smokeAt): what it says is what is never kept, nothing else was measured. */ smoke?: boolean; /** The front at 6 s as the phone shot it (JPEG, base64): the page's picture where it has none. */ front?: string; /** The back as the phone shot it once turned (p4): the other half of the before and after. */ back?: string; /** The card's picture this look shot (coverOf): the page's cover where it has none, so no box is woken again for it. */ card?: string; frameMs: number | null; errors: string[]; still?: boolean; dead?: boolean; /** What the phone did compare, for the quality read (reads.ts): null where it could not, so it is never counted as passed. */ compared?: Compared; voids?: string[]; floor?: Floor[]; wide?: Spread | null; defects?: Defect[]; /** The wide screen's own layout (GEOMETRY on WIDE): advice for the web, never what decides keeping. */ web?: Defect[]; ms?: number; /** 1 when only the phone was played (an upload whose phone failed, LookAsk.rest); absent when every screen was. */ screens?: 1 }
/** The phone's layout was read; the screens at 1.5 s and 6 s were the same; a finger's drag changed the screen. */
export interface Compared { layout: boolean; still: boolean | null; answers: boolean | null }
/** How much of the wide screen's width what the front shows spans, and from where to where (px). */
export interface Spread { span: number; from: number; to: number }

/*
 * Put in the page for the look only. It times the page's own work in each frame, lets a synthetic touch be captured
 * and let go (a real browser refuses either for a pointer it did not see pressed), and makes a WebGL canvas keep what it drew so
 * the geometry can read it back (GEOMETRY CANVAS_BLANK).
 */
const METER = `<script>(function(){var raf=window.requestAnimationFrame.bind(window),by={};window.__tiffinFrames=by;
window.requestAnimationFrame=function(f){return raf(function(ts){var a=performance.now();try{f(ts)}finally{by[ts]=(by[ts]||0)+performance.now()-a}})};
['setPointerCapture','releasePointerCapture'].forEach(function(k){var f=Element.prototype[k];Element.prototype[k]=function(id){try{f.call(this,id)}catch(e){}}});
var gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){if(/^(experimental-)?webgl2?$/.test(t))o=Object.assign({},o,{preserveDrawingBuffer:true});var c=gc.call(this,t,o),el=this;if(c&&/webgl/.test(t))el.__tiffinGL=1;
if(c&&!c.__tiffinCounted){c.__tiffinCounted=1;el.__tiffinDraws=el.__tiffinDraws||0;['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','clearRect','fillRect','drawImage','fill','stroke','putImageData'].forEach(function(k){var f=c[k];if(typeof f==='function')c[k]=function(){el.__tiffinDraws++;return f.apply(this,arguments)}})}return c};
var es=window.__tiffinErrs=[];function err(m,s){if(es.length<8)es.push([String(m).slice(0,240),String(s||'').slice(0,800)])}
addEventListener('error',function(e){if(e.target&&e.target!==window)return;err(e.message,(e.error&&e.error.stack)||(e.filename+':'+e.lineno+':'+e.colno))},true);
addEventListener('unhandledrejection',function(e){var r=e.reason;err('Unhandled rejection: '+((r&&r.message)||r),r&&r.stack)});})();</script>`;
/** What the page threw as it played, each with its stack (read after the meter's collector above). */
export const ERRS = '(window.__tiffinErrs||[])';

const settle = 'new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,120)})})})';
const seek = (t: number): string => `(dispatchEvent(new CustomEvent('tiffinseek',{detail:{t:${t}}})), ${settle})`;
/** The largest thing on the screen that takes touch (a canvas, a range, or what has touch-action none), or null. */
export const TOUCHABLE = `(function(){
  var best=null,area=0;document.querySelectorAll('canvas,[style*="touch-action"],input[type=range],*').forEach(function(e){
    var s=getComputedStyle(e);if(!(e.tagName==='CANVAS'||s.touchAction==='none'||e.type==='range'))return;
    var b=e.getBoundingClientRect();if(s.visibility==='hidden'||+s.opacity===0||b.width<40||b.height<40)return;
    var a=Math.min(b.width,390)*Math.min(b.height,844);if(a>area){area=a;best=e}});
  return best})()`;
/** A finger drags across the largest thing on the screen that takes touch (a canvas, or what has touch-action none). */
const DRAG = `(async function(){
  var best=${TOUCHABLE};
  if(!best)return false;var b=best.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
  function p(t,dx,dy){best.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x+dx,clientY:y+dy,buttons:t==='pointerup'?0:1}))}
  p('pointerdown',0,0);for(var i=1;i<=10;i++){await new Promise(function(r){requestAnimationFrame(r)});p('pointermove',i*14,i*4)}p('pointerup',140,40);
  await new Promise(function(r){setTimeout(r,450)});return true;})()`;
export const FRAMES = `(function(){var v=Object.values(window.__tiffinFrames||{}).slice(10).sort(function(a,b){return a-b});return v.length?v[Math.floor(v.length*.95)]:null})()`;
/*
 * How far across a wide screen the front reaches. What it shows is its words, by their own extent (a range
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
 * Where nothing shows that should (never a wireframe box in place of a picture or a widget, or a solid
 * square). Both faces are measured by layout (offset sizes), so the face turned away counts: a box, 120 by 80 or more
 * and under nine tenths of the screen, painted in one flat fill or a border, holding no words, no picture, no drawing,
 * and nothing painted inside it (a band drawn of painted parts is a drawing, not a void), and not see-through (a
 * translucent slab is a shade laid over something, as a carousel dims its far cards; so is a fill seen through by its own
 * alpha or its blend mode, as the colour grade the stage's rules lay over every front, staging 12-17), and not inside a box
 * no one sees (opacity 0: the HTML-in-Canvas polyfill lays a canvas's children there, unseen, to be hit, 12-21). Nor is a
 * round shape in what the page marks as decoration (aria-hidden, its corners taking nine tenths of each side: Sticker
 * Pack's soft shapes behind the work, 12-23). A picture that did not load and a
 * canvas that never drew are GEOMETRY's (src/make/geometry.ts).
 * Each is named as the builder can find it: tag, id or first class, size and place. At most six.
 */
export const VOIDS = `(function(){var out=[],W=innerWidth,H=innerHeight;
  function name(e){return e.tagName.toLowerCase()+(e.id?'#'+e.id:e.classList[0]?'.'+e.classList[0]:'')}
  function at(e){var b=e.getBoundingClientRect();return ' ('+name(e)+', '+e.offsetWidth+'\u00d7'+e.offsetHeight+' at '+Math.round(b.left)+','+Math.round(b.top)+')'}
  function round(s,w,h){var c=['TopLeft','TopRight','BottomRight','BottomLeft'].map(function(k){var v=s['border'+k+'Radius'].split(' ');return [w,h].map(function(z,i){var x=v[i]||v[0];return /%/.test(x)?parseFloat(x)/100:parseFloat(x)/z})});
    return [c[0][0]+c[1][0],c[3][0]+c[2][0],c[0][1]+c[3][1],c[1][1]+c[2][1]].every(function(x){return x>=.9})}
  var FULL='img,svg,canvas,video,picture,iframe,object,embed',boxes=[];
  document.querySelectorAll('body *').forEach(function(e){if(out.length>5||!(e instanceof HTMLElement)||e.matches(FULL+',script,style,html,body'))return;
    var w=e.offsetWidth,h=e.offsetHeight;if(w<120||h<80||w*h>W*H*.9)return;
    var s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||parseFloat(s.opacity)<1||s.mixBlendMode!=='normal'||/rgba\\([^)]*,\\s*0?\\.\\d+\\)/.test(s.backgroundColor))return;
    function painted(x){var t=getComputedStyle(x);return !/rgba\\(0, 0, 0, 0\\)|transparent/.test(t.backgroundColor)||parseFloat(t.borderTopWidth)>0||parseFloat(t.borderLeftWidth)>0||t.backgroundImage!=='none'}
    if(!painted(e)||s.backgroundImage!=='none'||(e.textContent||'').trim()||e.querySelector(FULL))return;
    for(var up=e.parentElement;up;up=up.parentElement){if(parseFloat(getComputedStyle(up).opacity)===0)return}
    if(e.closest('[aria-hidden="true"]')&&round(s,w,h))return;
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
/*
 * The front's loop while the back shows (the scene contract, src/make/scene.ts): with the back up, the draws on each
 * front canvas of a scene (a WebGL canvas, or any canvas of a page in play mode) are counted for 600 ms. A canvas
 * drawn again behind the back is a loop left running ('front-loop').
 */
export const FRONT_IDLE = `(async function(){var f=document.querySelector('.face.front');if(!f)return [];
  var play=!!document.querySelector('meta[name="tiffin-mode"][content="play"]');
  var cs=Array.prototype.filter.call(f.querySelectorAll('canvas'),function(c){var b=c.getBoundingClientRect();return b.width>=40&&b.height>=40&&(play||c.__tiffinGL)});if(!cs.length)return [];
  var n=cs.map(function(c){return c.__tiffinDraws||0});await new Promise(function(r){setTimeout(r,600)});
  var out=[];cs.forEach(function(c,i){var d=(c.__tiffinDraws||0)-n[i];if(d>0&&out.length<2)out.push(['front-loop','canvas'+(c.id?'#'+c.id:'')+', '+d+' draws in 600 ms'])});return out})()`;
// The phone plays at PHONE_DPR, so its picture has four times the pixels: a lower last quality keeps it under the cap.
const SHOOT = { shot: { qualities: [70, 50, 35], maxChars: 500_000 } };

/**
 * Where the look's page finds its own files: C-Side answers every request under it from the files sent beside the page
 * (cside/box/page.mjs OWN), at every path the page plays them at when served (/play/<id>/<path>, src/page/paths.ts), so a
 * folder path, a bare name, a script's fetch or import, a worker and a style's url() all find them, as on tiffin. Its
 * host never resolves: nothing under it leaves the box.
 */
export const LOOK_BASE = 'https://look.tiffin.invalid/play/look/';

/** The page as the look plays it: under LOOK_BASE, where its own files are (sent beside it), and the meter first. */
/**
 * The page without the Google Fonts stylesheets tiffin keeps for it (src/play/googlefonts.ts withGoogleHome): they sit at
 * /assets/fonts/g/, which under the look's base resolves outside it, where the box answers 404 and the look would hear the
 * page throw (Kudos Garden, staging 2026-12-21). The look plays it in its fallback typeface, as it does a preset family.
 */
const DIR = GOOGLE_DIR.replace(/[/.]/g, '\\$&');
const KEPT_LINK = new RegExp(`<link\\b[^>]*\\bhref\\s*=\\s*["']?${DIR}[^>]*>`, 'gi');
const KEPT_IMPORT = new RegExp(`@import\\s+url\\(\\s*["']?${DIR}[^)]*\\)\\s*;?`, 'gi');
export const withoutKeptFonts = (html: string): string => html.replace(KEPT_LINK, '').replace(KEPT_IMPORT, '');

/**
 * window.tiffin as the look has it (the bridge gives it to a played page, src/play/bridge.client.js): every name of it, on a
 * phone with nothing to give and an app that has not answered yet. So a page that asks from its first line is not heard
 * throwing here alone, and what is seen is the way it plays without.
 */
export const ALONE = `<script>window.tiffin=(function(){var no=function(){},wait=function(){return new Promise(no)};
return{live:no,sound:no,ambience:no,listen:no,supports:function(){return false},hear:function(f){if(typeof f==='function')setTimeout(function(){f(null)});return no},load:wait,action:wait,feedback:wait,ask:wait,command:wait}})()</script>`;

export function forLook(html: string): string {
  // Each script named for its page line first, so what the look hears thrown says where (src/make/scripts.ts), the
  // same three.js the page is served with, from jsdelivr (it has no address of its own), and the floor it is served with.
  // And the store and the workers it is played with (src/play/bridge.ts withStore, src/play/workers.ts): a page that
  // keeps things or starts a worker on its own file is not heard throwing here alone.
  // And the HTML-in-Canvas polyfill where the page names the API, where /play puts it (src/play/canvas.ts withCanvas): the
  // look plays as an iPhone in a box with none of it, so without it a page an iPhone plays was refused for a blank canvas.
  const h = withWorkers(withStore(withCanvas(withFloor(pinnedThree(withKitInline(namedScripts(withoutKeptFonts(html))), LOOKED)))));
  const first = `<base href="${LOOK_BASE}">` + METER + ALONE, head = h.match(/<head[^>]*>/i);
  return head?.index !== undefined ? h.slice(0, head.index + head[0].length) + first + h.slice(head.index + head[0].length) : first + h;
}

/** The first screen's whole look, in order, each step by its name (so an answer is found by name, not by place). */
export const PHONE = (() => {
  const names: string[] = [], steps: Record<string, unknown>[] = [];
  const add = (name: string, step: Record<string, unknown>): void => { names.push(name); steps.push(step); };
  const back = `(${seek(999)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})`;
  add('s1', { eval: seek(1.5) }); add('p1', SHOOT); add('s2', { eval: seek(6) }); add('p2', SHOOT); add('front', { eval: GEOMETRY('front') });
  add('drag', { eval: DRAG }); add('p3', SHOOT); add('turn', { eval: back }); add('p4', SHOOT); add('geoback', { eval: GEOMETRY('back') }); add('idle', { eval: FRONT_IDLE });
  add('frames', { eval: FRAMES }); add('voids', { eval: VOIDS }); add('mback', { eval: MEASURE('back') }); add('reset', { eval: `(${seek(0)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})` });
  add('mfront', { eval: MEASURE('front') }); add('errs', { eval: ERRS }); add('end', { eval: back }); add('use', { eval: BACK_USE });
  return { names, steps };
})();
/** What each Duo screen gets: the front at 6 s and the back at the end, measured by layout (src/make/geometry.ts). */
const DUO = [{ eval: seek(6) }, { eval: GEOMETRY('front') }, { eval: `(${seek(999)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})` }, { eval: GEOMETRY('back') }];

/** The phone's load: the first screen's whole look, at the phone's pixels. */
const phoneLoad = (): Record<string, unknown> => ({ net: 'work', ua: PHONE_UA, settleMs: 4000, viewport: { ...SHOT, deviceScaleFactor: PHONE_DPR, isMobile: true, hasTouch: true }, steps: PHONE.steps });
/** The other screens' loads, in order: the Duo's three and the upright iPad, then the front on a wide screen. */
const otherLoads = (): Record<string, unknown>[] => [
  ...VIEWPORTS.slice(1).map((v) => ({ net: 'work', ua: PHONE_UA, settleMs: 4000, viewport: { width: v.width, height: v.height, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: DUO })),
  // The same front on a wide screen, beside the phones' look (C-Side plays the loads at once).
  // Its layout too, said to the agent as the web's advice (src/make/devices.ts); it never decides keeping.
  { net: 'work', settleMs: 4000, viewport: { ...WIDE, deviceScaleFactor: 1 }, steps: [{ eval: seek(6) }, { eval: SPREAD }, { eval: GEOMETRY('front') }] },
];
type Out = { ok?: boolean; outputs?: unknown[]; errors?: unknown[]; asked?: unknown };

/** How a look is asked for. `rest`: the phone is played first, alone, and the other screens only when it says yes. */
export interface LookAsk { rest?: (phone: Look) => boolean; /** Told what the phone saw as soon as `rest` passes it, while the other screens are played. */ phone?: (phone: Look) => void }

/**
 * Plays the page in C-Side on the screens of VIEWPORTS and measures it, with no model: the first screen gets the whole look
 * (the front early and late, a drag, the back, the void finder, the floor, the back's use, each face's geometry), the Duo's
 * screens and the upright iPad the geometry of each face, and a wide screen the spread of the front. The pictures C-Side takes are only
 * compared with each other (the front moving, a drag changing anything); nothing reads them.
 *
 * With `ask.rest` (an upload, src/make/inspect.ts played): the phone is played first, alone, in the same box, and the other
 * screens only when `rest` passes what the phone saw, so a page that never plays costs one screen (docs/UPLOAD_CHECK.md,
 * least cost). Such a look says `screens: 1` when the others were not played.
 */
export async function lookAt(env: CSideEnv, box: string, html: string, files: readonly LookFile[] = [], ask: LookAsk = {}): Promise<Look | null> {
  if (!env.CSIDE) return null;
  const t0 = Date.now(), page = forLook(html);
  const call = async (loads: Record<string, unknown>[]): Promise<Out[] | null | 'down'> => {
    const sent = boxBody({ page, loads }, files);
    const r = await env.CSIDE!.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': sent.type, 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      // The page and its files go once and the box plays it on every screen: five copies of a page with a few
      // photos passed the box's body limit, and the look was refused unseen (C-Side 413, 2026-12-17).
      body: sent.body,
      signal: AbortSignal.timeout(CSIDE_MS),
    });
    if (!r.ok) { await down('page.look.down', box, r); return 'down'; }
    return ((await r.json()) as { outs?: Out[] }).outs ?? null;
  };
  try {
    const first = await call(ask.rest ? [phoneLoad()] : [phoneLoad(), ...otherLoads()]);
    if (first === 'down') return null;
    const look = phoneOf(html, first?.[0]);
    if (!look) return null;
    let others = ask.rest ? null : first!.slice(1);
    if (ask.rest) {
      if (!ask.rest(look)) return { ...look, screens: 1, ms: Date.now() - t0 };
      ask.phone?.({ ...look, screens: 1, ms: Date.now() - t0 });
      // A box that does not answer for the other screens leaves the phone's look as it is: measured, on one screen.
      const second = await call(otherLoads()).catch((e: unknown) => down('page.look.down', box, e));
      if (!Array.isArray(second)) return { ...look, screens: 1, ms: Date.now() - t0 };
      others = second;
    }
    return { ...withOthers(look, others ?? []), ms: Date.now() - t0 };
  } catch (e) { return await down('page.look.down', box, e); }
}

/** The phone's own look, read from its load's outputs by name; null when it took no picture. */
function phoneOf(html: string, o: Out | undefined): Look | null {
  if (!o?.ok || !Array.isArray(o.outputs)) return null;
  const { names } = PHONE;
  const out = (n: string): unknown => o.outputs![names.indexOf(n)];
  const same = (a: unknown, b: unknown): boolean => typeof a === 'string' && a !== '' && a === b;
  const pics = ['p1', 'p2', 'p3', 'p4'].map(out);
  if (!pics.some((b) => typeof b === 'string' && b)) return null;
  const ms = out('frames');
  const defects = new Map<string, Defect>();
  readDefects(defects, `${VIEWPORTS[0].name} front`, out('front')); readDefects(defects, `${VIEWPORTS[0].name} back`, out('geoback'));
  const jpeg = (n: string): string | undefined => (typeof out(n) === 'string' && (out(n) as string).startsWith('/9j/') ? out(n) as string : undefined);
  const front = jpeg('p2'), back = jpeg('p4'), card = coverOf(out('p1'), out('p2'));
  const shot = (n: string): boolean => typeof out(n) === 'string' && out(n) !== '';
  const compared: Compared = { layout: Array.isArray(out('front')), still: shot('p1') && shot('p2') ? same(out('p1'), out('p2')) : null, answers: out('drag') === true && shot('p2') && shot('p3') ? !same(out('p2'), out('p3')) : null };
  return { ...(front ? { front } : {}), ...(back ? { back } : {}), ...(card ? { card } : {}), ...askedOf(o.asked), frameMs: typeof ms === 'number' && Number.isFinite(ms) ? Math.round(ms * 10) / 10 : null, errors: heard(html, out('errs'), o.errors), still: same(out('p1'), out('p2')), dead: out('drag') === true && same(out('p2'), out('p3')), compared, voids: Array.isArray(out('voids')) ? (out('voids') as unknown[]).filter((v): v is string => typeof v === 'string').slice(0, 6) : [], floor: floorOf(out('mback'), out('mfront'), out('use'), out('idle')), wide: null, defects: [...defects.values()].slice(0, 12) };
}

/** The phone's look with what the other screens said: the Duo's and the iPad's geometry, the wide screen's spread. */
function withOthers(look: Look, outs: readonly (Out | undefined)[]): Look {
  // What each screen's geometry said, where it answered: the same defect on two screens is told once, with the screens.
  const seen = new Map<string, Defect>((look.defects ?? []).map((d) => [`${d.kind}|${d.selector}`, { ...d }]));
  VIEWPORTS.slice(1).forEach((v, i) => { const d = outs[i]; if (d?.ok && Array.isArray(d.outputs)) { readDefects(seen, `${v.name} front`, d.outputs[1]); readDefects(seen, `${v.name} back`, d.outputs[3]); } });
  const wo = outs[VIEWPORTS.length - 1], web = new Map<string, Defect>();
  if (wo?.ok && Array.isArray(wo.outputs)) readDefects(web, `${WIDE_NAME} front`, wo.outputs[2]);
  return { ...look, wide: spreadOf(wo?.ok ? wo.outputs?.[1] : null), defects: [...seen.values()].slice(0, 12), ...(web.size ? { web: [...web.values()].slice(0, 12) } : {}) };
}

function readDefects(seen: Map<string, Defect>, at: string, answer: unknown): void {
  for (const d of Array.isArray(answer) ? answer : []) {
    const x = d as Partial<Defect> | null;
    if (!x || typeof x.kind !== 'string' || typeof x.selector !== 'string') continue;
    const key = `${x.kind}|${x.selector}`, was = seen.get(key);
    if (was) { if (!was.at.includes(at)) was.at += `, ${at}`; continue; }
    seen.set(key, { kind: x.kind.slice(0, 20), selector: x.selector.slice(0, 80), px: String(x.px ?? '').slice(0, 80), css: String(x.css ?? '').slice(0, 200), at });
  }
}

/**
 * A box that did not answer is logged before the look is given up, with its status and the start of its reason (a 413
 * says the body's limit): a look refused in silence left G3 and G5 unchecked for days with nothing in the log.
 */
async function down(event: 'page.look.down' | 'page.smoke.down', box: string, why: Response | unknown): Promise<null> {
  const status = why instanceof Response ? why.status : 0;
  const text = why instanceof Response ? await why.text().catch(() => '') : why instanceof Error ? why.message : String(why);
  console.error(JSON.stringify({ level: 'warn', event, box, status, why: text.slice(0, 160) }));
  return null;
}

/** How long the smoke has for its one load: shorter than a look, and asked only when a look did not answer. */
export const SMOKE_MS = 30_000;

/**
 * The smoke: the page played once on the first phone screen for a few frames, where the whole look did not answer
 * (C-Side was cold, slow on a 3D page, or out of its time). It says only what is never kept: what the page threw, said
 * where, and a canvas that drew nothing (staging 2026-12-16: two 3D pages the look never saw were kept blank). Null
 * when it did not answer either.
 */
export async function smokeAt(env: CSideEnv, box: string, html: string, files: readonly LookFile[] = []): Promise<Look | null> {
  if (!env.CSIDE) return null;
  try {
    const sent = boxBody({ page: forLook(html), loads: [{ net: 'work', ua: PHONE_UA, settleMs: 1500, viewport: { ...SHOT, deviceScaleFactor: PHONE_DPR, isMobile: true, hasTouch: true }, steps: [{ eval: THREE_FRAMES }, { eval: ERRS }, { eval: GEOMETRY('front') }] }] }, files);
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': sent.type, 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: sent.body,
      signal: AbortSignal.timeout(SMOKE_MS),
    });
    if (!r.ok) return await down('page.smoke.down', box, r);
    const o = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[]; errors?: unknown[]; asked?: unknown }[] }).outs?.[0];
    if (!o?.ok || !Array.isArray(o.outputs)) return null;
    const defects = (Array.isArray(o.outputs[2]) ? o.outputs[2] as Partial<Defect>[] : [])
      .filter((d): d is Defect => !!d && typeof d.kind === 'string' && typeof d.selector === 'string' && fatal({ kind: d.kind, px: String(d.px ?? '') }))
      .map((d) => ({ kind: d.kind, selector: d.selector.slice(0, 80), px: String(d.px ?? '').slice(0, 80), css: String(d.css ?? '').slice(0, 200), at: `${VIEWPORTS[0].name} front` }));
    return { frameMs: null, errors: heard(html, o.outputs[1], o.errors ?? []), defects, smoke: true, ...askedOf(o.asked) };
  } catch (e) { return await down('page.smoke.down', box, e); }
}
/** The box's log of what the page reached for, read strictly; nothing where the box keeps none. */
const askedOf = (v: unknown): { asked?: string[] } => (Array.isArray(v) ? { asked: v.filter((u): u is string => typeof u === 'string').map((u) => u.slice(0, 300)).slice(0, 30) } : {});
const THREE_FRAMES = 'new Promise(function(r){var n=0;(function f(){if(++n>3)return r(n);requestAnimationFrame(f)})()})';

/**
 * A shot under this many base64 characters is one colour: a 390×844 JPEG of one colour is under 4 KB (staging 2026-12-21:
 * an all-black shot 2,745 B; the emptiest real page 4,971 B). Never a cover.
 */
export const FLAT_CHARS = Math.ceil(4096 / 3) * 4;
/** A card's picture from the first screen at 1.5 s, or at 6 s where that was one colour (a page still starting): a JPEG, never a flat one. */
export const coverOf = (...shots: unknown[]): string | null =>
  shots.find((s): s is string => typeof s === 'string' && s.startsWith('/9j/') && s.length >= FLAT_CHARS) ?? null;
/**
 * The page's front, alone: one load, no measure. A page kept before its look's front became its picture is given one this way
 * (src/page/covers.ts). The first screen at 1.5 s, as sightOf sees the front: at 6 s a page that tells its story in time can
 * already show its back (KINETIC ZERO, 12-21). Where the 1.5 s screen is one colour (still starting), the 6 s one. Base64
 * JPEG, or null when the box took no picture or only pictures of one colour; a box that did not answer throws, saying why.
 * The page is given all but the box's waking of `ms`: a heavy one that only got as far as its first screen gives that one.
 * With `late`, a page that played and was one colour both times is loaded once more and left LATE_MS to draw: a room of 3D
 * may take half a minute over its first frame without a GPU.
 */
export async function frontOf(env: CSideEnv, box: string, html: string, files: readonly LookFile[] = [], ms = CSIDE_MS, late = false, /** What goes over the page as it is played, before all that tiffin puts in it, as /play has it: its words in another tongue (src/tongue/front.ts). */ over?: (html: string) => string): Promise<string | null> {
  const o = await playFor(env, box, { html, files, ...(over ? { over } : {}), steps: [{ eval: seek(1.5) }, SHOOT, { eval: seek(6) }, SHOOT], maxMs: ms - WAKES_MS }, ms);
  const front = o ? coverOf(o[1], o[3]) : null;
  if (front || !late || typeof o?.[3] !== 'string') return front;
  const l = await playFor(env, box, { html, files, ...(over ? { over } : {}), steps: [{ eval: `new Promise(function(r){setTimeout(r,${LATE_MS})})` }, SHOOT], maxMs: ms - WAKES_MS }, ms);
  return l ? coverOf(l[1]) : null;
}

/**
 * One load on a phone's screen at one pixel a point, and what each step answered (null where the page did not play): the
 * page as the look plays it, or a blank page for work of tiffin's own. maxMs stops the steps there, the rest null. A box
 * that did not answer throws, saying why.
 */
export async function playFor(env: CSideEnv, box: string, play: ({ html: string; files: readonly LookFile[]; over?: (html: string) => string } | { blank: true }) & { steps: unknown[]; maxMs?: number }, ms: number): Promise<unknown[] | null> {
  if (!env.CSIDE) return null;
  try {
    const sent = boxBody({ loads: [{ html: 'html' in play ? (play.over ?? String)(forLook(play.html)) : '<!doctype html>', net: 'work', ua: PHONE_UA, settleMs: 'html' in play ? 4000 : 200, viewport: { ...SHOT, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: play.steps, ...(play.maxMs ? { maxMs: play.maxMs } : {}) }] }, 'html' in play ? play.files : []);
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': sent.type, 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: sent.body,
      signal: AbortSignal.timeout(ms),
    });
    if (!r.ok) throw new Error(`C-Side ${r.status}: ${(await r.text()).slice(0, 120)}`);
    const o = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[]; error?: string }[] }).outs?.[0];
    if (!o?.ok) console.log(JSON.stringify({ event: 'cside_not_played', box, error: String(o?.error ?? 'no answer').slice(0, 200) }));
    return o?.ok && Array.isArray(o.outputs) ? o.outputs : null;
  } catch (e) { throw e instanceof Error && e.message.startsWith('C-Side') ? e : new Error(`C-Side: ${e instanceof Error ? e.message.slice(0, 120) : 'no answer'}`); }
}

/**
 * The page as the builder is shown it, where the owner turns sight on (src/page/make.ts): one phone screen, 390 by 844,
 * the front at 1.5 s and at 6 s and the back once turned, as JPEG (base64). The few that came back; none where the box
 * did not answer. Nothing is measured here: the pictures are for a model to look at.
 */
export async function sightOf(env: CSideEnv, box: string, html: string, files: readonly LookFile[] = []): Promise<string[]> {
  if (!env.CSIDE) return [];
  const back = `(${seek(999)}).then(function(){return new Promise(function(r){setTimeout(r,700)})})`;
  try {
    const sent = boxBody({ page: forLook(html), loads: [{ net: 'work', ua: PHONE_UA, settleMs: 4000, viewport: { ...SHOT, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: [{ eval: seek(1.5) }, SHOOT, { eval: seek(6) }, SHOOT, { eval: back }, SHOOT] }] }, files);
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': sent.type, 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: sent.body,
      signal: AbortSignal.timeout(CSIDE_MS),
    });
    if (!r.ok) { await down('page.look.down', box, r); return []; }
    const o = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[] }[] }).outs?.[0];
    return o?.ok && Array.isArray(o.outputs) ? [1, 3, 5].map((i) => o.outputs![i]).filter((x): x is string => typeof x === 'string' && x.startsWith('/9j/')) : [];
  } catch (e) { await down('page.look.down', box, e); return []; }
}

/**
 * What the page threw, each said where on the page and what that line reads where its stack names a script
 * (src/make/scripts.ts), then whatever else the browser heard that those do not already say; five at most.
 */
export function heard(html: string, thrown: unknown, browser: readonly unknown[] = []): string[] {
  const own = (Array.isArray(thrown) ? thrown : []).flatMap((x): string[] => (Array.isArray(x) && typeof x[0] === 'string' ? [located(html, x[0].replace(/^Uncaught\s+/, ''), String(x[1] ?? ''))] : []));
  const rest = browser.map(String).filter((m) => !own.some((o) => o.includes(m.replace(/^Uncaught\s+/, '').slice(0, 60))));
  return [...new Set([...own, ...rest])].slice(0, 5);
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

const FLOOR_SAYS: Record<string, (at: string) => string> = {
  'back-hidden': () => 'the turn does not show the back: once the front has ended (t at d, or tiffinseek past d) .face.back is still hidden ; it shows in full, opacity 1, and the front goes',
  'front-over-back': () => 'the front still shows after the turn: .face.front fades out (opacity 0, visibility hidden) when the back shows',
  'front-hidden': () => 'the front does not come back: after tiffinseek to t = 0 .face.front is still hidden; the front shows again from its first frame',
  'back-over-front': () => 'the back still shows after the way back to the start: .face.back is hidden again when the front plays',
  'no-size': (at) => `an element with no size: ${at}; give it the width and height of the space it fills (set in CSS, a canvas takes its container's size) or take it out`,
  'back-inert': (at) => `the back cannot be used: ${at}; make the back where a person decides: controls that change it in place (sort or filter chips, tabs, a switch, a slider, a checklist), a comparison they work, and the next action`,
  'back-same': (at) => `the back repeats one button: ${at}; give each row its own action, or one action for the whole back`,
  'front-loop': (at) => `the front's loop still draws while the back shows: ${at}; cancel its requestAnimationFrame when the front hides (the turn, tiffinhold) and start it again when the front shows (tiffinresume, the way back)`,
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
    ...(look.defects ?? []).map((d) => `layout defect ${JSON.stringify({ kind: d.kind, selector: d.selector, px: d.px, css: d.css, at: d.at })}`),
    ...(look.frameMs !== null && look.frameMs > frameMs ? [`advice: the page's own work in a frame is ${look.frameMs} ms at the 95th percentile, over the ${frameMs} ms budget, measured in tiffin's browser without a GPU, so work a phone's GPU does reads slower here: build geometry, materials and gradients once, never inside a frame`] : []),
  ];
}

/** The one-line repair a page was given: the line, and whether the 390 by 844 screen changed after it (null: no pictures). */
export interface Repair { line: string; tried: boolean; changed: boolean | null }
/** The front and back the phone shot, before the repair and after it. */
export interface Shots { front?: string; back?: string }
/** `left`: the major faults a page was kept with, once its fixes were used up. `repair`, `before`, `after`: its one repair. */
export type Refined = ({ html: string; rounds: number; looked: boolean; smoked?: boolean; left?: string[] } | { failed: string[]; rounds: number }) & { repair?: Repair; before?: Shots; after?: Shots };

/** What the machine measured that is never kept: a page that throws, an empty canvas or box, a broken picture. */
const NEVER_KEPT = ['IMG_BROKEN', 'CANVAS_BLANK', 'CANVAS_FLAT', 'GLASS', 'ELSEWHERE'];
/**
 * The defect never kept that is said first: a screen that sends the person elsewhere before anything else, since what it
 * covers (a canvas that never drew under the card, staging 12-21) only follows from it.
 */
export const firstFatal = (ds: readonly Defect[] = []): Defect | undefined => ds.find((d) => d.kind === 'ELSEWHERE') ?? ds.find(fatal);
/** A defect never kept, whatever its size; a canvas under-buffered is fatal only where it is the face's main canvas. */
export const fatal = (d: Pick<Defect, 'kind' | 'px'>): boolean => NEVER_KEPT.includes(d.kind) || (d.kind === 'CANVAS_SCALE' && d.px.startsWith('main canvas: '));
export const unkeepable = (look: Look, plays: readonly string[] = []): boolean => look.errors.length > 0 || (look.voids?.length ?? 0) > 0 || (look.defects ?? []).some((d) => fatal(d) && !plays.includes(d.kind));

/**
 * What the 390 by 844 screen never keeps (G5): words or a control off the side, words cut, a page that
 * scrolls, a face that shows nothing, and words over a heading. Measured on the first phone, front or back.
 */
const SCREEN = ['OFF_SCREEN', 'EMPTY_SCREEN', 'TEXT_CLIPPED', 'H_OVERFLOW', 'V_OVERFLOW'];
export const onPhone = (d: Pick<Defect, 'at'>): boolean => d.at.split(', ').some((a) => a.startsWith(`${VIEWPORTS[0].name} `));
export const screenFault = (d: Defect): boolean => onPhone(d) && (SCREEN.includes(d.kind) || (d.kind === 'TEXT_OVERLAP' && d.px.startsWith('a heading crossed: ')));

/** What each defect that is never kept asks of the builder, as the one line of its repair. */
export const FIX_SAYS: Record<string, string> = {
  CANVAS_SCALE: 'set the canvas\'s width and height to its box times min(devicePixelRatio, 2), and again when the box changes (with three.js: renderer.setPixelRatio(Math.min(devicePixelRatio, 2)) and renderer.setSize(w, h, false))',
  CANVAS_FLAT: 'the scene is not drawn: light it, put the camera where the subject is, and draw it in the first frame',
  CANVAS_BLANK: 'nothing reaches the canvas: start the loop that draws it, and check the first frame does not throw',
  // What opened four finished works made for Chrome's HTML-in-Canvas (Droste, Swarm, Event Horizon, Jelly, 12-23) was one word.
  ELSEWHERE: ON_IPHONE + ' On an iPhone this page showed a screen that sends the person elsewhere in place of the work. A finished work made for Chrome\'s HTML-in-Canvas may need no more than its own check of the device let go (in Unsupported.gate, computerOnly: false): tiffin gives an iPhone a stand-in for HTML-in-Canvas, so change that alone, send it again and have it seen on a phone',
  GLASS: 'take it out: a small blurred glass control is the app\'s own material, and a page that wears it passes for tiffin; give the control the page\'s own look',
  CHROME: 'take it out: the app alone draws its header, its ✕, the page dots, the arrows that turn pages and its blurred glass controls; the page draws only its subject, its own controls in its own look',
  IMG_BROKEN: 'the picture does not load: use one of the files given, by its name, or draw it',
  TEXT_OVERLAP: 'set the title and the readout side by side in one flex row with a gap; never position the readout on its own where the title is',
  OFF_SCREEN: 'keep it inside the screen: min-width: 0 on the flex or grid child that holds it, and nothing placed past the side',
  H_OVERFLOW: 'nothing is wider than the screen: min-width: 0 on flex and grid children, and nothing placed past the left or right edge',
  V_OVERFLOW: 'a page is one screen: fit it to 100dvh, or let one box scroll its own column',
};
/** The floor's lines the gates judge (G4 two faces, G5 the 390 by 844 screen), for the one-line repair. */
const GATE_FAULT = /^(the turn does not show the back|the front still shows|the front does not come back|the back still shows|the back cannot be used|the back repeats|the front's loop|layout defect|nothing shows where|an element with no size|a typeface did not load)/;

/**
 * The one line a page's repair is given: what it threw, where on the page and what that line reads; or, where nothing
 * threw, the one defect that is never kept and the way out of it; or the first gate's line. Never two lines: a fixer given
 * a list fixes none of them (staging 2026-12-16: one line turned G2 and G3 from fail to pass in one repair).
 */
export function oneLine(look: Look): string | null {
  const thrown = look.errors[0];
  if (thrown) return `the page throws: ${thrown}`.replace(/\s+/g, ' ').slice(0, 240);
  const dead = firstFatal(look.defects) ?? (look.smoke ? undefined : (look.defects ?? []).find(screenFault));
  // The way out whole, first, then what was measured, cut to what is left (12-21: the fix was cut mid-sentence behind the evidence).
  if (dead) { const fix = FIX_SAYS[dead.kind]; const seen = `layout defect ${JSON.stringify({ kind: dead.kind, selector: dead.selector, px: dead.px, css: dead.css })}`.replace(/\s+/g, ' '); return fix ? `${fix}; ${seen.slice(0, Math.max(160, 360 - fix.length))}` : seen.slice(0, 240); }
  return machineFaults(look).find((f) => GATE_FAULT.test(f))?.replace(/\s+/g, ' ').slice(0, 240) ?? null;
}

/** How long the one repair has, the fix and the look after it: past it the page is not kept. */
export const REPAIR_MS = 120_000;

/** The screen after the repair is not the screen before it: Chromium encodes the same pixels to the same bytes (`still` leans on it too). */
export const changed = (before?: string, after?: string): boolean | null => (!before || !after ? null : before !== after);

const fixTime = (d: { until?: number; grace?: number; now?: () => number }): AbortSignal | undefined => {
  const ms = d.until === undefined ? NaN : Math.max(1000, d.until - (d.now ?? Date.now)() + (d.grace ?? FIX_GRACE_MS));
  return Number.isFinite(ms) ? AbortSignal.timeout(Math.min(ms, 600_000)) : undefined;
};

/**
 * The loop. A look that makes a gate fail (it throws, draws nothing, holds an empty box; `fails`, by default what the
 * look never keeps) is given one repair: exactly one line (`oneLine`), one build, one look after it. That look decides:
 * a page that passes is kept, one that does not is not, and there is no third look. A page whose pixels failed passes
 * only if the 390 by 844 screen changed after the repair (no picture, or the same bytes: not shown to change). The
 * repair has its own time, REPAIR_MS, and a page past it is not kept.
 * A look with no gate failing but with advice (a layout defect, a frame over budget) is fixed with the list, at most
 * `rounds` times, and kept with what it was left with; a fix that breaks a page that held keeps the page that held.
 * No eyes (no C-Side, or it did not answer) keep the page as it is, and so does a loop past `until`.
 * Each look and fix is given its round, from 1, so the run can tell it.
 */
export async function refine(first: string, d: { look(html: string, round: number): Promise<Look | null>; smoke?(html: string, round: number): Promise<Look | null>; build(faults: string[], round: number, html: string, stop?: AbortSignal): Promise<string | null>; show?(html: string): Promise<void>; fails?(html: string, look: Look): boolean; frameMs?: number; until?: number; grace?: number; now?: () => number }, rounds = CRITIC_ROUNDS): Promise<Refined> {
  let html = first, good: string | null = null, repair: Repair | undefined, before: Shots | undefined, repairUntil = Infinity;
  const now = (): number => (d.now ?? Date.now)();
  const late = (): boolean => d.until !== undefined && now() >= d.until;
  const fails = (h: string, l: Look): boolean => (d.fails ? d.fails(h, l) : unkeepable(l));
  const shots = (l: Look | null): Shots => ({ ...(l?.front ? { front: l.front } : {}), ...(l?.back ? { back: l.back } : {}) });
  const pixelsFailed = (l: Look): boolean => (l.voids?.length ?? 0) > 0 || (l.defects ?? []).some(fatal);
  // A page the look could not play, or a fix made once the time was up, is still played once by the smoke: what it
  // finds thrown or blank is never kept as done (staging 2026-12-16). The last page that held is kept in its place.
  const unseen = async (i: number): Promise<Refined> => {
    const s = await d.smoke?.(html, i + 1) ?? null;
    if (!s || !fails(html, s)) return { html, rounds: i, looked: false, ...(s ? { smoked: true } : {}) };
    const major = machineFaults(s, d.frameMs);
    return good ? { html: good, rounds: i, looked: false, smoked: true, left: major } : { failed: major, rounds: i };
  };
  for (let i = 0; ; i++) {
    if (!repair && late()) return i ? unseen(i) : { html, rounds: i, looked: false };
    let look = await d.look(html, i + 1);
    if (!look && d.smoke) {
      look = await d.smoke(html, i + 1);
      if (look && !fails(html, look) && !repair) { await d.show?.(html); return { html, rounds: i, looked: false, smoked: true }; }
    }
    if (repair) {
      // The look after the one repair decides; no third look.
      const after = shots(look), wasPixels = repair.changed === null;
      repair.changed = changed(before?.front, after.front);
      const major = look ? machineFaults(look, d.frameMs) : [];
      const out = { repair, before, after };
      if (now() > repairUntil) return { failed: ['the repair ran past its time', ...major], rounds: i, ...out };
      if (!look) return { failed: ['the page was not seen after its repair'], rounds: i, ...out };
      if (fails(html, look)) return { failed: major, rounds: i, ...out };
      if (wasPixels && repair.changed !== true)
        return { failed: [repair.changed === false ? 'the screen is the same after the repair, so nothing was shown to change' : 'no before and after picture at 390 by 844, so the repair is not proven', ...major], rounds: i, ...out };
      await d.show?.(html);
      return { html, rounds: i, looked: !look.smoke, ...(major.length ? { left: major } : {}), ...out };
    }
    if (!look) return { html, rounds: i, looked: false };
    const major = machineFaults(look, d.frameMs);
    if (fails(html, look)) {
      // A fix that broke a page that held keeps the page that held.
      if (good) return { html: good, rounds: i, looked: false, left: major };
      const line = oneLine(look);
      if (!line) return { failed: major, rounds: i };
      before = shots(look);
      // `changed` null marks a repair of the pixels until the look after it says whether the screen changed.
      repair = { line, tried: true, changed: pixelsFailed(look) ? null : false };
      repairUntil = now() + REPAIR_MS;
      const next = await d.build([line], i + 1, html, AbortSignal.timeout(REPAIR_MS));
      if (!next) return { failed: major, rounds: i + 1, repair, before };
      html = next;
      continue;
    }
    // The first page the machine finds keepable is shown at once; the advice goes on behind it.
    if (!good) { good = html; await d.show?.(html); }
    good = html;
    if (!major.length) return { html, rounds: i, looked: !look.smoke };
    const spent = (n: number): Refined => ({ html, rounds: n, looked: false, left: major });
    if (i === rounds || late()) return spent(i);
    // A fix in flight is given what is left of the budget and a short grace for a patch that is nearly done, never more:
    // a page rebuilt whole took a minute, and the person waited minutes for a page they already had (QA of the staging make).
    const next = await d.build(major, i + 1, html, fixTime(d));
    // A fix that could not be made keeps the page it had: it met its order.
    if (!next) return late() ? { html, rounds: i + 1, looked: false } : spent(i + 1);
    html = next;
  }
}
