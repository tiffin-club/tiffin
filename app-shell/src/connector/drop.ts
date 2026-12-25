/*
 * An upload's put_url, opened by the person (owner 2026-12-23: a person had tiffin connected in claude.ai and the work
 * made, and it still did not go up: the code sandbox reaches only the websites its settings list, whatever connectors
 * are on, and tiffin's answer was to send the person to those settings. "Installed, and still too much trouble to use").
 * Their own browser reaches tiffin, so the same link opens one place to put the file the chat gave them. The file is
 * kept at once and the upload's call is made on the runs queue, so it goes up though they leave the page; how it went is
 * kept here for the upload's day, past the upload itself, so the link opened again leads to the page it made.
 */
import { same } from '../safety/same.js';

export type Kind = 'html' | 'asset' | 'bundle';
export type State =
  | { state: 'open' }
  | { state: 'playing'; at: number }
  | { state: 'up'; link: string }
  /** `today`: only for the day's limit, so the app says that to the person in place of the words for their agent. */
  | { state: 'back'; said: string; today?: true }
  /** Kept with no call to make: the chat makes it. */
  | { state: 'kept' };
/** The queue's word to make an upload's call. */
export interface DropMsg { readonly drop: string; readonly person: string }
export const isDrop = (m: unknown): m is DropMsg => typeof m === 'object' && m !== null && typeof (m as DropMsg).drop === 'string';

export const DROPS = 'tmp/mcp-drops/';
/** Past this a call still said to be playing died with its worker (a queue's consumer has fifteen minutes). */
const PLAYING_MS = 16 * 60_000;

/** An upload's own record: the sha256 of its key, and how its file went. */
interface Record_ { key: string; went: State }
export async function wentOf(r2: R2Bucket, id: string, key: string, now: number): Promise<State | null> {
  const o = await r2.get(DROPS + id);
  if (!o) return null;
  const r = JSON.parse(await o.text()) as Record_;
  if (!same(r.key, key)) return null;
  return r.went.state === 'playing' && now - r.went.at > PLAYING_MS ? { state: 'back', said: 'It took too long to play. Send it again.' } : r.went;
}
export const keepWent = async (r2: R2Bucket, id: string, key: string, went: State): Promise<void> => {
  await r2.put(DROPS + id, JSON.stringify({ key, went } satisfies Record_), { httpMetadata: { contentType: 'application/json' } });
};

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const PICK: Record<Kind, { accept: string; says: string }> = {
  bundle: { accept: '.zip,application/zip,application/x-zip-compressed', says: 'Choose the zip' },
  html: { accept: '.html,.htm,text/html', says: 'Choose the html file' },
  asset: { accept: '', says: 'Choose the file' },
};

const CSS = `*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0f0f10;color:#ededed;font:15px/20px -apple-system,system-ui,sans-serif;padding:calc(24px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom));-webkit-tap-highlight-color:transparent}
main{width:100%;max-width:320px;display:flex;flex-direction:column;gap:24px}[hidden]{display:none!important}.mark{display:block;width:40px;height:auto}
h1{margin:0;font-size:24px;line-height:32px;font-weight:500;overflow-wrap:anywhere;word-break:keep-all;text-wrap:balance}
.tile{position:relative;display:grid;place-items:center;aspect-ratio:4/5;max-height:56dvh;border-radius:16px;background:#19191b;box-shadow:inset 0 0 0 1px rgba(237,237,237,.1);overflow:hidden;cursor:pointer;touch-action:manipulation;transition:transform 140ms cubic-bezier(.22,1,.36,1),background-color 140ms cubic-bezier(.22,1,.36,1)}
.tile:active{transform:scale(.98)}.tile:hover,.over .tile{background:#232325}.tile:focus-within{outline:2px solid #ededed;outline-offset:4px}
.tile input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}
.fill{position:absolute;inset:0;background:#2c2c2f;transform:scaleY(0);transform-origin:bottom;transition:transform 160ms cubic-bezier(.22,1,.36,1);pointer-events:none}
.pick{position:relative;display:grid;justify-items:center;gap:16px;pointer-events:none;font-weight:500}svg{display:block;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.screens{position:relative;display:none;align-items:center;gap:12px;color:#ededed}.screens i{display:block;border-radius:6px;box-shadow:inset 0 0 0 2px currentColor;opacity:.2;transition:opacity 300ms cubic-bezier(.22,1,.36,1)}
.screens i:nth-child(1){width:28px;height:60px}.screens i:nth-child(2){width:52px;height:68px}.screens i:nth-child(3){width:92px;height:60px}.screens i.on{opacity:1}
.done{display:none;position:relative}
[data-state=sending] .tile,[data-state=playing] .tile,[data-state=up] .tile,[data-state=kept] .tile{cursor:default;transform:none}
[data-state=sending] input,[data-state=playing] input,[data-state=up] input,[data-state=kept] input{display:none}
[data-state=sending] .pick,[data-state=playing] .pick,[data-state=up] .pick,[data-state=kept] .pick{display:none}[data-state=playing] .screens{display:flex}[data-state=up] .done,[data-state=kept] .done{display:block}
[data-state=playing] .fill,[data-state=up] .fill,[data-state=kept] .fill{transform:none}
.say{margin:0;min-height:20px;color:#a1a1a6;font-variant-numeric:tabular-nums}
button{height:48px;border:0;border-radius:16px;background:#ededed;color:#0f0f10;font:500 16px system-ui;cursor:pointer;touch-action:manipulation;transition:transform 140ms cubic-bezier(.22,1,.36,1),background-color 140ms cubic-bezier(.22,1,.36,1)}button:hover{background:#fff}button:active{transform:scale(.98)}button:focus-visible{outline:2px solid #ededed;outline-offset:2px}
@media (max-height:480px){main{gap:12px}.tile{max-height:48dvh}}@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

/*
 * The page's own script: one file, sent whole with its progress, then asked after until it is up. It is a constant; what
 * it is told is read from the page's attributes, never written into it.
 */
const JS = `const m=document.querySelector('main'),f=m.querySelector('input'),fill=m.querySelector('.fill'),say=m.querySelector('.say'),copy=m.querySelector('button'),scr=[...m.querySelectorAll('.screens i')];
let why=m.dataset.said||'',turn=0;const here=location.href;
const show=(s,t)=>{m.dataset.state=s;say.textContent=t||'';copy.hidden=!(s==='back'&&why)};
setInterval(()=>{scr.forEach((x,i)=>x.classList.toggle('on',i===turn%3));turn++},900);
const went=(r)=>{if(r.state==='up'){show('up');location.replace(r.link)}else if(r.state==='kept')show('kept','Your chat has it');else if(r.state==='back'){why=r.said;fill.style.transform='';f.value='';show('back','It came back')}else if(r.state==='playing'){show('playing','Goes up on its own from here');setTimeout(ask,2000)}};
const ask=()=>fetch(here,{headers:{accept:'application/json'},cache:'no-store'}).then((r)=>r.json()).then((r)=>r.state?went(r):0,()=>setTimeout(ask,4000));
const send=(file)=>{if(!file||!/^(open|back)$/.test(m.dataset.state))return;why='';if(file.size>+m.dataset.max){show('back','Over '+Math.round(m.dataset.max/1048576)+' MB');f.value='';return}
show('sending','0%');const x=new XMLHttpRequest();x.open('PUT',here);x.setRequestHeader('x-tiffin-drop','1');
x.upload.onprogress=(e)=>{if(e.lengthComputable&&m.dataset.state==='sending'){fill.style.transform='scaleY('+e.loaded/e.total+')';say.textContent=Math.floor(e.loaded/e.total*100)+'%'}};
const lost=()=>{fill.style.transform='';f.value='';show('back','Not sent. Choose it again')};
x.onload=()=>{let r={};try{r=JSON.parse(x.responseText)}catch{}if(r.state)went(r);else lost()};x.onerror=lost;x.send(file)};
f.onchange=()=>send(f.files[0]);
addEventListener('dragover',(e)=>{e.preventDefault();m.classList.add('over')});addEventListener('dragleave',()=>m.classList.remove('over'));addEventListener('drop',(e)=>{e.preventDefault();m.classList.remove('over');send(e.dataTransfer.files[0])});
copy.onclick=()=>navigator.clipboard.writeText(why).then(()=>{copy.textContent='Copied'});
if(m.dataset.state==='playing')went({state:'playing'});`;

const html = (status: number, title: string, body: string, nonce: string): Response => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#0f0f10">
<title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`, { status, headers: {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
  'content-security-policy': `default-src 'none'; img-src 'self'; script-src 'nonce-${nonce}'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
} });

/** The one place to put the file: the work's name, and a page's own shape to put it in. */
export function dropPage(p: { kind: Kind; title: string | null; max: number; went: State }): Response {
  const nonce = crypto.randomUUID(), title = p.title ?? 'Put it on tiffin', back = p.went.state === 'back' ? p.went.said : '';
  return html(200, title, `<main data-state="${p.went.state}" data-max="${p.max}" data-said="${esc(back)}"><img class="mark" src="/wordmark.png" alt="tiffin"><h1>${esc(title)}</h1>
<label class="tile"><span class="fill"></span><span class="pick"><svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/></svg>${PICK[p.kind].says}</span>
<span class="screens" aria-hidden="true"><i></i><i></i><i></i></span><svg class="done" width="48" height="48" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>
<input type="file" aria-label="${PICK[p.kind].says}"${PICK[p.kind].accept ? ` accept="${PICK[p.kind].accept}"` : ''}></label>
<p class="say" role="status">${back ? 'It came back' : p.went.state === 'kept' ? 'Your chat has it' : ''}</p><button type="button"${back ? '' : ' hidden'}>Copy why</button></main><script nonce="${nonce}">${JS}</script>`, nonce);
}

/** A link past its day, or never one: said as it is. */
export const gonePage = (status: number): Response => html(status, 'tiffin', '<main><img class="mark" src="/wordmark.png" alt="tiffin"><h1>This link has ended</h1><p class="say">Ask your chat for a new one</p></main>', crypto.randomUUID());
