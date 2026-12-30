import { away } from '../play/away.js';
import { chatLine, withFloorCsp } from './play.js';
import { ASK, DRAW, FOOT, HOST, LINE, LINE_CSS, STAGE, domains, typed } from './view.js';
import { footOf, onFoot, type Chat, type Foot } from './foot.js';
import { asItWas, keepMine, loungeWord, mineOf, ownRow, playable, rowOf } from '../page/bundle.js';
import { CARD_GLASS } from '../play/cardglass.gen.js';
import { filesAt, pictureKey, type LinkEnv } from '../page/link.js';
import { spunOf, type Line } from '../page/line.js';
import { spinsAt } from '../page/door.js';
import { goesOn, standsOf, type Stands } from '../page/byitself.js';
import { SEEN } from '../../web/src/seen-in.js';
import { ARM_MS, FIRST_MS, RING, TEN, WORDS } from '../../web/src/stands.js';
import { changeOf, nextOf, shownOf } from '../page/next.js';
import { allowRemix } from '../page/remix.js';
import { idsOf, madeFrom } from '../page/copy.js';
import type { Build } from '../page/build.js';
import { shownTerms, standsOn, type OpenSource } from '../page/terms.js';
import { timeOf } from '../../web/src/took.js';

/*
 * A private page opened in the chat that made it (owner 12-18: "the agent's private tiffin opens and runs from the
 * ChatGPT message I got, with no separate tiffin sign-in; whoever it is forwarded to cannot open it").
 *
 * The AI app shows this card in the message publish_page answered (its output template). The card holds no page: it
 * asks tiffin for it with open_page each time it is shown, and the app makes that call with the connection of the
 * person who is looking. tiffin hands the page over only when that connection is the page's maker's. So the message
 * carries an id and a title and nothing that opens anything: no address, no key, no ticket. A page's html is never in a
 * result the model reads or the chat keeps (open_page is the card's alone), and the page runs in a frame of its own
 * with no origin, as in the app, so what a model wrote cannot reach the card's way to the person's tools.
 *
 * Two front doors, one card, because the apps read different ones (owner 12-20: Claude Duet's custom connector failed with
 * "there was a problem displaying content from tiffin"):
 *   - ChatGPT's Apps SDK reads `_meta["openai/outputTemplate"]`: a `text/html+skybridge` resource, with `window.openai`
 *     in it (CARD_URI).
 *   - MCP Apps hosts such as Claude read `_meta.ui.resourceUri`: a `text/html;profile=mcp-app` resource that does the
 *     MCP Apps handshake (`ui/initialize`, `ui/notifications/tool-result`, `tools/call`) over postMessage (APP_URI). A
 *     skybridge resource there is not an MCP App, so Claude refuses to show it.
 */

/** The card's address in each. A new look is a new address: apps keep a card they have read. */
export const CARD_URI = 'ui://tiffin/page-v19.html';
export const APP_URI = 'ui://tiffin/page-app-v19.html';
/** The addresses before them, still read: an app keeps the tool list that names one until it asks again. */
const WAS = { card: ['ui://tiffin/page-v18.html', 'ui://tiffin/page-v17.html', 'ui://tiffin/page-v16.html', 'ui://tiffin/page-v15.html', 'ui://tiffin/page-v14.html', 'ui://tiffin/page-v13.html', 'ui://tiffin/page-v12.html', 'ui://tiffin/page-v11.html', 'ui://tiffin/page-v10.html', 'ui://tiffin/page-v9.html', 'ui://tiffin/page-v8.html', 'ui://tiffin/page-v7.html', 'ui://tiffin/page-v6.html', 'ui://tiffin/page-v5.html', 'ui://tiffin/page-v4.html', 'ui://tiffin/page-v3.html', 'ui://tiffin/page-v2.html', 'ui://tiffin/page-v1.html'], app: ['ui://tiffin/page-app-v18.html', 'ui://tiffin/page-app-v17.html', 'ui://tiffin/page-app-v16.html', 'ui://tiffin/page-app-v15.html', 'ui://tiffin/page-app-v14.html', 'ui://tiffin/page-app-v13.html', 'ui://tiffin/page-app-v12.html', 'ui://tiffin/page-app-v11.html', 'ui://tiffin/page-app-v10.html', 'ui://tiffin/page-app-v9.html', 'ui://tiffin/page-app-v8.html', 'ui://tiffin/page-app-v7.html', 'ui://tiffin/page-app-v6.html', 'ui://tiffin/page-app-v5.html', 'ui://tiffin/page-app-v4.html', 'ui://tiffin/page-app-v3.html', 'ui://tiffin/page-app-v2.html', 'ui://tiffin/page-app-v1.html'] };
/** The MIME type an MCP Apps host requires for a UI resource (MCP Apps spec 2026-01-26). */
export const APP_MIME = 'text/html;profile=mcp-app';

/**
 * The card, one for both apps (picker.ts says why the handshake is made always): on its first line the work's name and the way to it in
 * tiffin, there before the work has come and wherever an app folds a long message; then the work, and under it what was said of it
 * last, its versions held as a hand, and the line to say the next change on. At rest it stands as its picture, held behind it once it has
 * drawn, and one with none plays on there quietly; Play gives it into the person's hands, beside the chat where the app has room for that
 * and in its place where it has not, there in all the height the app gives with the line alone under it, at once either way, and Back
 * stands on it wherever that is. Where no line stands under it nothing asked for lies on it as it plays: paused, Change or Spin-off does. While they watch, the agent is told which page and version it is, and a change to it comes up in the same
 * place: the new page loads over the old one, which goes once it is there. A page made from it comes up there too, and the card goes back
 * to its own when they leave. It answers the bridge as the app does (Pages.tsx answer): load from what open_page gave, action through
 * page_action. It asks for no more height than the app gives, and gives way in steps (`fit`). It starts silent, with one button for its
 * sound (view.ts STAGE). Shut, it says only that the page is its maker's. A work put up with nobody signed in (src/carried/open.ts) stands
 * on it the same way, asked for by its code, with Save in the place of the way to tiffin until somebody has it.
 */
const CARD = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
:root{color-scheme:light dark;--floor:light-dark(#f6f6f4,#111112);--ink:light-dark(#161614,#f2f2ef);--soft:light-dark(#565651,#b0b0ab);--low:light-dark(#6c6c66,#92928d);--line:light-dark(rgba(22,22,20,.12),rgba(255,255,255,.14));--fill:light-dark(rgba(22,22,20,.06),rgba(255,255,255,.09));--ease:cubic-bezier(.22,1,.36,1)}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;height:var(--tall,1px);background:transparent;color:var(--ink);font:15px/23px Pretendard,-apple-system,system-ui,sans-serif;overflow:hidden}
html[data-mode=fullscreen],html[data-mode=fullscreen] body,html[data-fill],html[data-fill] body{height:100%}
body{display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);border-radius:24px;padding:0 var(--right,0px) 0 var(--left,0px)}
html[data-mode=fullscreen] body{border-radius:0;padding:0}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
svg{display:block;flex:none;width:24px;height:24px}
/* The first line: the work's name, and the way to it in tiffin. Nothing of it lies on the work. In the person's hands the work has all the height, and the way stands on it. */
#top{display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 8px 8px 16px;border-radius:24px 24px 0 0;background:var(--floor)}
html:is([data-in],[data-mode=fullscreen]) #top{display:none}
#top #go{flex:none;display:flex;align-items:center;gap:4px;height:44px;padding:0 12px 0 16px;border-radius:22px;background:var(--ink);color:var(--floor);font-weight:500;white-space:nowrap;transition:transform .16s var(--ease),opacity .16s var(--ease)}#top #go svg{width:18px;height:18px}
#top #go:active{transform:scale(.975)}@media(hover:hover){#top #go:hover{opacity:.86}}
#stage{grid-row:2;position:relative;overflow:hidden;border-radius:var(--rt,0px) var(--rt,0px) var(--rb,0px) var(--rb,0px);background:#111112;color:#f2f2ef}#under{grid-row:3}
html[data-in],html:has(#top[hidden]){--rt:24px}html:is([data-fit='4'],[data-over]),html:has(#under[hidden]){--rb:24px}html[data-mode=fullscreen] #stage{border-radius:0}
#stage>:is(iframe,#still,#enter,#shut,.glass){position:absolute;inset:0;width:100%;height:100%;border:0;display:block}#stage>.line{position:absolute;inset:0;width:100%;height:100%}
#stage iframe{opacity:0;transition:opacity .3s var(--ease)}
#stage iframe.on{opacity:1}
#still,#stage #enter{z-index:1}#still{object-fit:cover}
#stage .glass{pointer-events:none;z-index:1}
#stage #enter:focus-visible{outline-offset:-4px}
#stage #shut{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-size:14px;line-height:20px}
#shut svg{width:28px;height:28px;opacity:.7}
/* The buttons on the work: the bending glass is drawn under them (cardglass.client.js); without it, plain glass. */
.on-glass{position:relative;height:52px;min-width:52px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;font-weight:500;color:#fff;white-space:nowrap;background:rgba(40,40,42,.42);box-shadow:inset 0 0 0 1px rgba(255,255,255,.3);-webkit-backdrop-filter:blur(14px) saturate(1.6);backdrop-filter:blur(14px) saturate(1.6);transition:transform .24s var(--ease)}
.on-glass:active{transform:scale(.96)}
#stage[data-lens] .on-glass{background:none;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
.on-glass[data-dark]{color:#161614}
#bar,#stage>#go,#back,#say{position:absolute;z-index:2}
#bar{left:14px;bottom:calc(14px + var(--b,0px));display:flex;gap:10px}
html[data-mode=fullscreen]{--b:var(--bottom,0px)}
#bar .what{width:104px}#bar .what svg{width:17px;height:17px}
#bar .what[data-has]{width:52px}#bar .what[data-has] svg{width:24px;height:24px}#bar .what[data-has=play] svg{width:22px;height:22px}
#stage>#go{right:14px;bottom:calc(14px + var(--b,0px));width:min(140px,100% - 152px)}
#back{left:calc(14px + var(--left,0px));top:calc(14px + var(--top,0px))}
html:not([data-in]) #sound,html:not([data-over]):not([data-in]) #back,html:not([data-fit='4']):not([data-held]) #say,html[data-in]:not([data-held]) #say{display:none}
html[data-over] #back{z-index:3;color:#fff;background:rgba(20,20,22,.56)}html[data-over]:not([data-mode=fullscreen]) #under{display:none}html[data-over] #stage>:is(#bar,#go,#say,.glass){display:none}
#under{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;border-radius:0 0 24px 24px;background:var(--floor);padding:16px 0 14px}
html[data-mode=fullscreen]:not([data-tell]) #under{display:none}
#under>:not(.hand){margin:0 16px}
.ch{flex:1;min-width:0}
.name{min-width:0;font-size:16px;line-height:22px;font-weight:500;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.nums{display:flex;align-items:center;gap:4px;font-size:13px;line-height:18px;color:var(--soft);font-variant-numeric:tabular-nums}
.nums svg{width:15px;height:15px}.nums .long{display:inline-flex;align-items:center;gap:4px}.nums>svg~.long{margin-left:6px}.nums svg:nth-of-type(2){margin-left:6px;width:17px;height:17px}
.chg{display:flex;align-items:center;gap:12px;min-height:28px}
.face{position:relative;flex:none;width:28px;height:28px;display:grid;place-items:center;border-radius:50%;font-style:normal;font-size:13px;line-height:1;font-weight:500;color:#fff;background:#161614;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
.face svg{width:58%;height:58%}.face[data-letter]{background:#5b5b62}
.face[data-ai=claude]{background:#d97757;box-shadow:none}.face[data-ai=gemini]{background:#2f6fed;box-shadow:none}
.face[data-has]::after{content:"";position:absolute;top:-1px;right:-1px;width:9px;height:9px;border-radius:50%;border:2px solid var(--floor);background:#f0a63c}
.face[data-has=unsent]::after{content:none}
.said{flex:1;min-width:0;color:var(--soft);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;word-break:keep-all;overflow-wrap:anywhere}
.way{position:relative;flex:none;min-width:44px;height:28px;padding:0 4px;font-weight:500}.way::after,.dots::after{content:"";position:absolute;inset:-8px 0}
.dots{position:relative;flex:none;width:44px;height:28px;margin-right:-10px;display:grid;place-items:center;color:var(--soft)}
button:disabled{opacity:.5}
.two{flex:none;display:flex;padding:4px;height:48px;border-radius:24px;background:var(--fill)}
.two button{position:relative;min-width:44px;padding:0 16px;border-radius:20px;font-size:14px;color:var(--soft)}.two button::after{content:"";position:absolute;inset:-4px 0}
.two [aria-checked=true]{background:var(--floor);color:var(--ink);box-shadow:0 0 0 1px var(--line)}
.sets{display:grid}
.set{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;text-align:left}
.set>span{flex:1;min-width:0}.set small{display:block;font-size:13px;line-height:18px;color:var(--soft)}
.set>i{flex:none;width:48px;height:28px;padding:3px;border-radius:999px;background:var(--line);transition:background-color .2s var(--ease)}
.set>i::after{content:"";display:block;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s var(--ease)}
.set[aria-checked=true]>i{background:#2f9e5f}.set[aria-checked=true]>i::after{transform:translateX(20px)}
.whr{display:flex;align-items:center;justify-content:center;gap:10px;height:52px;padding:0 20px 0 14px;border-radius:26px;font-size:15px;font-weight:500;white-space:nowrap;box-shadow:inset 0 0 0 1px var(--line);transition:transform .16s var(--ease)}.whr:active{transform:scale(.975)}
.whr b{font-weight:500}.whr em{font-style:normal;font-weight:400;font-variant-numeric:tabular-nums;margin-left:6px;opacity:.78}
.ww{display:grid;min-width:0;justify-items:start}.ww>span{grid-area:1/1;max-width:100%;overflow:hidden;text-overflow:ellipsis;transition:opacity .18s var(--ease),transform .24s var(--ease)}.ww>span+span{opacity:0;transform:translateY(8px)}
.whr[data-arm] .ww>span{opacity:0;transform:translateY(-8px)}.whr[data-arm] .ww>span+span{opacity:1;transform:none}
.rg{flex:none;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.rgt{opacity:.26}
.rgp{transform:rotate(-90deg);transform-origin:50%;stroke-dasharray:1 1.2;stroke-dashoffset:calc(1 - var(--q,0))}
.rg0,.rg1,.rg2,.rg3{opacity:0;transform:scale(.6);transform-origin:50%;transition:opacity .18s var(--ease),transform .24s var(--ease)}.rg1,.rg2,.rg3{fill:currentColor}.rg1{stroke-width:1}.rg2{stroke:none}.rg3{stroke-width:1.5}
.rg[data-st=goes] .rg0,.rg[data-st=rest] .rg1,.rg[data-st=in] .rg2,.rg[data-st=held] .rg3{opacity:1;transform:none}.rg[data-st=held] .rg3{transform:scale(1.2)}.rg[data-st=held] :is(.rgt,.rgp){opacity:0}
.rg[data-st=goes]:not([data-still]) .rgp{animation:goes 600s steps(300) var(--dl,0ms) both}@keyframes goes{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.looked{display:flex;gap:6px;color:var(--soft);font-style:normal}.looked>i{position:relative;display:grid}.looked svg{width:18px;height:18px}
.looked [data-has=unchecked] svg{stroke-dasharray:2.4 2.8;opacity:.6}
.looked [data-has=fix]::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#f0a63c}
/* The versions, held as a hand; pressed, they open into the line. */
.hand{position:relative}
.pile{position:absolute;inset:0;width:100%;padding-left:176px;display:grid;align-content:center;text-align:left;transition:opacity .2s}
.pile b{font-size:16px;line-height:22px;font-weight:500}.pile span{font-size:13px;line-height:18px;color:var(--soft)}
.pile[data-off]{opacity:0;pointer-events:none}
.cline{display:flex;align-items:flex-end;gap:10px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;scroll-snap-type:x proximity;scroll-padding:16px;padding:8px 16px 28px}
.cline::-webkit-scrollbar{display:none}.cline::after{content:"";flex:none;width:1px;height:1px;margin-left:-11px}
.cline button{flex:none;position:relative;border-radius:9px;background:var(--pic,none) center/cover var(--fill);scroll-snap-align:end;box-shadow:0 0 0 1px var(--line);transition:transform .32s var(--ease),opacity .3s}
.cline button[aria-pressed=true]{box-shadow:0 0 0 2px var(--floor),0 0 0 4px var(--ink)}
.cline em{position:absolute;left:50%;top:calc(100% + 6px);transform:translateX(-50%);display:flex;align-items:center;gap:2px;font-style:normal;font-size:12px;line-height:16px;color:var(--soft);transition:opacity .3s .3s}.cline em svg{width:13px;height:13px}
.cline[data-shut]{overflow:hidden;scroll-snap-type:none}.cline[data-shut] em{opacity:0}
.strip{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;touch-action:pan-x pan-y;scrollbar-width:none}.strip::-webkit-scrollbar{display:none}
.strip button{flex:none;height:44px;display:flex;align-items:center;gap:8px}
.ai{padding:0 8px;border-radius:22px;opacity:.6}.ai[aria-pressed=true]{opacity:1}.ai[aria-pressed=true] .face{outline:2px solid var(--ink);outline-offset:2px}
.chip{padding:0 16px;border-radius:22px;background:var(--fill);font-size:14px;max-width:280px}.chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tells{padding:8px 4px;color:var(--soft);overflow-wrap:anywhere;user-select:all;-webkit-user-select:all}
#under>.tell{position:relative;display:flex;gap:10px;margin:2px 12px 0}
.tell input{flex:1;min-width:0;height:48px;padding:0 18px;border:0;outline:0;border-radius:24px;background:var(--fill);color:inherit;font:400 16px/23px Pretendard,-apple-system,system-ui,sans-serif;text-overflow:ellipsis}
.tell input::placeholder{color:var(--low);opacity:1}
.tell button{flex:none;width:48px;height:48px;display:grid;place-items:center;border-radius:50%;background:var(--fill);color:var(--low);transition:background-color .2s,color .2s}.tell button svg{width:22px;height:22px}
.tell input:not(:placeholder-shown)+button{background:var(--ink);color:var(--floor)}
.waits{position:absolute;left:12px;top:0;bottom:0;display:flex;align-items:center;gap:10px;pointer-events:none}.waits[hidden]{display:none}
.three{display:flex;align-items:center;gap:5px;width:30px;height:24px}.three i{width:7px;height:7px;border-radius:50%;background:currentColor;opacity:.28;animation:dot 1.4s ease-in-out infinite}.three i:nth-child(2){animation-delay:180ms}.three i:nth-child(3){animation-delay:360ms}
@keyframes dot{30%{opacity:.95}60%,100%{opacity:.28}}@media(prefers-reduced-motion:reduce){.three i{animation:none}}
.tell[data-on]:not(:focus-within) input::placeholder{color:transparent}.tell:focus-within .waits,.tell:has(input:not(:placeholder-shown)) .waits{display:none}
/* Less height, and it gives way in steps: the hand small beside the words, then those and the line, then the line alone, then that line over the picture. */
html:is([data-fit='1'],[data-fit='2'],[data-fit='3'],[data-fit='4']) .said,html:is([data-fit='3'],[data-fit='4']) .name{-webkit-line-clamp:1}
html:is([data-fit='1'],[data-fit='2']) #under{grid-template-columns:minmax(0,1fr) auto}html:is([data-fit='1'],[data-fit='2']) #under>:not(.chg,.hand){grid-column:1/-1}
html:is([data-fit='1'],[data-fit='2']) .chg{margin-right:0!important}
html:is([data-fit='1'],[data-fit='2']) .hand{width:88px;height:44px;margin-right:16px}
html:is([data-fit='1'],[data-fit='2']) .cline{position:absolute;inset:0;padding:0;overflow:visible}
html:is([data-fit='1'],[data-fit='2']) .pile{padding:0}html:is([data-fit='1'],[data-fit='2']) .pile *{position:absolute;opacity:0;pointer-events:none}
html[data-fit='2'] #under{gap:8px;padding:12px 0}html[data-fit='2'] .sets{display:none}
html[data-fit='3'] #under{padding:12px 0}html[data-fit='3'] #under>:not(.tell,.strip){display:none}html[data-fit='3'] #under>.tell{margin-top:0}
html[data-fit='4']:not([data-tell]) #under{display:none}html:is([data-fit='4'],[data-mode=fullscreen]) #under{position:absolute;z-index:3;inset:auto 0 0;padding:8px 0;border-radius:24px;background:var(--floor)}html:is([data-fit='4'],[data-mode=fullscreen]:not([data-word])) #under>:not(.tell,.strip){display:none}
html[data-mode=fullscreen] #under{left:var(--left,0px);right:var(--right,0px);padding-bottom:calc(8px + var(--b));border-radius:24px 24px 0 0}html[data-mode=fullscreen][data-word] #under{padding-top:16px}html[data-mode=fullscreen] .hand{display:none}
html[data-fit='4'] #say{left:128px;bottom:14px;padding:0 16px}html[data-held] #stage>#go{width:52px}html[data-held] #stage>#go span,html:not([data-held]) #stage>#go svg{display:none}
/* Paused where no line stands under the work, the word for the next change stands beside the way to tiffin. */
html[data-held] #say{left:auto;right:calc(76px + var(--right,0px));bottom:calc(14px + var(--b,0px));padding:0 20px}
#say .face{width:24px;height:24px}#say[data-word]::after{content:"";position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;background:#f0a63c}
/* A work put up with nobody signed in is kept from here, playing or not; kept since, and not here any more, there is the way to it alone. */
html[data-save] #stage>#go{width:104px!important}html[data-save] #stage>#go span{display:inline!important}html[data-save] #go svg,html[data-kept] :is(#stage,#under){display:none!important}html[data-save] #top #go{padding:0 20px}html[data-kept] #top{border-radius:24px}
/* An app with no room beside the chat: the work, its name and the line. */
html[data-inn] .chg:not([data-asks]),html[data-inn] .hand{display:none}
${LINE_CSS}@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}
</style></head><body><header id="top" hidden></header><main id="stage" hidden><img id="still" alt="" hidden><button id="enter" type="button"></button><div id="shut" hidden role="status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>Only its maker can open this page.</span></div></main><div id="under" hidden></div>
<script>${CARD_GLASS}</script>
<script>
(function () {
  var root = document.documentElement, top_ = document.getElementById('top'), stage = document.getElementById('stage'), under = document.getElementById('under'), still = document.getElementById('still'), way = document.getElementById('enter'), shut = document.getElementById('shut');
  var host = window.parent, next = 1, waiting = {}, ready = false, mode = 'inline', offers = [], most = 0, fixed = false, asked = 0;
  var home = null, id = null, page = null, frame = null, inside = false, paused = false, timer = 0, until = 0, asking = null, more = false, others = null, came = null;
  var over = null, step = null, steps = [], theirs = {}, spins = {}, stands = {}, goes = 0, form = null;
${HOST}  /**
   * It asks for the height it wants, never more than it is given, and what stands under the work gives way until it fits. Played in the
   * message, the work has the height: under it stands the line alone, and what waits for their word.
   */
  function fit() {
    var asks = function (yes) { root.toggleAttribute('data-held', yes && inside && paused && !over); };
    if (mode === 'fullscreen') { root.removeAttribute('data-fit'); asks(true); glass.draw(); return; }
    var w = Math.max(1, Math.round(innerWidth || 390)), room = fixed ? innerHeight : most, plays = inside && !over, pic = over ? 560 : plays ? 600 : root.hasAttribute('data-kept') ? 0 : Math.min(w, 480), h = 1;
    if (id) for (var k = !plays ? 0 : line.hidden ? 4 : under.querySelector('.two,.way') ? 1 : 3, least = [240, 200, 200, plays ? 180 : 120, 0]; k < 5; k++) {
      if (k === 3 && line.hidden) continue;
      root.setAttribute('data-fit', k); var u = top_.offsetHeight + (k === 4 ? 0 : under.offsetHeight); h = pic + u;
      if (!room || h <= room) break;
      if (room - u >= least[k]) { h = room; break; }
    }
    asks(root.getAttribute('data-fit') === '4');
    root.style.setProperty('--tall', h + 'px'); hold(); glass.draw();
    if (fixed || h === asked) return;
    if (ai() && ai().notifyIntrinsicHeight) ai().notifyIntrinsicHeight(h);
    if (ready) { asked = h; send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { width: w, height: h } }); }
  }
${ASK}  /** Whether the app has room beside the chat; one that has not said so is not offered it. */
  function roomy() { return offers.indexOf('fullscreen') >= 0 || !!(ai() && ai().requestDisplayMode); }
  /** Where the card stands now. Beside the chat it is in the person's hands; back in the message, the chat's drags are its own again. */
  function stand(m) {
    if ((m !== 'inline' && m !== 'fullscreen') || m === mode) return;
    mode = m; root.setAttribute('data-mode', m);
    if (m === 'inline') leave(); else enter();
    fit(); edges();
  }
${DRAW}  function fills(d) { var s = mark(d); s.setAttribute('fill', 'currentColor'); s.setAttribute('stroke', 'none'); return s; }
  function bold(d, w) { var s = mark(d); s.setAttribute('stroke-width', w); return s; }
  var bar = el('div'), playB = press('what on-glass', 'Play', '', function () { if (!inside) into(); else { paused = !paused; begun(); draw(); } });
  var goB = press('', 'Open in tiffin', el('span', '', 'Open in tiffin'), function () { goOut(address()).catch(function () {}); }), backB = press('on-glass', 'Back', bold('M14.5 5l-7 7 7 7', 2), back), sayB = press('on-glass', 'Change', '', function () { root.setAttribute('data-tell', ''); field.focus(); });
  bar.id = 'bar'; goB.id = 'go'; backB.id = 'back'; sayB.id = 'say'; goB.append(mark('M8 16L17 7M9.5 7H17v7.5')); bar.append(playB); stage.append(bar, backB, sayB);
  var glass = tiffinGlass(stage, function () { return Array.prototype.filter.call(stage.querySelectorAll('.on-glass'), function (b) { return b.offsetWidth; }); }, function () { var t = root.getAttribute('data-theme'); return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches; }, function (b, d) { b.toggleAttribute('data-dark', d); });
${STAGE}${FOOT}${LINE}  /** Where the way out leads: the work in tiffin, known from its name alone before it has come; one nobody has yet, to where it is kept. */
  function address() { return page ? page.keep || page.url : at0; }
  /** One button: on the first line at rest, on the work while it is in the person's hands. */
  function goStands() { var to = inside ? stage : top_; if (goB.parentNode === to) return; goB.className = inside ? 'on-glass' : ''; goB.removeAttribute('data-dark'); to.append(goB); }
  /** Someone else's work, come to from the line, plays as the Lounge gives it to anyone. */
  function load(of) { var n = theirs[of]; if (!n) return mine(of).then(function (p) { if (p && p.kept) return kept_(of, p); if (p && (p.same || typeof p.html === 'string')) { spins[of] = p.spins; standAt(of, p); } return p; }); return anyones(of, page.url).then(function (p) { return Object.assign(p, { title: n.title, said: n.words || n.changed || '', by: n.maker, picture: n.picture, url: new URL('/?p=' + of, page.url).href }); }); }
  /** A work put up with nobody signed in, and kept by somebody since: what plays here plays on, and the button is the way to it. */
  function kept_(of, p) {
    var had = page && page.id === of && page.html;
    if (!had) { page = { id: of, title: came0, url: p.url, mine: {}, stamp: '' }; root.setAttribute('data-kept', ''); }
    page.url = p.url; page.keep = ''; rest(); draw();
    if (!had) throw p; return { same: page.stamp };
  }
  /** The page is there. In the person's hands it plays; at rest it waits behind its picture, held a moment after its first frame, and one with no picture plays on. */
  var holds = 0;
  function begun() {
    if (inside) { still.hidden = true; edges(); }
    var on = inside ? !paused : still.hidden && !left;
    clearTimeout(holds);
    if (still.hidden) tell({ tiffin: 'still', on: !on }); else if (frame && frame.drew) holds = setTimeout(function () { if (!inside && !still.hidden) tell({ tiffin: 'still', on: true }); }, 600);
    tell({ tiffin: 'stage', on: on || still.hidden });
    if (rang !== id) return;
    glass.over(frame && frame.className === 'on' && still.hidden ? frame : null);
  }
  /** The box a work in their hands keeps its words and controls in, told to it as in the app: inside the phone's own edges, and under Back. */
  function edges() {
    if (!inside) return;
    var at = function (n) { return mode === 'fullscreen' ? Math.max(0, parseFloat(root.style.getPropertyValue('--' + n)) || 0) : 0; };
    tell({ tiffin: 'safe', top: at('top') + 66, right: at('right'), bottom: at('bottom'), left: at('left') });
  }
  /** Whether they have played this one and let it go: it stands as they left it. */
  var left = false;
  function poster(url) { if (inside || !url) { still.hidden = true; still.removeAttribute('src'); } else { still.hidden = false; still.src = url; } glass.picture(url || ''); }
  still.onerror = function () { still.hidden = true; glass.picture(''); if (frame && frame.className === 'on') begun(); };

  /** Where a work of theirs that goes to the Lounge by itself stands, and until when. */
  function standAt(of, o) {
    // Asked again and the same, it stands as it is drawn: what a press has said of it stays.
    var was = stands[of], at = o.lounge === 'goes' ? Date.now() + (o.left || 0) : 0; if (was && was.lounge === o.lounge && Math.abs(was.at - at) < 3000) at = was.at;
    stands[of] = o.lounge ? { lounge: o.lounge, left: o.lounge === 'rest' ? o.left || 0 : 0, at: at, kinds: o.kinds || [] } : null; clearTimeout(goes); if (o.lounge === 'goes') goes = setTimeout(function () { if (page && page.id === of) look(); }, (o.left || 0) + 5000);
  }
  /** One thing they can turn on or off, with what stands before it. */
  function row(name, label, on, does, small, first) {
    var t = el('span', '', label), b = press('set', label, t, does); b.id = name; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on));
    if (small) t.append(el('small', '', small)); if (first) b.prepend(first); b.append(el('i')); return b;
  }
  function again(name) { draw(); var n = document.getElementById(name); if (n) n.focus({ preventScroll: true }); }
  /** Its place in the Lounge, one button as in the app (web/src/stands.ts): a new one goes by itself unless it is held, and the ring fills until it does. */
  function loungeRow() {
    var of = page.id, s = !theirs[of] && stands[of]; if (!s) return null;
    var st = s.lounge === 'asks' || s.lounge === 'out' ? 'held' : s.lounge === 'waits' ? 'goes' : s.lounge, w = WORDS[st], left = Math.max(0, Math.min(TEN, s.left)), timed = s.lounge === 'goes';
    if (timed) left = Math.max(0, Math.min(TEN, s.at - Date.now()));
    var more = function () { return timed ? 'in ' + Math.max(1, Math.ceil((s.at - Date.now()) / 60000)) + ' min' : s.lounge === 'asks' ? s.kinds.slice(0, 3).map(function (k, i) { return i ? SEEN[k][0].toLowerCase() + SEEN[k].slice(1) : SEEN[k]; }).join(', ') : ''; };
    var ring = mark(''), b = el('button', 'whr'), words = el('span', 'ww'), one = el('span', '', ''), two = el('span', '', st === 'in' || st === 'held' ? w[2] : ''), em = el('em', '', more()), armed = 0;
    ring.setAttribute('class', 'rg'); ring.setAttribute('data-st', st); if (st === 'goes' && !timed) ring.setAttribute('data-still', ''); ring.innerHTML = RING;
    ring.style.setProperty('--q', String(st === 'goes' && !timed ? 0 : st === 'goes' || st === 'rest' ? 1 - left / TEN : 1)); ring.style.setProperty('--dl', Math.round(left - TEN) + 'ms');
    one.append(el('b', '', w[0])); if (em.textContent) one.append(em); two.setAttribute('aria-hidden', 'true'); words.append(one, two); b.append(ring, words); b.type = 'button'; b.id = 'lounge'; b.setAttribute('data-st', st);
    var name = function () { b.setAttribute('aria-label', w[1] + (em.textContent ? (st === 'goes' ? ' ' : ', ') + em.textContent : '') + '. ' + w[2]); }; name();
    if (timed) b.again = function () { em.textContent = more(); name(); };
    b.onclick = function () {
      // In the Lounge, or held, it says first what it would do, and does it when pressed again.
      if (st === 'in' || st === 'held') {
        if (!armed) { armed = Date.now(); b.setAttribute('data-arm', ''); b.setAttribute('aria-label', w[2]); setTimeout(function () { armed = 0; b.removeAttribute('data-arm'); name(); }, ${ARM_MS}); return; }
        if (Date.now() - armed <= ${FIRST_MS}) return;
      }
      b.disabled = true;
      tool('page_action', st === 'rest' ? { page: of, lounge: true, by_itself: true } : { page: of, lounge: st === 'held' }).then(function (r) { var o = got(r); if (o && o.lounge) { standAt(of, o); spins[of] = o.spins; } again('lounge'); }, function () { again('lounge'); });
    };
    return b;
  }
  /** Whether others may make spin-offs of a page of theirs in the Lounge. */
  function spinRow() {
    var of = page.id, on = spins[of];
    if (typeof on !== 'boolean' || theirs[of]) return null;
    return row('spins', 'Spin-offs', on, function () {
      spins[of] = !on; again('spins');
      tool('page_action', { page: of, spins: !on }).then(function (r) { var o = got(r); if (!o || o.spins !== !on) { spins[of] = on; again('spins'); } }, function () { spins[of] = on; again('spins'); });
    });
  }
  var SEEN = ${JSON.stringify(SEEN)}, WORDS = ${JSON.stringify(WORDS)}, RING = ${JSON.stringify(RING)}, TEN = ${TEN};
  // The minutes it says go by themselves.
  setInterval(function () { var b = document.getElementById('lounge'); if (b && b.again) b.again(); }, 5000);
  function own() { return !theirs[page.id]; }
  function open() { return !!(theirs[page.id] && theirs[page.id].open); }
  function turnTo(n) { if (n.version === null) theirs[n.page_id] = n; id = n.page_id; look(); }
  /** A page made from this one that did not come leaves this one playing. */
  function none() { if (page) { id = page.id; return; } shut.hidden = false; way.hidden = under.hidden = top_.hidden = true; fit(); }

  /** What stands under the work: each part drawn again only as it changes, so what is held or typed stays. */
  var head = el('div', 'ch'), chg = el('div', 'chg'), sets = el('div', 'sets'), hand = el('div', 'hand'), strip = el('div', 'strip'), line = el('div', 'tell'), waits = el('span', 'waits'), field = el('input'), sendB = press('', 'Send', bold('M12 19V5m-6 6l6-6 6 6', 2), function () { speak(field.value); }), parts = {}, all = false;
  field.type = 'text'; field.dir = 'auto'; field.maxLength = 500; field.autocomplete = 'off'; field.enterKeyHint = 'send'; field.placeholder = ' ';
  strip.hidden = true; waits.setAttribute('role', 'img'); line.append(field, sendB, waits); under.append(chg, sets, hand, strip, line); top_.append(head, goB);
  function part(e, is, does) { is = JSON.stringify(is); if (parts[e.className] === is) return; parts[e.className] = is; does(); }
  function many(n) { return n > 999999 ? round(n / 1e6) + 'M' : n > 999 ? round(n / 1000) + 'K' : String(n); }
  function round(x) { return x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x); }
  function disc(a) { var i = face(a); i.setAttribute('data-ai', (a.name || '').toLowerCase().split(/[^a-z]/)[0]); return i; }
  function dots1() { var d = el('span', 'three'); d.append(el('i'), el('i'), el('i')); return d; }
  /** Their own versions, the latest last. */
  function versions() { return page.line && own() ? page.line.nodes.filter(function (n) { return n.page_id === page.id && n.version !== null && !n.gone; }).sort(function (a, b) { return a.version - b.version; }) : []; }
  function draw() {
    if (!id) return;
    var title = page ? page.title : came0 || '';
    root.toggleAttribute('data-in', inside); root.toggleAttribute('data-inn', ready && !roomy());
    var goes_ = page && page.keep ? 'Save' : 'Open in tiffin'; root.toggleAttribute('data-save', Boolean(page && page.keep)); goB.hidden = !address(); top_.hidden = !shut.hidden; goStands();
    if (goB.firstChild.textContent !== goes_) { goB.firstChild.textContent = goes_; goB.setAttribute('aria-label', goes_); }
    way.hidden = inside; way.setAttribute('aria-label', 'Play ' + title);
    var has = inside ? paused ? 'play' : 'pause' : '';
    part(playB, has, function () {
      if (has) playB.setAttribute('data-has', has); else playB.removeAttribute('data-has');
      playB.setAttribute('aria-label', has === 'pause' ? 'Pause' : 'Play');
      var go = fills('M7 4.6c0-1 1-1.6 1.9-1.1l11 6.9c.8.5.8 1.7 0 2.2l-11 6.9C8 20 7 19.4 7 18.4z'); playB.replaceChildren(has === 'pause' ? bold('M9 6v12M15 6v12', 2.4) : go, has ? '' : 'Play');
    });
    var s = document.getElementById('sound'); if (s) s.remove(); s = soundButton(); if (s) { s.className = 'on-glass'; playB.after(s); }
    under.hidden = !shut.hidden;
    var c = page && page.counts;
    part(head, [title, c && [c.likes, c.comments], page && page.took, roomy()], function () {
      var n = el('span', 'nums');
      if (c && c.likes) n.append(mark('M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.300a4.300 4.300 0 0 1 7.500 2.700C19.500 15.400 12 20 12 20z'), many(c.likes));
      if (c && c.comments) n.append(mark('M5.500 5h13a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 3.500V17h-1A1.500 1.500 0 0 1 4 15.500v-9A1.500 1.500 0 0 1 5.500 5z'), many(c.comments));
      if (page && page.took) { var t = el('span', 'long'); t.append(mark('M6.5 4h11M6.5 20h11M8 4v3.5c0 2 4 3 4 4.5s-4 2.5-4 4.5V20M16 4v3.5c0 2-4 3-4 4.5s4 2.5 4 4.5V20'), page.took); n.append(t); }
      head.replaceChildren(el('span', 'name', title), n);
    });
    if (page) footDraw();
    fit();
  }
  function footDraw() {
    if (!page) return;
    root.toggleAttribute('data-over', !!over);
    var f = footOf(), vs = versions(), now = was || page.version, at = vs.find(function (n) { return String(n.version) === String(now); }), pend = own() && f && f.change, held = f && !was && (f.change || f.is !== 'idle' && f.is !== 'done');
    var l = f && f.look && !was && (owed(f.look) || glance) ? f.look : null, lr = loungeRow(), sr = spinRow(), settled = lr && stands[page.id].lounge !== 'asks' && stands[page.id].lounge !== 'goes' && stands[page.id].lounge !== 'rest' && stands[page.id].lounge !== 'waits', rest = (settled ? 1 : 0) + (sr ? 1 : 0) + (page.line ? 1 : 0);
    var who1 = held && f.by ? f.by : was || !own() ? null : (f && f.by) || null, by = at && at.by && at.by !== 'person' ? at.by.replace('app:', '') : null;
    if (!who1 && own() && by) who1 = (f && f.ais.find(function (a) { return a.name === by; })) || { name: by, say: by };
    if (!own()) who1 = { name: '', say: page.by || theirs[page.id].maker || '?' };
    var text = kept ? 'Shown to everyone' : held && f.text && !(f.on && !f.on.said) ? f.text : was ? (at && (at.words || at.changed)) || (vs.length ? '' : 'Before') : page.said || (at && (at.words || at.changed)) || (f && f.text) || '';
    part(chg, [page.id, text, who1, f && [f.has, f.change, f.here, f.open, f.copy, f.before && f.before.at], was, kept, l, rest, all, vs.length, roomy()], function () {
      var kids = [];
      if (who1) { var i = disc(who1); if (held && f.has) i.setAttribute('data-has', f.has); kids.push(i); }
      var t = el('span', 'said', text); t.dir = 'auto'; t.setAttribute('role', 'status'); kids.push(t);
      if (l) kids.push(looked(l));
      var act1 = function (label, does) { var b = press('way', label, label, does); kids.push(b); return b; };
      if (held && !kept) {
        if (f.here) act1('Make it here', function () { said_(f.here); });
        else if (f.open) act1('Open ' + f.by.say, function () { goOut(f.open).catch(function () {}); });
        else if (f.copy) act1('Copy for ' + f.by.say, function (e) { var b = e.currentTarget; new Promise(function (ok) { ok(navigator.clipboard.writeText(f.copy)); }).then(function () { b.textContent = 'Copied'; }, function () { goOut(page.url).catch(function () {}); }); });
      }
      if (was) { if (pend) act1('Undo', function (e) { word('undo', e.currentTarget); }); act1('After', function () { flip(); }); }
      else if (pend && f.before && !vs.length) act1('Before', function () { flip(); });
      if (rest) { var d = press('dots', 'More', fills('M5 10.700a1.300 1.300 0 1 0 0 2.600a1.300 1.300 0 0 0 0-2.600zM12 10.700a1.300 1.300 0 1 0 0 2.600a1.300 1.300 0 0 0 0-2.600zM19 10.700a1.300 1.300 0 1 0 0 2.600a1.300 1.300 0 0 0 0-2.600z'), function () { all = !all; draw(); }); d.setAttribute('aria-expanded', String(all)); kids.push(d); }
      chg.replaceChildren.apply(chg, kids);
    });
    // Without room beside the chat this line stands only where it has something to press.
    chg.toggleAttribute('data-asks', Boolean(held || was || kept || l || rest)); chg.hidden = !text && !who1 && !chg.hasAttribute('data-asks');
    part(sets, [page.id, pend, kept, was, stands[page.id], spins[page.id], all, Boolean(page.line)], function () {
      var kids = [];
      if ((pend && !was) || kept) {
        var two = el('div', 'two'), one = function (label, on, does) { var b = el('button', '', label); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); if (does) b.onclick = does; two.append(b); };
        two.setAttribute('role', 'radiogroup'); two.setAttribute('aria-label', 'Who sees this change'); two.style.justifySelf = 'start';
        one('Only you', !kept); one('Everyone', Boolean(kept), kept ? null : function (e) { word('keep', e.currentTarget); }); kids.push(two);
      }
      if (lr && (!settled || all)) kids.push(lr);
      if (all && sr) kids.push(sr);
      if (all && page.line) { var w = press('set', 'Versions and spin-offs', el('span', '', 'Versions and spin-offs'), function () { if (over) closeLine(); else { if (roomy()) room('fullscreen'); openLine(); draw(); } }); w.id = 'way'; w.append(mark('M9.500 5l7 7-7 7')); kids.push(w); }
      sets.replaceChildren.apply(sets, kids);
    });
    sets.hidden = !sets.children.length;
    handDraw(vs, now);
    // The line is there where a change can be said: on a page of theirs, or as a spin-off of one its maker lets them make.
    line.hidden = !f; if (!f) sayOut();
    // With nothing to say or press under the work, the card ends with it.
    var inn = root.hasAttribute('data-inn'); under.hidden = line.hidden && sets.hidden && (inn || hand.hidden) && (chg.hidden || inn && !chg.hasAttribute('data-asks'));
    var a = f && who(f), ask = own() ? 'Change something' : 'Spin it off';
    // The word on the work, where no line stands under it: with the face of the AI that has what they said, and marked where a change waits for theirs.
    var has = held && !pend && (f.is === 'waiting' || f.is === 'taken') && f.has !== 'unsent' ? f.by : null;
    part(sayB, [own(), has], function () { sayB.replaceChildren.apply(sayB, has ? [disc(has), dots1()] : [own() ? 'Change' : 'Spin-off']); });
    sayB.setAttribute('aria-label', has ? ask + ', with ' + has.say + ' now' : ask); sayB.hidden = !f; sayB.toggleAttribute('data-word', Boolean(pend && !was)); root.toggleAttribute('data-word', Boolean(pend || kept || was));
    field.placeholder = a && !a.here ? ask + ' with ' + a.say : ask; field.setAttribute('aria-label', field.placeholder);
    // Its face and three dots stand where the words go for as long as it is at it; pressed, the line is theirs to write in.
    var works = f && !was && f.on && f.by ? f.by : null;
    part(waits, [works], function () { waits.replaceChildren.apply(waits, works ? [disc(works), dots1()] : []); if (works) waits.setAttribute('aria-label', works.say + ' is on it'); });
    waits.hidden = !works; line.toggleAttribute('data-on', Boolean(works));
    if (form && f) stripDraw(f);
    if (root.hasAttribute('data-fit')) fit();
  }
  /** Each a little smaller than the one after it, as they lie in Mine. */
  function handDraw(vs, now) {
    vs = vs.slice(-10); hand.hidden = vs.length < 2; if (hand.hidden) return;
    var c = page.counts || {}, at = c.at || {}, n = Math.max(page.version || 0, vs[vs.length - 1].version);
    part(hand, [page.id, vs.map(function (v) { return [v.version, v.picture]; }), at, c.spun, n], function () {
      var cl = el('div', 'cline'), pile = press('pile', 'Versions', el('b', '', n + ' versions'), openHand);
      if (c.spun) pile.append(el('span', '', many(c.spun) + (c.spun === 1 ? ' spin-off' : ' spin-offs')));
      vs.forEach(function (v, i) {
        var h = Math.round(40 + 44 * i / (vs.length - 1)), b = press('', 'Version ' + v.version, '', function () { if (cl.hasAttribute('data-shut')) openHand(); else turn(v); });
        b.style.width = Math.round(h * .8) + 'px'; b.style.height = h + 'px'; b.setAttribute('data-v', v.version); if (v.picture) b.style.setProperty('--pic', 'url("' + v.picture + '")');
        if (at[v.version]) { var e = el('em'); e.append(mark('M6 4.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5zM18 4.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5zM12 15.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5zM8.500 7h7M7.300 9.200l3.500 6.600M16.700 9.200l-3.500 6.600'), many(at[v.version])); b.append(e); }
        cl.append(b);
      });
      cl.setAttribute('data-shut', ''); hand.replaceChildren(cl, pile);
      cl.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && (e.deltaY > 0 ? cl.scrollLeft < cl.scrollWidth - cl.clientWidth - 1 : cl.scrollLeft > 0)) { e.preventDefault(); cl.scrollLeft += e.deltaY; } }, { passive: false });
    });
    hand.querySelectorAll('[data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === String(now))); });
    hold();
  }
  /** The five latest lie as a hand of cards held in one place; the fewer, the wider. */
  function hold() {
    var cl = hand.querySelector('.cline'); if (!cl || !cl.hasAttribute('data-shut') || hand.hidden || !cl.offsetWidth) return;
    var bs = Array.prototype.slice.call(cl.children), z = bs[bs.length - 1], small = Number(root.getAttribute('data-fit')) > 0 ? .52 : 1, W = z.offsetWidth * small, H = z.offsetHeight * small, A = ([0, 0, 9, 7, 5.6][Math.min(5, bs.length)] || 4.6) * 1.5;
    cl.scrollLeft = 9999;
    bs.forEach(function (e, i) {
      var d = Math.min(4, bs.length - 1 - i), k = 1 - d * .03, r = H * .8 * k, q = A * d * Math.PI / 180;
      e.style.opacity = bs.length - 1 - i > 4 ? 0 : 1; e.tabIndex = -1;
      e.style.transform = 'translate(' + (cl.scrollLeft + (small < 1 ? 4 : 18) + W / 2 + r * Math.sin(q) - e.offsetLeft - e.offsetWidth / 2) + 'px,' + ((small < 1 ? 0 : z.offsetTop) + H * 1.3 - r * Math.cos(q) - e.offsetTop - e.offsetHeight / 2) + 'px) rotate(' + A * d + 'deg) scale(' + W / e.offsetWidth * k + ')';
    });
  }
  /** Where the hand is small there is no room for the line: the whole of it opens beside the chat. */
  function openHand() {
    if (Number(root.getAttribute('data-fit')) > 0) { room('fullscreen'); openLine(); draw(); return; }
    var cl = hand.querySelector('.cline'), pile = hand.querySelector('.pile'), bs = Array.prototype.slice.call(cl.children);
    cl.removeAttribute('data-shut'); pile.setAttribute('data-off', ''); pile.inert = true;
    bs.forEach(function (e, i) { e.tabIndex = 0; e.style.transitionDelay = (bs.length - 1 - i) * 12 + 'ms'; e.style.transform = e.style.opacity = ''; setTimeout(function () { e.style.transitionDelay = ''; }, 1000); });
    bs[bs.length - 1].focus({ preventScroll: true });
  }
  /** One of their versions, on the card and as what plays there. */
  function turn(v) {
    var same = String(v.version) === String(page.version);
    if (same ? !was : String(was) === String(v.version)) return;
    left = false; if (v.picture) poster(v.picture);
    if (same) flip(); else flip(v.version);
  }

  /** The line under the work, taken up: over it the AIs it can go to and what can be said in one press. */
  function sayIn() { field.focus({ preventScroll: true }); }
  function sayOut() { field.value = (page && drafts[page.id]) || ''; if (!form) return; form = null; strip.hidden = true; root.removeAttribute('data-tell'); if (document.activeElement === field) field.blur(); fit(); }
  field.onfocus = function () { if (!page || form) return; form = line; if (!field.value) field.value = drafts[page.id] || ''; strip.drawn = ''; stripDraw(footOf()); fit(); };
  field.onblur = function () { setTimeout(function () { if (form && !under.contains(document.activeElement) && document.hasFocus()) sayOut(); }, 0); };
  field.oninput = function () { if (page) drafts[page.id] = field.value; };
  sendB.onmousedown = function (e) { e.preventDefault(); };
  function stripDraw(f) {
    if (!f) return;
    var a = who(f), is = JSON.stringify([a, f.ais, f.fixes]); if (strip.drawn === is) return; strip.drawn = is;
    var stay = function (b) { b.onmousedown = function (e) { e.preventDefault(); }; return b; }, chip = function (w, does) { return stay(press('chip', w, el('span', '', w), does)); };
    // What this one noticed itself, then what the look found, three in all.
    var of = page.id, saw = a && a.noticed, offers = (saw ? [saw] : []).concat((f.fixes || []).filter(function (w) { return w !== saw; })).slice(0, 3), away = saw && chip('Hide', function () { act(of, { hide: a.name }).then(function (o) { if (o && o.foot !== undefined && page && page.id === of) footNow(o.foot); }); });
    if (away) away.setAttribute('aria-label', 'Hide what ' + a.say + ' noticed');
    strip.replaceChildren.apply(strip, (f.ais.length > 1 ? f.ais.map(function (x) { var b = stay(press('ai', x.say + ', ' + (x.has === 'on' ? 'on it' : x.has ? 'asked' : x.hears ? 'hears you' : 'waits to be opened'), disc(x), function () { to = x.name; footDraw(); })); b.setAttribute('aria-pressed', String(x === a)); return b; }) : []).concat(offers.map(function (w) { return chip(w, function () { speak(w); }); }), away ? [away] : []));
    strip.hidden = !strip.children.length;
  }
  function tellOf(text) { strip.replaceChildren(el('output', 'tells', text)); strip.drawn = 'told'; strip.hidden = false; fit(); }

  /** What is watched, for the agent: said again at each change, the last word standing. */
  function now() {
    var at = page.id + (page.version ? '@' + page.version : '');
    if (!inside) return over ? 'The person is looking at the line of ' + at + ', at ' + step.handle + '.' : 'The person has stopped watching ' + at + '.';
    if (page.draft) return 'The person is watching ' + at + ', the work you put up for them. What they say next is most likely about it: publish_page with ask ' + codes[page.id] + ' and the whole new html changes it, and the change comes up where they are watching.';
    return 'The person is watching ' + at + (own() ? ', a page of their own.' : ', a work in the Lounge.') + atLine() + ' What they say next is most likely about it: what they would change, keep, or bring together with another. '
      + (own() ? 'update_page changes it, and the change comes up where they are watching: theirs alone until they press Everyone on it there or in tiffin. ' : '')
      + (own() || open() ? 'publish_page with made_from ' + (over && step.open ? step.handle : at) + ' makes another from it, which comes up there too, and leaves this one as it is.' : "A page of their own that carries what they said is yours to make, from this one's idea.");
  }
  function aware() { if (ready) call('ui/update-model-context', { content: [{ type: 'text', text: now() }] }).catch(function () {}); }
  function enter() {
    if (inside || !page) return;
    if (others) others.postMessage(1);
    inside = true; paused = left = false;
    if (frame && frame.className === 'on') begun();
    tell({ tiffin: 'inside', on: true });
    keep(); draw(); aware();
  }
  function leave() {
    if (!inside) return;
    closeLine(); inside = false; left = true; rest(); sound(false);
    tell({ tiffin: 'inside', on: false }); begun();
    draw(); footNow(page.foot); aware();
    if (id !== home) { id = home; left = false; look(); }
  }
  function into() { room('fullscreen'); enter(); if (frame) frame.focus(); }
  function back() { if (over) { closeLine(); draw(); return; } if (mode === 'fullscreen') room('inline'); leave(); way.focus({ preventScroll: true }); }
  way.onclick = into;

  function shown(again) {
    if (!inside) { left = false; poster(page.picture); }
    draw();
    if (again && inside) { keep(); aware(); }
    if (!again && mode === 'fullscreen') enter();
  }
  var came0 = '', at0 = '';
  function show(o) {
    if (!o || typeof o.page !== 'string' || o.page === home) return;
    home = id = o.page; came0 = o.title || ''; if (o.ask && /^\\w{4}-\\w{4}-\\w{4}$/.test(o.ask)) codes[id] = o.ask; at0 = codes[id] ? '' : root.getAttribute('data-at') + '/?p=' + encodeURIComponent(id); stage.hidden = false; draw();
    if (came) came.postMessage({ page: id, title: o.title, from: o.made_from });
    if (ready || (ai() && ai().callTool)) look();
  }
  addEventListener('resize', function () { if (over) { lineMap(); lineAt(step); } if (id) fit(); });
  addEventListener('keydown', function (e) { if (!sayKey(e) && !lineKey(e) && inside && e.key === 'Escape') { e.preventDefault(); back(); } });
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (frame && e.source === frame.contentWindow) {
      if (m.tiffin === 'key') { if (m.key === 'Escape') { if (form) sayOut(); else if (inside) back(); } } else asks(m);
      return;
    }
    if (e.source !== host) return;
    if (m.method === 'ui/notifications/tool-result') { if (m.params && !m.params.isError) show(m.params.structuredContent); return; }
    if (m.method === 'ui/notifications/host-context-changed') { around(m.params); return; }
    if (m.method === 'ui/resource-teardown') { leave(); left = true; if (frame) begun(); }
    if (m.method === 'ui/resource-teardown' || m.method === 'ping') { if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, result: {} }); return; }
    if (m.id !== undefined && waiting[m.id]) { var w = waiting[m.id]; delete waiting[m.id]; w(m); }
  });
  function around(c) {
    if (!c) return;
    theme(c.theme); insets(c.safeAreaInsets);
    if (Array.isArray(c.availableDisplayModes)) offers = c.availableDisplayModes;
    var d = c.containerDimensions || {};
    if (typeof d.height === 'number' && c.displayMode !== 'fullscreen') { fixed = true; root.setAttribute('data-fill', ''); }
    if (typeof d.maxHeight === 'number') most = Math.round(d.maxHeight);
    stand(c.displayMode);
    if (id) draw();
  }
  // One work is in the person's hands at a time in a chat, and a card that has just come says which page it is of, and what that was made from.
  try {
    others = new BroadcastChannel('tiffin-playing'); others.onmessage = function (e) { sound(false); if (e.data !== 'sound' && inside) { if (mode === 'fullscreen') room('inline'); leave(); } };
    came = new BroadcastChannel('tiffin-came'); came.onmessage = function (e) {
      var d = e.data;
      // A change to this page comes up in every card of it; what was made from it, in the one they watch.
      if (d && page && d.page === id) look();
      else if (inside && d && Array.isArray(d.from) && d.from.indexOf(id) >= 0) { id = d.page; look(); }
    };
  } catch (e) { others = came = null; }
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin page', version: '5' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }).then(function (r) {
    ready = true;
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    around(r && r.hostContext);
    fit();
    if (id && !page) look();
  }, function () {});
  if (ai()) {
    var read = function () { theme(ai().theme); if (typeof ai().maxHeight === 'number') most = ai().maxHeight; insets(ai().safeArea && ai().safeArea.insets); stand(ai().displayMode); show(ai().toolOutput); };
    addEventListener('openai:set_globals', read); read();
  }
})();
</script></body></html>`;

/** The card as each app reads it (resources/list, resources/read): the page fetches its files from tiffin, and the play floor written into it narrows what it may reach. */
export function cards(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[] {
  const d = domains(origin), ui = { csp: { connectDomains: [origin], resourceDomains: d }, prefersBorder: false }, text = typed(CARD, origin).replace('<html>', `<html data-at="${origin}">`);
  const meta = { 'openai/widgetDescription': 'The page itself, playing in the message for the person who made it.', 'openai/widgetPrefersBorder': false, 'openai/widgetCSP': { connect_domains: [origin], resource_domains: d, redirect_domains: [origin] }, ui };
  return [
    ...[CARD_URI, ...WAS.card].map((uri) => ({ uri, mimeType: 'text/html+skybridge', text, _meta: meta })),
    ...[APP_URI, ...WAS.app].map((uri) => ({ uri, mimeType: APP_MIME, text, _meta: { ui } })),
  ];
}

/** How a page of theirs stands towards the Lounge, said again each time it is asked for: `spins`, whether others may make spin-offs of it, where it is there or on its way. */
export interface Door extends Stands { spins?: boolean; /** What stands at its foot, in a chat (foot.ts). */ foot?: Foot }
/** What the Lounge counts of a page of theirs: hearts, what people said, views, and every spin-off of it that is in the Lounge; `spun`, the works that came of it and of those in turn, and `at` how many by version. */
export interface Counts { likes: number; comments: number; views: number; spin_offs: number; spun: number; at: Record<number, number> }
/** What the person can press on the card here, by the words they read: Everyone (applies the change that waits), Change (say what to change), Spin-off (whether others may make one), and where it stands to the Lounge. */
export interface Controls { /** The name of the change that waits for their word: Everyone applies it publicly. */ show_everyone?: string; /** The foot's Change it is here: say what to change to an AI. */ change?: true; /** Whether others may make spin-offs of it; absent where it neither is in the Lounge nor on its way. */ spin_off?: boolean; /** Where it stands to the Lounge: in it, waiting for its check, going by itself, held on its way, or not going. */ to_the_lounge?: 'in' | 'rest' | 'waits' | 'goes' | 'asks' | 'out' }
export interface Opened extends Door { /** What it took to make, as its maker says it (src/page/build.ts), and how long of it, as it is read. */ build_meta?: Build; took?: string; title: string; url: string; html: string; data: unknown; mine: Record<string, unknown>; /** What this is, to be given back as `have`. */ stamp: string; version?: number; /** What was changed last, in the words it came with. */ said?: string; /** The line it stands in, where there is more to it than this. */ line?: Line; /** Its picture as it stands. */ picture?: string; /** Its counts, as the Lounge shows them; all the spin-offs, past the ones its line lists (`line.more`). */ counts?: Counts; /** The open source it stands on (opensource.ts), where it has any. */ open_source?: OpenSource[]; /** What the person can press here. */ controls?: Controls }
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
/** A page's counts, read beside the card's own; never one of the page's own views, as in the app (views.ts). */
const countsOf = async (env: { DB: D1Database; R2: R2Bucket }, id: string, person: string, place: string): Promise<Counts> => {
  const db = env.DB, ids = await idsOf(db, id);
  const [likes, views, said, made, came] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS n FROM marks WHERE page_id IN (?, ?) AND kind = 'like'").bind(...ids).first<{ n: number }>(),
    db.prepare('SELECT COUNT(*) AS n FROM (SELECT viewer, MIN(via) AS via FROM page_views WHERE page_id IN (?, ?) GROUP BY viewer, day)').bind(...ids).first<{ n: number }>(),
    db.prepare('SELECT COUNT(*) AS n FROM comments WHERE page_id IN (?, ?)').bind(...ids).first<{ n: number }>(),
    madeFrom(db, [id]), spunOf({ ...env, PLACE: place }, id, person),
  ]);
  return { likes: likes?.n ?? 0, comments: said?.n ?? 0, views: views?.n ?? 0, spin_offs: made.get(id) ?? 0, ...came };
};
/** Its picture at a version, by an address that needs no cookie. A change that waits has none. */
const pictureAt = async (env: LinkEnv, row: { id: string; link_gen: number }, version: number | null, origin: string): Promise<{ picture?: string }> => {
  const key = version === null ? null : await pictureKey(env, row, version);
  return key ? { picture: `${origin}/mcp/picture/${row.id}/${version}/${key}` } : {};
};
/** The controls the card offers for a page, as the words a person reads on it: Everyone, Change, Spin-off, To the Lounge. */
const controlsOf = (foot: Foot | null, spins: boolean | null, stands: Stands): Controls => ({
  ...(foot?.change ? { show_everyone: foot.change } : {}), ...(foot ? { change: true as const } : {}), ...(spins === null ? {} : { spin_off: spins }), ...(stands.lounge ? { to_the_lounge: stands.lounge } : {}),
});

/**
 * open_page: the page for the card, to its maker only. Anyone else, and a page that is not there, get the same nothing. As in
 * the app, its maker sees a change that waits for its look. `have` is the stamp of what the card shows: where that is still
 * the page, only the stamp comes back, and so it does when the change it showed has taken the page's place.
 */
export async function openPage(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, person: string, id: unknown, origin: string, place: string, have?: unknown, o: { chat?: Chat; /** Its counts too, where the page itself has not changed. */ n?: unknown; /** As it was: at a version, or at a change by its name (foot.ts `before`). */ was?: unknown } = {}): Promise<Opened | ({ same: string; counts?: Counts } & Door) | null> {
  const row = typeof id === 'string' && await ownRow(env.DB, id, person, place) ? await rowOf(env.DB, id, place) : null;
  if (!row) return null;
  if (o.was !== undefined) {
    const was = await asItWas(env, row, String(o.was)), at = origin + await filesAt(env, row) + (was?.path ?? ''), [played, mine] = was ? await Promise.all([playable(env, row.id, person, at, was.next, null, was.html), mineOf(env.DB, row.id, person)]) : [null, {}];
    return played && { title: row.title, url: `${origin}/?p=${row.id}`, html: withFloorCsp(away(played.html, at), origin, row.id), data: played.data, mine, stamp: '' };
  }
  const next = await shownOf(env.R2, row.id, await nextOf(env.DB, row.id), row.lounge_at !== null);
  const [had, of] = typeof have === 'string' ? have.split('.') : [], is = next ?? String(row.updated_at);
  const [spins, stands, foot] = await Promise.all([spinsAt(env.DB, row.id), standsOf(env.DB, row.id), o.chat ? footOf(env, person, row, place, o.chat) : null]), door: Door = { ...(spins === null ? {} : { spins }), ...stands, ...(foot ? { foot } : {}) };
  const n = async (): Promise<{ counts?: Counts }> => (o.n === true ? { counts: await countsOf(env, row.id, person, place) } : {});
  if (of === is) return { same: have as string, ...door, ...(await n()) };
  // The card's frame sends no cookie, so a private page asks for its files under its files key (src/page/link.ts).
  const at = origin + await filesAt(env, row) + (next ? `~n${next}/` : '');
  const played = await playable(env, row.id, person, at, next);
  if (!played) return null;
  const stamp = `${await sha(played.html.replaceAll(at, ''))}.${is}`;
  if (had && !next && of && !/^\d+$/.test(of) && stamp.startsWith(had + '.')) return { same: stamp, ...door, ...(await n()) };
  const [line, mine, last, counts, sources, build] = await Promise.all([chatLine(env, row.id, person, origin, place), mineOf(env.DB, row.id, person), next
    ? changeOf<{ title: string; message: string | null }>(env.R2, row.id, next).then((c) => c && { ...c, version: null })
    : env.DB.prepare('SELECT version, title, message FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1').bind(row.id).first<{ version: number; title: string; message: string | null }>(), countsOf(env, row.id, person, place), standsOn(env, row.id, next).then((l) => l ?? []), shownTerms(env.DB, row.id).then((t) => t.build)]);
  return { title: last?.title ?? row.title, url: `${origin}/?p=${row.id}`, html: withFloorCsp(away(played.html, at), origin, row.id), data: played.data, mine, stamp, ...(last?.version ? { version: last.version } : {}), ...(last?.message ? { said: last.message } : {}), ...(line ? { line } : {}), ...(await pictureAt(env, row, last?.version ?? null, origin)), counts, ...(sources.length ? { open_source: sources } : {}), ...(build ? { build_meta: build, ...(build.active_time_min === undefined ? {} : { took: timeOf(build.active_time_min) }) } : {}), controls: controlsOf(foot, spins, stands), ...door };
}

/** page_action: what its maker did on the page in the card, kept for them as the app keeps it. */
export async function pageAction(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, person: string, id: unknown, args: { set?: unknown; spins?: unknown; lounge?: unknown; /** With `lounge` true: held on its way, it goes on with what it had left. */ by_itself?: unknown } & Parameters<typeof onFoot>[3], place: string, chat?: Chat): Promise<{ mine: Record<string, unknown> } | { spins: boolean } | Door | Awaited<ReturnType<typeof onFoot>> | null> {
  const db = env.DB, row = typeof id === 'string' ? await ownRow(db, id, person, place) : null;
  if (!row) return null;
  if (chat && (args.keep !== undefined || args.undo !== undefined || args.ask !== undefined || args.hide !== undefined)) return onFoot(env, person, (await rowOf(db, row.id, place))!, args, place, chat);
  if (typeof args.spins === 'boolean') return (await allowRemix(db, person, row.id, args.spins)) ? { spins: args.spins } : null;
  // Only a work that was to go by itself, or was kept back, has its place in the Lounge on the card (byitself.ts).
  if (typeof args.lounge === 'boolean') {
    const on = args.lounge === true && args.by_itself === true, was = on ? {} : await standsOf(db, row.id), went = on ? await goesOn(env, row.id).then((left) => (left === null ? null : {})) : was.lounge ? await loungeWord(env, person, row.id, args.lounge, 'press') : null;
    if (!went || 'error' in went) return null;
    const [spins, stands] = await Promise.all([spinsAt(db, row.id), standsOf(db, row.id)]);
    return { ...(spins === null ? {} : { spins }), ...stands };
  }
  const out = await keepMine(db, row.id, person, args.set);
  return 'error' in out ? null : out;
}
