import { boxBody, type LookFile } from '../make/box.js';
import type { CSideEnv } from '../make/capture.js';
import { forLook, LOOK_BASE, PHONE_UA, SHOT } from '../make/critic.js';

/*
 * The words a work shows as it plays: it is played once on a phone in C-Side, scrolled to its end and back, and every
 * text its page held in that time is told, with its labels and what it drew on a canvas. None of it is a viewer's screen.
 */
/**
 * Kept from the page's first line, so a line that comes and goes is heard too. Only what stood for HELD ms: not each letter
 * of a line being typed out, nor the noise of one that is shuffled. On a canvas, what was drawn once or for that long. A letter
 * alone in its element among others is told as the line they make (LINE before it), as the page's script reads it (tongue.client.js lettered).
 */
export const LINE = '\u0001';
const HELD = 350;
const EAR = `<script>(function(){var said=new Set(),drawn=new Map(),wait=new Map(),MOST=2000;
function put(s){s=String(s||'').replace(/\\s+/g,' ').trim();if(s&&s.length<1300&&said.size<MOST)said.add(s)}
function text(n){var p=n.parentElement;if(p&&!/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/i.test(p.tagName)&&/\\S/.test(n.nodeValue)&&wait.size<4000)wait.set(n,[n.nodeValue,performance.now()])}
function line(n){for(var r=n.parentElement&&n.parentElement.parentElement,up=0,had='';r&&up<3;r=r.parentElement,up++){var w=document.createTreeWalker(r,4),c,s='',k=0;while(c=w.nextNode()){var t=c.nodeValue.trim(),l=Array.from(t).length;if(l>1||k>120)return had;if(l){s+=t;k++}}if(k>1)had=s}return had}
function hold(n,s){var l=Array.from(s.trim()).length===1&&line(n);put(l?'${LINE}'+l:s)}
function labels(e){['placeholder','aria-label','title','alt'].forEach(function(k){if(e.hasAttribute&&e.hasAttribute(k))put(e.getAttribute(k))})}
function walk(r){if(r.nodeType===3)return text(r);if(r.nodeType!==1)return;labels(r);var w=document.createTreeWalker(r,5),n;while(n=w.nextNode())n.nodeType===3?text(n):labels(n)}
[window.CanvasRenderingContext2D,window.OffscreenCanvasRenderingContext2D].forEach(function(C){C&&['fillText','strokeText'].forEach(function(k){var own=C.prototype[k];C.prototype[k]=function(t){try{var at=performance.now(),d=drawn.get(t);if(d)d[1]=at;else if(drawn.size<MOST)drawn.set(t,[at,at])}catch(e){}return own.apply(this,arguments)}})});
new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='characterData')text(m.target);else m.addedNodes.forEach(walk)})}).observe(document,{subtree:true,childList:true,characterData:true});
setInterval(function(){var at=performance.now();wait.forEach(function(v,n){if(n.nodeValue!==v[0])text(n);else if(at-v[1]>=${HELD}){hold(n,v[0]);wait.delete(n)}})},150);
window.__tiffinSaid=function(){drawn.forEach(function(d,t){if(d[0]===d[1]||d[1]-d[0]>=${HELD})put(t)});return Array.from(said)}})();</script>`;
const TOLD = `(async function(){var wait=function(ms){return new Promise(function(r){setTimeout(r,ms)})};await wait(2500);
var e=document.scrollingElement||document.documentElement,far=Math.min(e.scrollHeight,20000),h=innerHeight;for(var y=0;y<far;y+=h*.8){scrollTo(0,y);await wait(250)}scrollTo(0,0);await wait(1500);
return window.__tiffinSaid()})()`;
/** Its own name to the box, so its calls share a few of them (cside/src/pool.ts EACH). */
export const BOX = 'words';
const WAIT_MS = 90_000;

/** What was heard; null where no box played it. */
export async function hear(env: CSideEnv, html: string, files: readonly LookFile[] = []): Promise<string[] | null> {
  if (!env.CSIDE) return null;
  const t0 = Date.now();
  let why: string;
  try {
    const page = forLook(html).replace(`<base href="${LOOK_BASE}">`, (m) => m + EAR);
    const sent = boxBody({ page, loads: [{ net: 'work', ua: PHONE_UA, settleMs: 1500, viewport: { ...SHOT, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: [{ eval: TOLD }] }] }, files);
    const r = await env.CSIDE.fetch('https://cside/load', { method: 'POST', headers: { 'content-type': sent.type, 'x-box': BOX }, body: sent.body, signal: AbortSignal.timeout(WAIT_MS) });
    const o = r.ok ? ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[]; error?: string }[] }).outs?.[0] : null, got = o?.outputs?.[0];
    if (Array.isArray(got)) return got.filter((s): s is string => typeof s === 'string');
    why = r.ok ? o?.error ?? 'no words' : String(r.status);
  } catch (e) { why = e instanceof Error ? e.message.slice(0, 160) : 'no answer'; }
  console.error(JSON.stringify({ level: 'warn', event: 'words.hear_down', ms: Date.now() - t0, why }));
  return null;
}
