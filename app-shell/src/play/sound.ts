/*
 * A page's own sound on an iPhone (2026-12-21). An uploaded page that sounds with Web Audio was silent on the owner's
 * iPhone (Trafalgar, an AudioContext made on a Begin tap): iOS treats Web Audio as ambient, which the ring/silent switch
 * mutes, while <audio> and <video> play as media. tiffin's promise is that a page someone tapped to start sounds, as a
 * video app does, so the fix is the platform's and no page has to carry it.
 *
 * Put at the top of every played page (src/page/bundle.ts), ahead of its own scripts. It does nothing until the page
 * makes or resumes an AudioContext, so a page with no sound never takes over the person's music. Then:
 *   - it starts a looped silent <audio> (SILENT) in that same call, which is inside the page's tap: a playing media
 *     element moves the session to playback, and the page's Web Audio plays through it (the unmute-ios-audio trick).
 *     A context made without a tap starts the clip at the next one.
 *   - it tells the app {tiffin:'audio'}; the app sets navigator.audioSession.type = 'playback' for the whole page while
 *     this page is on stage (web/src/sound/session.ts). WebKit lets a frame set it only where the Microphone permission
 *     policy allows, and a played page's frame has none, so in the frame the same line is expected to do nothing.
 *   - the clip stops when the page leaves the stage or the screen, and starts again when it comes back.
 * The clip is never in the document, so the bridge's time (a playing <video>/<audio>) never counts it.
 */

/** 10 ms of silence, 8-bit mono at 8 kHz. */
export const SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

export const SOUND_CLIENT = `(function(w){
var used=false,el=null,armed=false,keys=["pointerdown","pointerup","touchend","click","keydown"];
function clip(){if(!el){el=w.document.createElement("audio");el.setAttribute("x-webkit-airplay","deny");el.setAttribute("playsinline","");el.disableRemotePlayback=true;el.loop=true;el.preload="auto";el.src=${JSON.stringify(SILENT)};}return el;}
function arm(on){if(armed===on)return;armed=on;for(var i=0;i<keys.length;i++)(on?w.addEventListener:w.removeEventListener).call(w,keys[i],go,true);}
function go(){if(!used||w.document.hidden||w.tiffinOnStage===false)return;var p;try{p=clip().play();}catch(e){arm(true);return;}if(p&&p.then)p.then(function(){arm(false);},function(){arm(true);});else arm(false);}
function stop(){if(el)el.pause();}
function tell(){try{if(w.navigator.audioSession)w.navigator.audioSession.type="playback";}catch(e){}try{w.parent.postMessage({tiffin:"audio"},"*");}catch(e){}}
function heard(){if(!used){used=true;tell();}go();}
function wrap(C){if(typeof C!=="function")return C;var S=class extends C{constructor(){super(...arguments);heard();}};try{Object.defineProperty(S,"name",{value:C.name});}catch(e){}var r=C.prototype.resume;if(typeof r==="function")C.prototype.resume=function(){heard();return r.apply(this,arguments);};return S;}
var A=w.AudioContext,K=w.webkitAudioContext,SA=wrap(A);if(A)w.AudioContext=SA;if(K)w.webkitAudioContext=K===A?SA:wrap(K);
w.addEventListener("tiffinstage",function(e){if(e.detail&&e.detail.on){if(used){tell();go();}}else stop();});
w.document.addEventListener("visibilitychange",function(){if(w.document.hidden)stop();else go();});
})(window);`;

const TAG = `<script>${SOUND_CLIENT}</script>`;

/** The page with SOUND_CLIENT at the top of its head (or right after <html>/doctype), so it runs before the page's own. */
export function withSound(html: string): string {
  const at = html.match(/<head\b[^>]*>/i) ?? html.match(/<html\b[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (at && at.index !== undefined) { const i = at.index + at[0].length; return html.slice(0, i) + TAG + html.slice(i); }
  return TAG + html;
}
