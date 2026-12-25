/*
 * A phone page that stands to the left beside an empty strip down its right side (owner 12-25: agents made room for the
 * app's rail, and a game stood off centre). The app keeps nothing at a side: its rail comes over the page when a person
 * calls it and goes (web/src/safe.ts), so a page has the whole width. Told in WHOLE; measured here, inside GEOMETRY.
 *
 * It looks for the strip, never for asymmetry. All of these hold on a phone's screen, or nothing is said:
 * - everything shown starts within LEFT_MOST of the left edge and ends the same way short of the right: a strip of
 *   STRIP_MIN to STRIP_MOST of the width, wider than the left's room by STRIP_OVER. One word, picture or control that
 *   stands in it, or runs across the whole width, and there is no strip;
 * - what ends at that line does so down TALL of the screen: a stage, a panel, or lines and controls set one under another.
 *   A caption, a card low over a scene, a poster's ragged words, one short button or a tall photograph is composition;
 * - the words end there with their measure let go too: a column held by max-width (34ch), or lines wrapped to a width of
 *   their own, is set for reading. A board, a bar of readouts and the whole less something (calc) are not a measure.
 * What fills the whole width (a photograph, a scene) is the ground and is not counted; a canvas that fills it is read for
 * a straight upright edge of what it draws. The two insets are held at 0 as it measures, as the app tells them in Focus.
 *
 * Advice, and a new page is sent back to its agent once for it (src/make/polish.ts), never refused: only its maker knows
 * whether the composition means it.
 */

/** What every call that makes a page is told of its width. */
export const WHOLE = 'The page has the whole width of the screen: the app\'s rail comes over it only when the person calls it, and goes again, so it leaves no room for the rail at a side. What it holds stands centred, or as far from one edge as from the other, unless its own composition asks otherwise.';

export const LEANS = 'LEANS_LEFT';
/** How it is mended, or kept. */
export const LEANS_FIX = 'give the right side the room the left has: take out the padding, offset or width that leaves the strip. tiffin keeps no strip for its rail, so nothing needs that room; where the composition itself means the lean, keep it';
/** px, px, a share of the width, px, a share of the height, px (a board inside its frame ends that near the frame's own end). */
const LEFT_MOST = 48, STRIP_MIN = 44, STRIP_MOST = 0.36, STRIP_OVER = 36, TALL = 0.4, GUTTER = 16;

/**
 * The rule alone, on boxes as [left, top, right, bottom, a photograph or clip]: the room at each side, or null. Script
 * text, so the page runs the very rule the unit test does (tests/lean.test.ts).
 */
export const LEAN_OF = `function leanOf(bs,W,H){var l=W,r=0,t=H,b=0;bs.forEach(function(x){l=Math.min(l,x[0]);r=Math.max(r,x[2])});
    var left=Math.max(0,l),right=W-r;if(!bs.length||left>${LEFT_MOST}||right<${STRIP_MIN}||right>${STRIP_MOST}*W||right-left<${STRIP_OVER})return null;
    bs.forEach(function(x){if(!x[4]&&x[2]>=r-${GUTTER}){t=Math.min(t,x[1]);b=Math.max(b,x[3])}});
    return b-t>=${TALL}*H?{left:Math.round(left),right:Math.round(right)}:null}`;

/** The measure, run inside GEOMETRY (src/make/geometry.ts) with its helpers (W, H, VIEW, alpha, live, clipTo, inter, name, st, out). */
export const LEAN = `
  /* the page stands to the left beside an empty strip (src/make/lean.ts) */
  if(W<500)(function(){
    ${LEAN_OF}
    var HARD='canvas,img,video,svg,picture,iframe',CTRL='button,a[href],input,select,textarea,summary,[role=button],[onclick]';
    /* a canvas over the whole width: from where to where it draws, where both ends are upright edges (a board, a stage); null for a scene that fills it */
    function drawn(e,v){var w=Math.min(195,e.width),h=Math.min(211,e.height),c=document.createElement('canvas'),d;if(w<40||h<40)return null;c.width=w;c.height=h;
      var g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;try{g.drawImage(e,0,0,w,h);d=g.getImageData(0,0,w,h).data}catch(x){return null}
      function off(x,x0){var n=0,a=h,z=0;for(var y=0;y<h;y++){var i=(y*w+x)*4,j=(y*w+x0)*4;if(Math.abs(d[i]-d[j])+Math.abs(d[i+1]-d[j+1])+Math.abs(d[i+2]-d[j+2])+Math.abs(d[i+3]-d[j+3])>36){n++;a=Math.min(a,y);z=y}}return [n/h,a,z+1]}
      function end(x0,by){for(var x=x0+by;x>=0&&x<w;x+=by){var o=off(x,x0);if(o[0]>.005){var most=o,k=x;for(var q=1;q<4;q++){var p=x+q*by;if(p>=0&&p<w){var o2=off(p,x0);if(o2[0]>most[0])most=o2}}return [k,most]}}return null}
      var l=end(0,1),r=end(w-1,-1);if(!l||!r||r[1][0]<.3)return null;
      return [v.left+l[0]/w*v.width,v.top+r[1][1]/h*v.height,v.left+(r[0]+1)/w*v.width,v.top+r[1][2]/h*v.height]}
    function boxes(){var bs=[],by=[];
      function take(e,b){var v=inter(clipTo(e,b,false)||{left:0,top:0,right:0,bottom:0},VIEW);if(v&&v.width>=4&&v.height>=1){bs.push([v.left,v.top,v.right,v.bottom,/^(IMG|PICTURE|VIDEO)$/.test(e.tagName)]);by.push(e)}}
      /* words, by the room their block gives them, so a ragged line is as wide as its column */
      var tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n,had=[];
      while((n=tw.nextNode())&&had.length<400){var e=n.parentElement;if(!n.textContent.trim()||!e||/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(e.tagName)||!live2(e))continue;
        while(e!==document.body&&/^(inline|contents)$/.test(getComputedStyle(e).display))e=e.parentElement;if(had.indexOf(e)>=0)continue;had.push(e);
        var b=e.getBoundingClientRect(),s=getComputedStyle(e),x={left:b.left+parseFloat(s.paddingLeft),top:b.top,right:b.right-parseFloat(s.paddingRight),bottom:b.bottom};x.width=x.right-x.left;x.height=b.height;take(e,x)}
      document.body.querySelectorAll('*').forEach(function(e){if(bs.length>1500||/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName)||(e.ownerSVGElement))return;var b=e.getBoundingClientRect();if(b.width<8||b.height<8&&b.width<40||b.right<=0||b.left>=W||b.bottom<=0||b.top>=H)return;
        var s=getComputedStyle(e),hard=e.matches(HARD),wide=b.left<=2&&b.right>=W-2;
        if(!hard&&!e.matches(CTRL)&&/rgba\\(0, 0, 0, 0\\)|transparent/.test(s.backgroundColor)&&s.backgroundImage==='none'&&!(parseFloat(s.borderRightWidth)>0||parseFloat(s.borderTopWidth)>0||parseFloat(s.borderBottomWidth)>0)&&s.boxShadow==='none')return;
        if(!live2(e))return;
        if(!wide){take(e,b);return}
        if(e.tagName==='CANVAS'&&b.height>=.4*H){var v=inter(b,VIEW),q=v&&drawn(e,v);if(q){bs.push(q);by.push(e)}}});
      return {bs:bs,by:by}}
    /* faint things count: a pale numeral in the strip fills it as much as a bold one */
    function live2(e){return alpha(e)>=.1&&!(other&&other.contains(e))}
    var de=document.documentElement.style,was=['right','left'].map(function(k){var p='--tf-safe-'+k,v=[p,de.getPropertyValue(p),de.getPropertyPriority(p)];de.setProperty(p,'0px');return v});
    try{var a=boxes(),on=leanOf(a.bs,W,H);if(!on)return;
      var held=[];function said(x,p){try{return String(x.computedStyleMap().get(p))}catch(z){return ''}}
      function runs(x){var w=document.createTreeWalker(x,NodeFilter.SHOW_TEXT),n,r=document.createRange();while((n=w.nextNode())){if(n.textContent.trim().length>20){r.selectNodeContents(n);if(r.getClientRects().length>1)return true}}return false}
      function plain(x){return ![].some.call(x.querySelectorAll('*'),function(e){var s=getComputedStyle(e);return s.backgroundImage!=='none'||!/rgba\\(0, 0, 0, 0\\)|transparent/.test(s.backgroundColor)})}
      function hold(x,p,v){if(!held.some(function(h){return h[0]===x&&h[1]===p}))held.push([x,p,v,x.style.getPropertyValue(p),x.style.getPropertyPriority(p)])}
      a.by.forEach(function(e){if(e.matches(HARD))return;for(var x=e;x&&x!==document.body&&x!==document.documentElement;x=x.parentElement){if(x.querySelector('canvas,video,iframe'))break;
        var m=getComputedStyle(x).maxWidth;if(m!=='none'&&!/calc/.test(m))hold(x,'max-width','none');if(!x.matches(CTRL)&&!x.querySelector(HARD+','+CTRL)&&/^[0-9.]+(px|%)$/.test(said(x,'width'))&&said(x,'width')!=='100%'&&runs(x)&&plain(x))hold(x,'width','auto')}});
      held.forEach(function(h){h[0].style.setProperty(h[1],h[2],'important')});
      var still=!held.length||leanOf(boxes().bs,W,H);
      held.forEach(function(h){if(h[3])h[0].style.setProperty(h[1],h[3],h[4]);else h[0].style.removeProperty(h[1])});
      if(!still)return;
      /* the outermost box that ends there: the one whose padding, offset or width leaves the strip */
      var line=W-on.right,i=0;a.bs.forEach(function(x,k){if(x[2]>a.bs[i][2])i=k});var at=a.by[i];
      for(var p=at.parentElement;p&&p!==document.documentElement;p=p.parentElement){var s=getComputedStyle(p),r=p.getBoundingClientRect().right-parseFloat(s.paddingRight)-parseFloat(s.borderRightWidth);if(r>line+4)break;at=p}
      out.unshift({kind:'${LEANS}',selector:name(at,''),px:on.right+'px empty down the right side, '+on.left+'px at the left: all of it ends at x '+Math.round(line),css:st(at,['position','left','right','width','max-width','padding-left','padding-right','margin-right'])});
    }catch(z){/* what else the look found is still told */}finally{was.forEach(function(v){if(v[1])de.setProperty(v[0],v[1],v[2]);else de.removeProperty(v[0])})}
  })();`;
