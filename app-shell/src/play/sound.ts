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
 *   - sound is on from the person's first tap in the page (owner 12-23: "소리가 디폴트로 좀 켜져 있어야 되는데"): a context
 *     made without a tap, and never yet running, is resumed by it. One the page has suspended itself stays as it put it.
 *   - so is its own <audio> or <video> that a browser refused before a touch (owner 12-26: voice and background sound are on
 *     by default): one that says autoplay, or that its script asked to play. The page's own handlers of that tap go first, so
 *     a switch it has still switches. One it muted or paused stays so, and of the short ones asked for before the tap only
 *     the last begins, never all at once.
 * The clip is never in the document, so the bridge's time (a playing <video>/<audio>) never counts it.
 */

/** 10 ms of silence, 8-bit mono at 8 kHz. */
export const SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

export const SOUND_CLIENT = `(function(w){
var used=false,el=null,armed=false,made=[],keys=["pointerdown","pointerup","touchend","click","keydown"];
function clip(){if(!el){el=w.document.createElement("audio");el.setAttribute("x-webkit-airplay","deny");el.setAttribute("playsinline","");el.disableRemotePlayback=true;el.loop=true;el.preload="auto";el.src=${JSON.stringify(SILENT)};}return el;}
function arm(on){if(armed===on)return;armed=on;for(var i=0;i<keys.length;i++)(on?w.addEventListener:w.removeEventListener).call(w,keys[i],go,true);}
function go(){if(!used||w.document.hidden||w.tiffinOnStage===false)return;var p;try{p=clip().play();}catch(e){arm(true);return;}if(p&&p.then)p.then(function(){arm(false);},function(){arm(true);});else arm(false);}
function stop(){if(el)el.pause();}
function tell(){try{if(w.navigator.audioSession)w.navigator.audioSession.type="playback";}catch(e){}try{w.parent.postMessage({tiffin:"audio"},"*");}catch(e){}}
function heard(){if(!used){used=true;tell();}go();}
function seen(c){if(c.state==="running")c.tiffinRan=true;}
function wake(){if(w.document.hidden||w.tiffinOnStage===false)return;for(var i=0;i<made.length;i++){var c=made[i][0];seen(c);if(c.state!=="suspended"||c.tiffinRan||c.tiffinHeld)continue;try{var p=made[i][1].call(c);if(p&&p.catch)p.catch(function(){});}catch(e){}}}
function keep(c,r){if(typeof r!=="function")return;if(!made.length)for(var i=0;i<keys.length;i++)w.addEventListener(keys[i],wake,true);made.push([c,r]);seen(c);if(c.addEventListener)c.addEventListener("statechange",function(){seen(c);});}
function wrap(C){if(typeof C!=="function")return C;var r=C.prototype.resume,q=C.prototype.suspend;var S=class extends C{constructor(){super(...arguments);heard();keep(this,r);}};try{Object.defineProperty(S,"name",{value:C.name});}catch(e){}if(typeof r==="function")C.prototype.resume=function(){this.tiffinHeld=false;heard();return r.apply(this,arguments);};if(typeof q==="function")C.prototype.suspend=function(){seen(this);this.tiffinHeld=true;return q.apply(this,arguments);};return S;}
var A=w.AudioContext,K=w.webkitAudioContext,SA=wrap(A);if(A)w.AudioContext=SA;if(K)w.webkitAudioContext=K===A?SA:wrap(K);
var M=w.HTMLMediaElement&&w.HTMLMediaElement.prototype,late=[],due=0;
function drop(m){late=late.filter(function(x){return x!==m;});}
function songs(){if(w.document.hidden||w.tiffinOnStage===false)return;var all=late;late=[];w.document.querySelectorAll("audio[autoplay],video[autoplay]").forEach(function(m){if(!m.tiffinHeld&&!m.played.length&&all.indexOf(m)<0)all.push(m);});all.forEach(function(m){if(m.paused&&!m.muted)m.play().catch(function(){});});}
if(M){var MP=M.play,MQ=M.pause;
M.play=function(){var m=this,p=MP.apply(m,arguments);m.tiffinHeld=false;drop(m);return m===el||!p||!p.then?p:p.then(undefined,function(e){if(e&&e.name==="NotAllowedError"&&!m.tiffinHeld){late=late.filter(function(x){return x!==m&&(x.loop||m.loop);});late.push(m);}throw e;});};
M.pause=function(){this.tiffinHeld=true;drop(this);return MQ.apply(this,arguments);};
for(var n=0;n<keys.length;n++)w.addEventListener(keys[n],function(){w.clearTimeout(due);due=w.setTimeout(songs,120);},true);}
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
