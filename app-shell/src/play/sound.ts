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
 *   - in an AI app's chat a page starts silent, and the card's one button gives it its sound (owner 12-28: "it should provide
 *     the mute button. Maybe that's as a default on"). The view says so by the name of the page's frame, there before the page's
 *     first line: tiffin-quiet, or tiffin-loud where their word stands already; then by {tiffin:'sound', on}. Silent is the
 *     platform's: what a page joins to a context's end goes through a gain that is shut, its media are muted, and what it speaks
 *     has no volume. The page itself runs on as it would, its clocks too, and reads the `muted` it set itself, so a switch of its
 *     own still works. The clip does not start, so a silent page never takes over the person's music. {tiffin:'sounds'} is said
 *     once, as the page first has something to be heard: only then is there a button. No such name: none of this.
 *   - in the app a work's frame is named tiffin-app and starts silent too: the app gives the one work on the screen its sound
 *     (web/src/sound/heard.ts), so no two are ever heard, and it goes on from the Lounge into the whole screen. It comes in and
 *     goes out over FADE, at equal power, so one that takes over from another is as loud all the way as either ({tiffin:'sound', on:false, ms}
 *     says how long the one that goes has), and a work that is held is stopped only after that (tiffinFade, asked by the bridge's silence).
 *     Told 'touch' for on, it sounds from the first touch in the work itself.
 *     {tiffin:'touch'}, posted as the person's finger or key is heard in the app, is their word for every work there: what the
 *     browser kept back may begin, and does as the work gets its sound. A film a browser stops as it is given its sound without that
 *     word plays on without it, until the next touch. Asked twice: a browser that plays the page in another process may hear of the
 *     touch a moment after the page does.
 *     {tiffin:'waits', on}: told to sound, it cannot yet, a browser holding it until a touch in the work itself (Web Audio in WebKit);
 *     the app's switch says so.
 *   - how loud it is, in the app: {tiffin:'volume', at}, 0 to 1, over what the page set itself and over its coming and going. Web Audio
 *     follows it through a gain of its own, after the one that lets it in and out, and media by their volume, so neither steps; what a
 *     page has wired into its own Web Audio is turned down there, once. iPhone keeps the volume of <audio> and <video> for its own
 *     buttons: {tiffin:'fixed', on} says that what sounds now is of that kind, and the app's control is then on and off.
 *   - while the person speaks to their agent (web/src/hearing.ts) every work is silent by the same means, on {tiffin:'hush', on}: its
 *     sound went into the microphone with their voice (owner 12-28: "the precision is really worse"). It plays on, picture and
 *     clocks, and is heard again as they finish, if it is the one to be heard; what it was speaking waits, and goes on.
 * The clip is never in the document, so the bridge's time (a playing <video>/<audio>) never counts it.
 */

/** 10 ms of silence, 8-bit mono at 8 kHz. */
export const SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

/** A work's sound, ms: it goes as another takes over, comes in, or goes as it is left alone; `clean`, and then it is stopped. */
export const FADE = { out: 120, in: 150, leave: 80, clean: 20 } as const;
/** Where it stands at `q` (0 to 1) of its way from `v`, all the way in or out: the two add up to one loudness (cos² + sin²). */
export const swell = (v: number, on: boolean, q: number): number => (on ? v + (1 - v) * Math.sin(q * Math.PI / 2) : v * Math.cos(q * Math.PI / 2));

export const SOUND_CLIENT = `(function(w){
var app=w.name==="tiffin-app",chat=app||/^tiffin-(quiet|loud)$/.test(w.name||""),quiet=app||w.name==="tiffin-quiet",said=false,used=false,el=null,armed=false,made=[],keys=["pointerdown","pointerup","touchend","click","keydown"];
var soon=false;if(app)for(var j=0;j<keys.length;j++)w.addEventListener(keys[j],function(){if(!soon)return;soon=false;quiet=false;level();if(used)tell();try{w.parent.postMessage({tiffin:"touched"},"*");}catch(e){}},true);
function clip(){if(!el){el=w.document.createElement("audio");el.setAttribute("x-webkit-airplay","deny");el.setAttribute("playsinline","");el.disableRemotePlayback=true;el.loop=true;el.preload="auto";el.src=${JSON.stringify(SILENT)};}return el;}
function arm(on){if(armed===on)return;armed=on;for(var i=0;i<keys.length;i++)(on?w.addEventListener:w.removeEventListener).call(w,keys[i],go,true);}
function off(){return w.document.hidden||(w.tiffinOnStage===false&&(!app||quiet));}
function go(){if(!used||quiet||off())return;var p;try{p=clip().play();}catch(e){arm(true);return;}if(p&&p.then)p.then(function(){arm(false);if(app)wake();},function(){arm(true);});else arm(false);}
function stop(){if(el)el.pause();}
function tell(){try{if(w.navigator.audioSession)w.navigator.audioSession.type="playback";}catch(e){}try{w.parent.postMessage({tiffin:"audio"},"*");}catch(e){}}
function heard(){if(!used){used=true;if(!quiet)tell();}go();}
function seen(c){if(c.state==="running")c.tiffinRan=true;}
function wake(){if(off())return;for(var i=0;i<made.length;i++){var c=made[i][0];seen(c);if(c.state!=="suspended"||c.tiffinRan||c.tiffinHeld)continue;try{var p=made[i][1].call(c);if(p&&p.catch)p.catch(function(){});}catch(e){}}}
function keep(c,r){if(typeof r!=="function")return;if(!made.length)for(var i=0;i<keys.length;i++)w.addEventListener(keys[i],wake,true);made.push([c,r]);seen(c);if(c.addEventListener)c.addEventListener("statechange",function(){seen(c);waits();});}
function wrap(C){if(typeof C!=="function")return C;var r=C.prototype.resume,q=C.prototype.suspend;var S=class extends C{constructor(){super(...arguments);heard();keep(this,r);}};try{Object.defineProperty(S,"name",{value:C.name});}catch(e){}if(typeof r==="function")C.prototype.resume=function(){this.tiffinHeld=false;heard();return r.apply(this,arguments);};if(typeof q==="function")C.prototype.suspend=function(){seen(this);this.tiffinHeld=true;return q.apply(this,arguments);};return S;}
var A=w.AudioContext,K=w.webkitAudioContext,SA=wrap(A);if(A)w.AudioContext=SA;if(K)w.webkitAudioContext=K===A?SA:wrap(K);
var M=w.HTMLMediaElement&&w.HTMLMediaElement.prototype,late=[],due=0;
function drop(m){late=late.filter(function(x){return x!==m;});}
function songs(){if(off())return;var all=late;late=[];w.document.querySelectorAll("audio[autoplay],video[autoplay]").forEach(function(m){if(!m.tiffinHeld&&!m.played.length&&all.indexOf(m)<0)all.push(m);});all.forEach(function(m){if(m.paused&&!m.muted)m.play().catch(function(){});});}
if(M){var MP=M.play,MQ=M.pause;
M.play=function(){var m=this,p=MP.apply(m,arguments);m.tiffinHeld=false;drop(m);return m===el||!p||!p.then?p:p.then(undefined,function(e){if(e&&e.name==="NotAllowedError"&&!m.tiffinHeld){late=late.filter(function(x){return x!==m&&(x.loop||m.loop);});late.push(m);}throw e;});};
M.pause=function(){this.tiffinHeld=true;drop(this);return MQ.apply(this,arguments);};
for(var n=0;n<keys.length;n++)w.addEventListener(keys[n],function(){w.clearTimeout(due);due=w.setTimeout(songs,120);},true);}
w.addEventListener("tiffinstage",function(e){if(e.detail&&e.detail.on){if(used&&!quiet){tell();go();}}else stop();});
w.document.addEventListener("visibilitychange",function(){if(w.document.hidden)stop();else go();});
var level=function(){},waits=function(){};
if(!chat)delete w.tiffinLater;
if(chat){
var later=(w.tiffinLater||w.setTimeout).bind(w);delete w.tiffinLater;
var outs=[],all=[],rests=false,hushed=false,full=quiet?0:1,run=0,was=quiet,takes=0,ats=[],vol=1,near=1,glides=false;
function shut(){return quiet||rests||hushed;}
function sounds(){if(!said){said=true;try{w.parent.postMessage({tiffin:"sounds"},"*");}catch(e){}}}
var N=w.AudioNode&&w.AudioNode.prototype;
if(N){var NC=N.connect,ND=N.disconnect,E=w.AudioDestinationNode,O=w.OfflineAudioContext;
var ends=function(x){return x instanceof E&&!(O&&x.context instanceof O);};
var out=function(c){if(!c.tiffinOut){var g=c.tiffinOut=c.createGain();g.gain.value=shut()?0:1;if(app){var a=c.createGain();a.gain.value=vol;ats.push(a);NC.call(g,a);NC.call(a,c.destination);}else NC.call(g,c.destination);outs.push(g);}sounds();return c.tiffinOut;};
N.connect=function(to){var of=this.mediaElement;if(of&&!of.tiffinWired){of.tiffinWired=true;if(of.tiffinMuted!==undefined)part(of);}if(!ends(to))return NC.apply(this,arguments);var a=[].slice.call(arguments);a[0]=out(to.context);NC.apply(this,a);return to;};
N.disconnect=function(to){var a=[].slice.call(arguments);if(ends(to)&&to.context.tiffinOut)a[0]=to.context.tiffinOut;return ND.apply(this,a);};}
if(M){var D=Object.getOwnPropertyDescriptor(M,"muted"),AP=Object.getOwnPropertyDescriptor(M,"autoplay"),PP=M.play;
var loud=function(m){if(m!==el&&!m.tiffinMuted&&(!m.paused||m.autoplay))sounds();};
var hush=function(m){if(m===el)return;if(m.tiffinMuted===undefined){m.tiffinMuted=D.get.call(m);m.tiffinVolume=VO.get.call(m);all.push(new WeakRef(m));}D.set.call(m,shut()||m.tiffinMuted);part(m);loud(m);};
var VO=Object.getOwnPropertyDescriptor(M,"volume"),has=function(m){return full*(m.tiffinWired?1:near);},part=function(m){var v=m.tiffinVolume*has(m);if(VO.get.call(m)!==v)VO.set.call(m,v);};
Object.defineProperty(M,"volume",{configurable:true,enumerable:true,get:function(){return this.tiffinMuted===undefined?VO.get.call(this):this.tiffinVolume;},set:function(v){if(this.tiffinMuted===undefined){VO.set.call(this,v);return;}VO.set.call(this,v);this.tiffinVolume=VO.get.call(this);if(has(this)!==1)VO.set.call(this,this.tiffinVolume*has(this));}});
Object.defineProperty(M,"muted",{configurable:true,enumerable:true,get:function(){return this.tiffinMuted===undefined?D.get.call(this):this.tiffinMuted;},set:function(v){if(this.tiffinMuted===undefined){D.set.call(this,v);return;}this.tiffinMuted=Boolean(v);D.set.call(this,shut()||this.tiffinMuted);loud(this);}});
Object.defineProperty(M,"autoplay",{configurable:true,enumerable:true,get:AP.get,set:function(v){AP.set.call(this,v);if(v)hush(this);}});
M.play=function(){hush(this);var p=PP.apply(this,arguments);loud(this);if(app)later(waits,300);return p;};
new MutationObserver(function(l){l.forEach(function(r){r.addedNodes.forEach(function(n){if(n instanceof w.HTMLMediaElement)hush(n);else if(n.querySelectorAll)n.querySelectorAll("audio,video").forEach(hush);});});}).observe(w.document,{childList:true,subtree:true});}
var V=w.SpeechSynthesis&&w.SpeechSynthesis.prototype;
if(V){var VS=V.speak;V.speak=function(u){if(u.tiffinVolume===undefined)u.tiffinVolume=u.volume;u.volume=shut()?0:u.tiffinVolume*vol;sounds();return VS.call(this,u);};}
function each(f){all=all.filter(function(r){var m=r.deref();if(m)f(m);return m;});}
function open(m){var ran=!m.paused&&D.get.call(m);D.set.call(m,m.tiffinMuted);if(app&&ran&&m.paused){D.set.call(m,true);PP.call(m).catch(function(){});}}
var swell=function(v,on,q){return on?v+(1-v)*Math.sin(q*Math.PI/2):v*Math.cos(q*Math.PI/2);};
level=function(ms){if(shut()===was)return;was=!was;var to=!was,from=full,n=++run,i=0,k=12;takes=ms=to?${FADE.in}:ms||${FADE.leave};
outs.forEach(function(g){var p=g.gain,t=g.context.currentTime,v=p.value,c=new Float32Array(33);for(var j=0;j<33;j++)c[j]=swell(v,to,j/32);p.cancelScheduledValues(t);try{p.setValueCurveAtTime(c,t,ms/1000);}catch(e){p.setTargetAtTime(to?1:0,t,ms/4000);}});
if(!M)return;if(to)each(open);
(function step(){if(n!==run)return;full=++i<k?swell(from,to,i/k):to?1:0;each(part);if(i<k)later(step,ms/k);else if(!to)each(function(m){D.set.call(m,true);});})();};
function loudness(v){vol=Math.max(0,Math.min(1,v));ats.forEach(function(a){var p=a.gain;try{p.setTargetAtTime(vol,a.context.currentTime,.025);}catch(e){p.value=vol;}});if(!M||glides)return;glides=true;
(function step(){near=Math.abs(vol-near)<.01?vol:near+(vol-near)*.4;each(part);if(near===vol)glides=false;else later(step,16);})();}
var keeps=false,asked=false,stuck=false;
function fixed(){if(!M)return;if(!asked){asked=true;var t=w.document.createElement("audio");VO.set.call(t,.5);later(function(){keeps=VO.get.call(t)!==.5;if(keeps)fixed();},60);return;}if(!keeps||quiet)return;
var on=false;if(!outs.length)each(function(m){if(!m.paused&&!m.tiffinMuted&&!m.tiffinWired)on=true;});if(on!==stuck){stuck=on;try{w.parent.postMessage({tiffin:"fixed",on:on},"*");}catch(e){}}}
if(app){var waited=false;waits=function(){if(quiet)return;fixed();var on=late.length>0,run=false;made.forEach(function(x){var c=x[0];if(c.state==="running")run=true;else if(c.state==="suspended"&&!c.tiffinRan&&!c.tiffinHeld)on=true;});
if(M&&!shut())each(function(m){if(m.paused||m.tiffinMuted)return;if(D.get.call(m))on=true;else run=true;});on=on&&!run;
if(on!==waited){waited=on;try{w.parent.postMessage({tiffin:"waits",on:on},"*");}catch(e){}}};
for(var k=0;k<keys.length;k++)w.addEventListener(keys[k],function(){later(waits,300);},true);}
w.tiffinFade=function(on){if(rests!==on){rests=on;level();}return (shut()?takes:0)+${FADE.clean};};
w.addEventListener("message",function(e){if(e.source!==w.parent||!e.data)return;
if(e.data.tiffin==="touch"&&app){if(w.document.hidden)return;if(M)w.document.querySelectorAll("audio,video").forEach(hush);if(M)each(function(m){var c=D.get.call(m);if(m.paused||c){D.set.call(m,!c);D.set.call(m,c);}});begin();later(begin,200);return;}
if(e.data.tiffin==="hush"){var h=e.data.on===true;if(h!==hushed){hushed=h;level();if(V)w.speechSynthesis[h?"pause":"resume"]();}return;}
if(e.data.tiffin==="volume"){if(app&&e.data.at>=0)loudness(e.data.at);return;}
if(e.data.tiffin!=="sound")return;soon=e.data.on==="touch";quiet=e.data.on!==true;level(e.data.ms>0&&e.data.ms<1000?e.data.ms:0);
if(quiet){stop();if(V)w.speechSynthesis.cancel();}else{if(used)tell();begin();if(app)later(begin,200);}});
function begin(){if(quiet||w.document.hidden)return;if(M&&app&&!shut())each(open);go();wake();songs();if(app)later(waits,400);}
}
})(window);`;

const TAG = `<script>${SOUND_CLIENT}</script>`;

/** The page with SOUND_CLIENT at the top of its head (or right after <html>/doctype), so it runs before the page's own. */
export function withSound(html: string): string {
  const at = html.match(/<head\b[^>]*>/i) ?? html.match(/<html\b[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (at && at.index !== undefined) { const i = at.index + at[0].length; return html.slice(0, i) + TAG + html.slice(i); }
  return TAG + html;
}
