/*
 * The zero-token oracle of the look: what a played page's own layout says is wrong on one phone screen,
 * with no model and no picture. It replaced a vision critic that read screenshots. Run in C-Side's Chromium by one eval
 * per face (the front at 6 s, the back at the end), on each screen the look plays (src/make/critic.ts VIEWPORTS).
 *
 * The floor is for defects, never for taste. What a page is free to do stays free: a front's words over a picture, type
 * that bleeds past a box on purpose (a box that scrolls, a ticker), a piece parked wholly off the screen. Each answer
 * is { kind, selector, px, css }: what, where, by how much, and the page's own CSS that makes it so.
 *
 * Blocking:
 * - TEXT_OVERLAP: two lines of words from different elements cross by 40% of the smaller. Echoes (the same words twice)
 *   and anything under a third of its opacity are not counted. Where one is a heading (h1, h2), 'px' starts
 *   "a heading crossed: ".
 * - OFF_SCREEN: words or a control part on and part off the screen's side, not inside a box that clips or scrolls it.
 * - TEXT_CLIPPED: a line of words a box of its own (overflow hidden) cuts part off, or ends in an ellipsis or a line
 *   clamp, or a number that was broken over two lines. A piece in motion is left alone.
 * - H_OVERFLOW: the page scrolls sideways.
 * - V_OVERFLOW: the page scrolls down: a page is one screen (src/make/maker.ts), and what is past it slides under the
 *   app's header, rail and foot. A box that scrolls its own column is free.
 * - IMG_BROKEN: a picture that did not load (naturalWidth 0).
 * - CANVAS_BLANK: an opaque canvas, 2D or WebGL, 120 by 120 or more that is one colour (all black, never drawn), one
 *   with no buffer, or the face's main canvas (its largest, over 40% of the screen) left see-through: nothing was drawn
 *   (staging 2026-12-16: a 3D page whose first frame threw showed only its CSS gradient); see-through is read again at
 *   the canvas's own pixels before it is said, since a 48 by 48 sample misses thin lines (staging 2026-12-21). Any other see-through canvas
 *   is a layer (grain, dust, a HUD over a scene) and is left alone. A scene that starts late is waited for first, as
 *   CANVAS_FLAT is (LATE_FRAMES). A WebGL canvas can be read because the look makes
 *   the page keep its buffer.
 * - CANVAS_SCALE: the main canvas's buffer under nine tenths of its box at the phone's pixel ratio (up to 2): the
 *   300 by 150 default stretched over the screen. 'px' starts "main canvas: ".
 * - CANVAS_FLAT: the main canvas drawn, but its centre one tone (luma deviation 6 or under): a bare gradient. Not where
 *   the page's own words, pictures or painted boxes cover a fifth of its centre: that canvas is their backdrop (staging
 *   12-17: a daily puzzle's tiles and words over a soft canvas glow were refused as a scene not drawn).
 * - EMPTY_SCREEN: the words and pictures on the face cover under 3% of the screen.
 * - IMG_CROPPED: a picture cut by cover so that under half of it shows (a wide photograph on a tall screen), unless the same
 *   picture is shown whole beside it.
 * - CHROME: a piece of the app's own chrome drawn by the page (src/make/boundary.ts): a bar fixed across the top, a close
 *   mark at the top right, a row of dots, arrows at both sides. Advice (decision D3).
 * - GLASS: a small blurred glass control, the app's own material: the page passes for tiffin. Never kept.
 * - LOW_CONTRAST: words over a picture (allowed) with under 3:1 against what the picture is behind them, where no
 *   layer of its own (a scrim, a card) sits between them and the picture and the words have no shadow or outline.

 *
 * How the words read, measured for the quiet return (src/make/polish.ts) and never blocking (past the cap of 12):
 * - WORD_BROKEN: two or more Korean words cut over two lines (원/본), where nothing keeps a word whole.
 * - TEXT_WALL: TEXT_WALL characters of words or more in one screen.
 * - LEANS_LEFT: on a phone, all of the page stands to the left beside an empty strip down its right side (src/make/lean.ts).
 *
 * What the person is sent to instead of the work (owner 12-21, Exploded View on an iPhone). Never kept:
 * - ELSEWHERE: words on top of the screen (a shadow root's included; the work laid out under a cover is not read) that
 *   send the person elsewhere (open this on a computer, desktop only, this device is not supported: ELSEWHERE_SAID), where
 *   what holds them (a shadow root's host, or their nearest fixed or absolute box) is on top at 12 of 21 points of the
 *   screen that are not a canvas, picture or clip: a note beside a work that plays is not one.
 *   The look plays a phone as an iPhone (critic.ts PHONE_UA), so a page that chooses by its user agent shows it this.
 */

import { CHROME } from './boundary.js';
import { LEAN } from './lean.js';

/** Characters of words on one screen past which the face reads as a wall of text (TEXT_WALL): 24 labeled pages, 12-21 (too much text: 512 to 635; rated 7/10: 390). */
export const TEXT_WALL = 480;

/**
 * Words that send a person elsewhere in place of the work, narrow on purpose: a guide's own "Open Settings on your Mac",
 * "shipped in Chrome 111" or "not yet supported in Safari" is a subject, not one. Read only from what is on top of the
 * screen, and only where what holds them covers the screen (GEOMETRY ELSEWHERE): a note beside a work that plays is not one.
 */
export const ELSEWHERE_SAID = /\b(open|view|play|use|run|try|visit|launch)\s+(this|it|the\s+(page|site|demo|work|experience|app))\s+(on|from|in)\s+(a|your|the)\s+(computer|desktop|laptop|pc|mac)\b|\b(desktop|computer)[- ]only\b|\b(switch|come\s+back)\s+(to|on)\s+(a\s+)?(desktop|computer|laptop)\b|\b(isn'?t|is\s+not|not)\s+(yet\s+)?(supported|available)\s+(on|in|for)\s+(this|your)\s+(device|phone|browser|mobile)\b|\b(this|your)\s+(browser|device|phone)\s+(is\s+not|isn'?t)\s+supported\b|(컴퓨터|데스크톱|데스크탑|PC)(에서|로)\s*(열|보|접속|실행|이용)/i;

/**
 * How long a canvas that shows nothing yet is waited for before it is called undrawn. By frames first: Gaussian splats light
 * up at about their 20th frame and stand whole by the 40th, which a phone draws in under a second and the look's box, with
 * no GPU and every screen playing at once, in 8 to 11 (12-23). A page that never draws costs one second where frames come fast.
 */
export const LATE_FRAMES = 60, LATE_MS = 10_000;

/** What the geometry found wrong on one screen. */
export interface Defect { kind: string; selector: string; px: string; css: string; at: string }

/** The script to run in the page for one face: answers an array of { kind, selector, px, css }. */
export const GEOMETRY = (face: 'front' | 'back'): string => `(async function(face){
  var W=innerWidth,H=innerHeight,out=[],keys={},WALL=${TEXT_WALL};
  var fr=document.querySelector('.face.front'),bk=document.querySelector('.face.back'),other=face==='back'?fr:bk,mine=face==='back'?bk:fr;
  try{await Promise.race([Promise.all(document.getAnimations().filter(function(a){var t=a.effect&&a.effect.getComputedTiming();return t&&isFinite(t.endTime)&&t.endTime<3000}).map(function(a){return a.finished.catch(function(){})})),new Promise(function(r){setTimeout(r,1500)})])}catch(x){}
  function st(e,ks){var s=getComputedStyle(e);return ks.map(function(k){return k+':'+s.getPropertyValue(k)}).join('; ').slice(0,200)}
  function name(e,t){return e.tagName.toLowerCase()+(e.id?'#'+e.id:e.classList[0]?'.'+e.classList[0]:'')+(t?' "'+t.slice(0,24)+'"':'')}
  function add(kind,e,t,px,css){var k=kind+'|'+name(e,t);if(keys[k]||out.length>=12)return;keys[k]=1;out.push({kind:kind,selector:name(e,t),px:px,css:css})}
  function alpha(e){var a=1;if(/hidden|collapse/.test(getComputedStyle(e).visibility))return 0;for(var x=e;x&&x.nodeType===1;x=x.parentElement){var s=getComputedStyle(x);if(s.display==='none')return 0;a*=parseFloat(s.opacity)}return a}
  function turned(x){if(getComputedStyle(x).backfaceVisibility!=='hidden')return false;var m=new DOMMatrix();for(var y=x;y&&y.nodeType===1;y=y.parentElement){var t=getComputedStyle(y).transform;if(t&&t!=='none')m=new DOMMatrix(t).multiply(m)}return m.m33<0}
  function live(e){if(alpha(e)<.35)return false;for(var x=e;x&&x.nodeType===1;x=x.parentElement){if(x.classList&&x.classList.contains('face')&&turned(x))return false}return !(other&&other.contains(e))}
  function moving(e){for(var x=e;x&&x.nodeType===1;x=x.parentElement){var a=x.getAnimations?x.getAnimations():[];for(var i=0;i<a.length;i++){var t=a[i].effect&&a[i].effect.getComputedTiming();if(a[i].playState==='running'&&t&&(t.iterations===Infinity||t.endTime>3000))return true}}return false}
  function inter(a,b){var l=Math.max(a.left,b.left),t=Math.max(a.top,b.top),r=Math.min(a.right,b.right),d=Math.min(a.bottom,b.bottom);return r>l&&d>t?{left:l,top:t,right:r,bottom:d,width:r-l,height:d-t}:null}
  /* a face that does not show (a page that never turns) is the floor's to name (src/make/critic.ts MEASURE), not this */
  if(mine&&!live(mine))return [];
  var VIEW={left:0,top:0,right:W,bottom:H,width:W,height:H};
  function area(r){return r?r.width*r.height:0}
  /* what of a box is left by the boxes above it that clip: hard = overflow hidden or clip only, else scrollers too */
  function clipTo(e,b,hard,own){var r={left:b.left,top:b.top,right:b.right,bottom:b.bottom},ok=hard?/^(hidden|clip)$/:/^(hidden|clip|auto|scroll)$/,x=e,first=!!own;
    while(x&&x!==document.body&&x!==document.documentElement){if(!first){var p=getComputedStyle(x).position;if(p==='fixed')break;x=p==='absolute'?x.offsetParent:x.parentElement;
      if(!x||x===document.body||x===document.documentElement)break}first=false;var s=getComputedStyle(x),c=x.getBoundingClientRect();
      if(ok.test(s.overflowX)){r.left=Math.max(r.left,c.left);r.right=Math.min(r.right,c.right)}
      if(ok.test(s.overflowY)){r.top=Math.max(r.top,c.top);r.bottom=Math.min(r.bottom,c.bottom)}}
    r.width=r.right-r.left;r.height=r.bottom-r.top;return r.width>0&&r.height>0?r:null}
  var POS=['position','top','right','bottom','left','width','transform'];
  /* a scene that starts late (a model, splats, shaders) is waited for before it is called undrawn: LATE_FRAMES of the page's own frames, or LATE_MS where frames come slowly; once for the page, and not where it threw */
  var gone=window.__tiffinLate||(window.__tiffinLate={n:0,ms:0});
  while(gone.n<${LATE_FRAMES}&&gone.ms<${LATE_MS}&&!(window.__tiffinErrs||[]).length&&anyUndrawn()){
    await new Promise(function(r){var t0=performance.now(),k=0,done=false;function end(){if(done)return;done=true;gone.n+=k;gone.ms+=performance.now()-t0;r()}
      setTimeout(end,1000);requestAnimationFrame(function f(){k++;if(k>=15||performance.now()-t0>=500)end();else if(!done)requestAnimationFrame(f)})})}
  var texts=[],tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;
  while((n=tw.nextNode())&&texts.length<400){var t=n.textContent.replace(/\\s+/g,' ').trim(),el=n.parentElement;
    if(!t||!el||/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(el.tagName)||!live(el))continue;
    var cs=getComputedStyle(el),ca=(cs.color.match(/rgba?\\(([^)]+)\\)/)||[])[1],al=ca&&ca.split(',').length>3?parseFloat(ca.split(',')[3]):1;if(al<.2)continue;
    var rg=document.createRange();rg.selectNodeContents(n);var rs=rg.getClientRects(),any=false;
    for(var i=0;i<rs.length;i++){var b=rs[i];if(b.width<2||b.height<2)continue;var seen=inter(clipTo(el,b,false,true)||{left:0,top:0,right:0,bottom:0},VIEW);if(!seen)continue;any=true;texts.push({el:el,node:n,t:t,b:b,seen:seen,lines:rs.length,cs:cs})}
    if(!any)continue;
    if(/^[0-9][0-9.,:\\/%+\\u2212-]*[0-9%]$/.test(t)&&rs.length>1&&!moving(el))add('TEXT_CLIPPED',el,t,'number broken over '+rs.length+' lines',st(el,['width','white-space']));
    else if(cs.textOverflow==='ellipsis'&&el.scrollWidth>el.clientWidth+1&&!moving(el))add('TEXT_CLIPPED',el,t,(el.scrollWidth-el.clientWidth)+'px cut at the end',st(el,['overflow','text-overflow','white-space','width']));
    else if(cs.webkitLineClamp&&cs.webkitLineClamp!=='none'&&el.scrollHeight>el.clientHeight+1&&!moving(el))add('TEXT_CLIPPED',el,t,(el.scrollHeight-el.clientHeight)+'px cut at the end',st(el,['overflow','-webkit-line-clamp','height','max-height']));
  }
  /* each line of words against the screen's sides and the boxes that clip it */
  texts.forEach(function(x){var b=x.b,el=x.el;
    var hard=clipTo(el,b,true,true),f=hard?area(hard)/area(b):0;
    if(f>.02&&f<.9&&!moving(el)){add('TEXT_CLIPPED',el,x.t,Math.round(b.width-hard.width)+'×'+Math.round(b.height-hard.height)+'px hidden',st(el,['overflow','white-space','width','height','line-height']));return}
    var soft=clipTo(el,b,false,true);
    if((b.left<-2||b.right>W+2)&&soft&&soft.left<=b.left+2&&soft.right>=b.right-2&&!moving(el)){add('OFF_SCREEN',el,x.t,Math.round(Math.max(-b.left,b.right-W))+'px past the side',st(el,POS.concat(['white-space'])));return}
  });
  /* controls: a button or a field that cannot be reached */
  document.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button],[role=tab],[role=switch],[onclick]').forEach(function(e){
    var b=e.getBoundingClientRect();if(b.width<8||b.height<8||area(b)>.35*W*H||!live(e))return;
    var face=(e.innerText||e.value||'').trim()||e.querySelector('svg,img,canvas')||!/rgba\\(0, 0, 0, 0\\)|transparent/.test(getComputedStyle(e).backgroundColor)||parseFloat(getComputedStyle(e).borderTopWidth)>0;if(!face)return;
    var soft=clipTo(e,b,false),seen=soft&&inter(soft,VIEW);if(!seen)return;
    var label=(e.innerText||e.value||e.getAttribute('aria-label')||'').trim();
    if((b.left<-2||b.right>W+2)&&soft.left<=b.left+2&&soft.right>=b.right-2&&!moving(e)){add('OFF_SCREEN',e,label,Math.round(Math.max(-b.left,b.right-W))+'px past the side',st(e,POS));return}
  });
  /* words crossing words */
  for(var i=0;i<texts.length;i++)for(var j=i+1;j<texts.length;j++){var p=texts[i],q=texts[j];
    if(p.el===q.el||p.el.contains(q.el)||q.el.contains(p.el)||p.t===q.t)continue;
    var o=inter(p.seen,q.seen);if(!o||area(o)<.4*Math.min(area(p.seen),area(q.seen)))continue;
    var head=/^H[12]$/.test(p.el.tagName)||/^H[12]$/.test(q.el.tagName);
    add('TEXT_OVERLAP',q.el,q.t,(head?'a heading crossed: ':'')+Math.round(o.width)+'×'+Math.round(o.height)+'px over "'+p.t.slice(0,20)+'"',st(q.el,POS.concat(['line-height'])))}
  /* the page scrolls sideways */
  var de=document.documentElement,hid=function(e){return /^(hidden|clip)$/.test(getComputedStyle(e).overflowX)};
  if(Math.max(de.scrollWidth,document.body.scrollWidth)>W+1&&!hid(de)&&!hid(document.body)){var wide=null,most=W;
    document.body.querySelectorAll('*').forEach(function(e){var b=e.getBoundingClientRect();if(b.width<2||b.right<=most+1||!live(e))return;var c=clipTo(e,b,false);if(c&&c.right>=b.right-1){most=b.right;wide=e}});
    add('H_OVERFLOW',wide||document.body,'',Math.round(Math.max(de.scrollWidth,document.body.scrollWidth)-W)+'px of sideways scroll',wide?st(wide,POS.concat(['margin-left','margin-right'])):st(document.body,['width','overflow-x']))}
  /* the page scrolls down */
  var hidY=function(e){return /^(hidden|clip)$/.test(getComputedStyle(e).overflowY)};
  if(Math.max(de.scrollHeight,document.body.scrollHeight)>H+1&&!hidY(de)&&!hidY(document.body)){var tall=null,low=H;
    document.body.querySelectorAll('*').forEach(function(e){var b=e.getBoundingClientRect();if(b.height<2||b.bottom<=low+1||!live(e))return;var c=clipTo(e,b,false);if(c&&c.bottom>=b.bottom-1){low=b.bottom;tall=e}});
    add('V_OVERFLOW',tall||document.body,'',Math.round(Math.max(de.scrollHeight,document.body.scrollHeight)-H)+'px of scroll down',tall?st(tall,POS.concat(['height','margin-top','margin-bottom'])):st(document.body,['height','overflow-y']))}
  /* a picture cut by cover: how much of it the person sees, unless it is the blurred stage behind the same picture shown whole */
  function crop(e,nw,nh,b,v,s,src,prop){if(!v||(prop?false:s.objectFit!=='cover')||/blur/.test(s.filter)||area(v)<.25*W*H)return;var k=Math.max(b.width/nw,b.height/nh),seen=area(v)/(k*k*nw*nh);if(seen>=.5)return;
    var whole=[].some.call(document.images,function(o){return o!==e&&(o.currentSrc||o.src)===src&&/^(contain|scale-down)$/.test(getComputedStyle(o).objectFit)&&live(o)});if(whole)return;
    add('IMG_CROPPED',e,e.alt,Math.round(seen*100)+'% of the '+nw+'×'+nh+' picture shows on '+W+'×'+H,st(e,prop?['background-size','background-position','width','height']:['object-fit','object-position','width','height']))}
  /* what it shows: pictures that did not load, canvases that never drew, and how much of the screen is anything at all */
  var media=0;
  /* a canvas whose centre the page's own words, pictures or painted boxes cover (a fifth of it or more) is the backdrop
     they stand on, as the stage's rules ask for a background mesh or gradient under the front: its flatness is no fault */
  function backdrop(e,b){var cx={left:b.left+b.width/4,top:b.top+b.height/4,right:b.right-b.width/4,bottom:b.bottom-b.height/4,width:b.width/2,height:b.height/2},got=0;
    document.body.querySelectorAll('*').forEach(function(o){if(o===e||o.contains(e)||!live(o))return;var t=getComputedStyle(o);
      var own=[].some.call(o.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()})||/^(IMG|SVG|VIDEO|PICTURE|IFRAME)$/i.test(o.tagName)||(!/rgba\(0, 0, 0, 0\)|transparent/.test(t.backgroundColor)&&!/rgba\([^)]*,\s*0?\.\d+\)/.test(t.backgroundColor));
      if(!own)return;var v=inter(o.getBoundingClientRect(),cx);if(v)got+=area(v)});
    return got>=.2*area(cx)}
  var dpr=Math.min(window.devicePixelRatio||1,2),heart=null;
  function findHeart(){heart=null;var most=.4*W*H;document.body.querySelectorAll('canvas').forEach(function(e){if(!live(e))return;var v=inter(clipTo(e,e.getBoundingClientRect(),false)||{left:0,top:0,right:0,bottom:0},VIEW);if(v&&area(v)>=most){most=area(v);heart=e}})}
  /* a canvas with a buffer that shows nothing, or one tone at its centre: [kind, px, css], or null where it is drawn */
  function undrawn(e,b){var main=e===heart;
    /* see-through at 48 by 48 is read once more at its own pixels: thin lines (a title's rules) fall between the samples */
    var inked=function(e){var f=document.createElement('canvas');f.width=e.width;f.height=e.height;var g=f.getContext('2d',{willReadFrequently:true});try{g.drawImage(e,0,0);var a=g.getImageData(0,0,f.width,f.height).data;for(var i=3;i<a.length;i+=4)if(a[i]>8)return true}catch(x){return true}return false};
    /* drawn in lines a few pixels wide on a ground of one tone: read at its own pixels (every third), the centre half or all of it, it has 0.5% of them 16 or more off the ground's luma */
    var lined=function(e,all){var w=e.width,h=e.height,x0=all?0:w>>2,y0=all?0:h>>2,f=document.createElement('canvas');f.width=all?w:w>>1;f.height=all?h:h>>1;var g=f.getContext('2d',{willReadFrequently:true}),a;try{g.drawImage(e,-x0,-y0);a=g.getImageData(0,0,f.width,f.height).data}catch(x){return false}
      var hi=new Array(256).fill(0),n=0,i,l;for(i=0;i<a.length;i+=12){hi[Math.round(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])]++;n++}var c=0,med=0;while(med<255&&(c+=hi[med])<n/2)med++;
      for(c=0,l=0;l<256;l++)if(Math.abs(l-med)>=16)c+=hi[l];return c>=.005*n};
    var s=document.createElement('canvas');s.width=s.height=48;var c=s.getContext('2d',{willReadFrequently:true}),d,u=true;c.imageSmoothingEnabled=false;
    try{c.drawImage(e,0,0,48,48);d=c.getImageData(0,0,48,48).data}catch(x){d=null}
    if(d){for(var k=4;k<d.length;k+=4){if(Math.abs(d[k]-d[0])>3||Math.abs(d[k+1]-d[1])>3||Math.abs(d[k+2]-d[2])>3||Math.abs(d[k+3]-d[3])>3){u=false;break}}
      if(u&&d[3]>200&&!lined(e,true)){return ['CANVAS_BLANK',Math.round(b.width)+'×'+Math.round(b.height)+'px of rgba('+d[0]+','+d[1]+','+d[2]+','+Math.round(d[3]/255*100)/100+')',st(e,['width','height','display'])]}
      if(main&&u&&d[3]<=8&&!inked(e)){return ['CANVAS_BLANK','nothing was drawn: '+Math.round(b.width)+'×'+Math.round(b.height)+'px of a see-through buffer',st(e,['width','height','display'])]}
      if(main&&!u){var m=0,q=0,vs=[];for(var y=12;y<36;y++)for(var x=12;x<36;x++){var ix=(y*48+x)*4;vs.push(.2126*d[ix]+.7152*d[ix+1]+.0722*d[ix+2])}
        vs.forEach(function(w){m+=w});m/=vs.length;vs.forEach(function(w){q+=(w-m)*(w-m)});q=Math.sqrt(q/vs.length);
        if(q<=6&&!backdrop(e,b)&&!lined(e,false))return ['CANVAS_FLAT','the centre is one tone (std '+Math.round(q*10)/10+') over '+Math.round(b.width)+'×'+Math.round(b.height)+'px','']}}
    return null}
  function anyUndrawn(){findHeart();return [].some.call(document.body.querySelectorAll('canvas'),function(e){var b=e.getBoundingClientRect();
    return b.width>=120&&b.height>=120&&e.width&&e.height&&live(e)&&inter(clipTo(e,b,false)||{left:0,top:0,right:0,bottom:0},VIEW)&&undrawn(e,b)})}
  findHeart();
  document.body.querySelectorAll('img,video,canvas,svg,picture,iframe').forEach(function(e){if(!live(e))return;var b=e.getBoundingClientRect(),v=inter(clipTo(e,b,false)||{left:0,top:0,right:0,bottom:0},VIEW);if(!v)return;
    if(e.tagName==='IMG'&&e.getAttribute('src')&&e.complete&&!e.naturalWidth){add('IMG_BROKEN',e,e.alt,Math.round(b.width)+'×'+Math.round(b.height)+'px of nothing',st(e,['width','height','object-fit']));return}
    if(e.tagName==='CANVAS'&&b.width>=120&&b.height>=120){
      if(!e.width||!e.height){add('CANVAS_BLANK',e,'','a canvas '+Math.round(b.width)+'×'+Math.round(b.height)+' with no buffer (width or height is 0)',st(e,['width','height']));return}
      /* the face's heart, its largest canvas over 40% of the screen: drawn at the phone's pixels, drawn at all, and not one tone */
      var main=e===heart;
      if(main&&(e.width<.9*b.width*dpr||e.height<.9*b.height*dpr))add('CANVAS_SCALE',e,'','main canvas: '+e.width+'×'+e.height+' of buffer for '+Math.round(b.width)+'×'+Math.round(b.height)+' at dpr '+dpr,st(e,['width','height']));
      var bad=undrawn(e,b);if(bad){add(bad[0],e,'',bad[1],bad[2]);if(bad[0]==='CANVAS_BLANK')return}}
    if(e.tagName==='IMG'&&e.naturalWidth)crop(e,e.naturalWidth,e.naturalHeight,b,v,getComputedStyle(e),e.currentSrc||e.src);
    media+=area(v)});
${CHROME}
  var shown=[];document.body.querySelectorAll('*').forEach(function(e){var s=getComputedStyle(e),u=(s.backgroundImage.match(/url\\("?([^")]+)"?\\)/)||[])[1];if(u&&s.backgroundSize==='cover'&&shown.length<6&&live(e))shown.push([e,u,s])});
  for(var i=0;i<shown.length;i++){var im=new Image();im.src=shown[i][1];try{await im.decode()}catch(x){continue}
    var bb=shown[i][0].getBoundingClientRect();crop(shown[i][0],im.naturalWidth,im.naturalHeight,bb,inter(bb,VIEW),shown[i][2],shown[i][1],'background-size')}
  var words=0;texts.forEach(function(x){words+=area(x.seen)});
  if((words+media)/(W*H)<.03)add('EMPTY_SCREEN',document.body,'',Math.round((words+media)/(W*H)*1000)/10+'% of the screen holds anything','');
  /* words over a picture are free; they must still be readable: against the picture behind them, where nothing of their own sits between */
  function lum(r,g,b){var f=function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
  function offs(v,free){return v==='left'||v==='top'?0:v==='right'||v==='bottom'?free:v==='center'?free/2:v.slice(-1)==='%'?free*parseFloat(v)/100:parseFloat(v)||0}
  var checked=0;
  texts.forEach(function(x){if(checked>=30)return;var el=x.el,s=x.cs;if(s.textShadow!=='none'||parseFloat(s.webkitTextStrokeWidth)>0)return;
    var m=(s.color.match(/rgba?\\(([^)]+)\\)/)||[])[1];if(!m)return;var c=m.split(',').map(parseFloat);if(c.length>3&&c[3]<.6)return;
    var cx=Math.max(1,Math.min(W-1,(x.seen.left+x.seen.right)/2)),cy=Math.max(1,Math.min(H-1,(x.seen.top+x.seen.bottom)/2)),stack=document.elementsFromPoint(cx,cy),img=null;
    for(var i=0;i<stack.length;i++){var e=stack[i];if(e.tagName==='IMG'&&!e.contains(el)){img=e;break}
      var g=getComputedStyle(e);if(!/rgba\\(0, 0, 0, 0\\)|transparent/.test(g.backgroundColor)||g.backgroundImage!=='none'||g.backdropFilter!=='none'&&g.backdropFilter!==undefined&&g.backdropFilter!==''){return}}
    if(!img||!img.naturalWidth||!live(img))return;var ig=getComputedStyle(img);if(parseFloat(ig.opacity)<1||ig.filter!=='none'||ig.mixBlendMode!=='normal')return;
    checked++;var ir=img.getBoundingClientRect(),nw=img.naturalWidth,nh=img.naturalHeight,fit=ig.objectFit,pp=ig.objectPosition.split(' '),sx=ir.width/nw,sy=ir.height/nh;
    if(fit==='cover')sx=sy=Math.max(sx,sy);else if(fit==='contain'||fit==='scale-down')sx=sy=Math.min(sx,sy);else if(fit==='none')sx=sy=1;
    var ox=offs(pp[0]||'50%',ir.width-nw*sx),oy=offs(pp[1]||'50%',ir.height-nh*sy),
      src=inter({left:(x.seen.left-ir.left-ox)/sx,top:(x.seen.top-ir.top-oy)/sy,right:(x.seen.right-ir.left-ox)/sx,bottom:(x.seen.bottom-ir.top-oy)/sy},{left:0,top:0,right:nw,bottom:nh});if(!src)return;
    var sc=document.createElement('canvas');sc.width=12;sc.height=6;var g2=sc.getContext('2d',{willReadFrequently:true}),d;
    try{g2.drawImage(img,src.left,src.top,src.width,src.height,0,0,12,6);d=g2.getImageData(0,0,12,6).data}catch(e2){return}
    var L=0;for(var k=0;k<d.length;k+=4)L+=lum(d[k],d[k+1],d[k+2]);L/=d.length/4;
    var T=lum(c[0],c[1],c[2]),ratio=(Math.max(L,T)+.05)/(Math.min(L,T)+.05);
    if(ratio<3)add('LOW_CONTRAST',el,x.t,ratio.toFixed(1)+':1 against the picture behind it',st(el,['color','font-size','text-shadow'])+'; img '+st(img,['object-fit','object-position']))});
  /* how the words read (src/make/polish.ts): Korean words cut over two lines, and how many characters one screen holds; past the cap of 12, as they block nothing */
  var cut=[],cutAt=null,chars=0,seenN=[];texts.forEach(function(x){var nd=x.node;if(seenN.indexOf(nd)>=0)return;seenN.push(nd);chars+=nd.textContent.replace(/\s+/g,'').length;
    var re=/[\uac00-\ud7a3]{2,}/g,m;while((m=re.exec(nd.textContent))&&cut.length<40){var r=document.createRange();r.setStart(nd,m.index);r.setEnd(nd,m.index+m[0].length);var tops={},k=0;
      [].forEach.call(r.getClientRects(),function(q){var y=Math.round(q.top);if(q.width>0&&!tops[y]){tops[y]=1;k++}});if(k>1&&!moving(x.el)){cut.push(m[0]);cutAt=cutAt||x.el}}});
  if(cut.length>=2)out.push({kind:'WORD_BROKEN',selector:name(cutAt,''),px:cut.length+' Korean words cut over two lines: '+cut.slice(0,3).join(', '),css:st(cutAt,['word-break','overflow-wrap','line-break'])});
  if(chars>=WALL)out.push({kind:'TEXT_WALL',selector:'body',px:chars+' characters of words on one screen',css:''});
  /* words on top of the screen that send the person elsewhere (ELSEWHERE_SAID), a shadow root's too; never what lies under a cover */
  var GO=${ELSEWHERE_SAID.toString()},said='',at=[];
  (function walk(root){var tw=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT),n;while((n=tw.nextNode())){
    if(n.nodeType===1){if(n.shadowRoot)walk(n.shadowRoot);continue}if(!n.textContent.trim()||!n.parentElement)continue;
    var r=document.createRange();r.selectNodeContents(n);var b=r.getBoundingClientRect();if(b.width<1||b.height<1||b.bottom<=0||b.top>=H||b.right<=0||b.left>=W)continue;
    var rt=n.getRootNode(),top=(rt.elementFromPoint?rt:document).elementFromPoint(Math.min(W-1,Math.max(0,(b.left+b.right)/2)),Math.min(H-1,Math.max(0,(b.top+b.bottom)/2))),el=n.parentElement;
    if(top&&(top===el||el.contains(top)||top.contains(el))){at.push([said.length,rt.host||el]);said+=n.textContent.replace(/\\s+/g,' ')+' '}}})(document.body);
  var go=GO.exec(said);if(go){var by=at[0][1];at.forEach(function(a){if(a[0]<=go.index)by=a[1]});
    /* what holds the words: a shadow root's host, or their nearest fixed or absolute box; it must cover the screen */
    var box=by;if(!by.shadowRoot){box=null;for(var x=by;x&&x!==document.body&&x!==document.documentElement;x=x.parentElement){if(/^(fixed|absolute)$/.test(getComputedStyle(x).position)){box=x;break}}}
    var held=0;if(box)for(var sy=1;sy<=7;sy++)for(var sx=1;sx<=3;sx++){var hit=document.elementFromPoint(W*sx/4,H*sy/8);if(hit&&(hit===box||box.contains(hit))&&!/^(CANVAS|VIDEO|IMG|SVG|IFRAME|PICTURE)$/i.test(hit.tagName))held++}
    if(held>=12)out.push({kind:'ELSEWHERE',selector:name(box,''),px:'"'+said.slice(go.index,go.index+110).trim()+'" over the screen',css:''})}
${LEAN}
  return out})(${JSON.stringify(face)})`;
