/*
 * The line between tiffin.club and what it holds (owner 12-19): the app is the platform, a page is content. The app
 * alone draws its chrome: the header, the rail, the curtain, Focus's ✕, the page dots, the arrows that turn pages, and its
 * one material (a blurred glass control). A page draws only its subject, inside the card it is given. A page that
 * draws a piece of the app's chrome puts two of it on the screen (staging 12-19: Tonight's Moon's own dots sat as a
 * second row over the app's), so the look names it (CHROME) and the builder is told to take it out. Only the app's own
 * material, its small blurred glass control, is never kept (GLASS, src/make/critic.ts): a page that wears it passes for
 * tiffin. A page's own bar, ✕, dots or arrows are advice (decision D3, 2026-12-19): an upload opens in Focus, where the
 * app's chrome steps back, and a game or a tool has its own bar and arrows.
 * The rule is told once, in BOUNDARY, to every call that makes a page; the docs are CONTENT_BOUNDARY.md at the root.
 */

import { WHOLE } from './lean.js';

/** What every call that makes a page is told. */
export const BOUNDARY = `The page is content inside the tiffin app, never the app. The app alone draws its header, its rail, its ✕ to close, the page dots and the arrows that turn pages, and its blurred glass controls. The page draws none of these: no bar fixed across the top or the bottom, no ✕ or close button at the top right, no row of dots, no page count, no Back and Next or pair of arrows at the sides, no small blurred glass button (nor .tk-glass behind a control), and no words on how to use the app (swipe, tap Next). Its own controls are part of its subject and look like it. ${WHOLE}`;

/**
 * The look's measure of the line, run inside GEOMETRY (src/make/geometry.ts) with its helpers (W, H, live, add, st):
 * each piece of the app's chrome a face draws is one CHROME defect, 'px' saying which. A count (1 / 12) is named only beside
 * Back and Next, dots or arrows; Back without Next, one arrow, and a word button that holds a ✕ are the page's own.
 */
export const CHROME = `
  /* the app's chrome drawn by the page (src/make/boundary.ts) */
  function ownText(e){return (e.innerText||'').replace(/ +/g,' ').trim()}
  function said(e){return (e.getAttribute('aria-label')||e.getAttribute('title')||'').trim()}
  function mid(b){return {x:b.left+b.width/2,y:b.top+b.height/2}}
  var CTL='button,a,[role=button],[onclick],span,div,i,b,svg';
  var arrows=[],nav={};
  document.body.querySelectorAll(CTL).forEach(function(e){if(!live(e))return;var b=e.getBoundingClientRect();if(b.width<6||b.height<6||b.width>120||b.height>120)return;
    var t=ownText(e),a=said(e),c=mid(b);
    if((/^[×✕✖✗╳]$/.test(t)||/^(close|dismiss|exit)/i.test(a))&&c.x>.7*W&&c.y<.2*H){add('CHROME',e,t||a,"a close mark at the top right, where the app's ✕ is",st(e,['position','top','right']));return}
    if(/^[‹›<>←→❮❯〈〉⟨⟩«»]$/.test(t)||/^(prev|previous|next|back|forward)/i.test(a))arrows.push({e:e,c:c,t:t||a});
    var s=getComputedStyle(e),f=s.backdropFilter||s.webkitBackdropFilter||'';
    if(/^(BUTTON|A)$/.test(e.tagName)||e.getAttribute('role')==='button'){var r=parseFloat(s.borderTopLeftRadius),round=/%$/.test(s.borderTopLeftRadius)?r>=40:r>=.4*Math.min(b.width,b.height);
      if(b.width<=64&&b.height<=64&&round&&/blur/.test(f)||e.closest('.tk-glass')&&b.width*b.height<.1*W*H)add('GLASS',e,t||a,"a small blurred glass control, the app's own material",st(e,['backdrop-filter','border-radius']))}
    if(/^(BUTTON|A)$/.test(e.tagName)||e.getAttribute('role')==='button'){var w=t.replace(/[‹›<>←→❮❯]/g,'').trim();if(/^(back|prev|previous)$/i.test(w))nav.back=e;if(/^next$/i.test(w))nav.next=e}});
  if(nav.back&&nav.next)add('CHROME',nav.next,'Next','Back and Next, as the app turns pages',st(nav.next,['position','bottom']));
  arrows.forEach(function(p){if(p.c.x>=.25*W)return;var q=arrows.filter(function(o){return o.c.x>.75*W&&Math.abs(o.c.y-p.c.y)<48})[0];if(q)add('CHROME',q.e,q.t,'arrows at the left and right sides, as the app turns pages',st(q.e,['position','left','right']))});
  var dots=[];
  document.body.querySelectorAll('*').forEach(function(e){var b=e.getBoundingClientRect();if(b.height<3||b.height>14||b.width<b.height-2||b.width>40||ownText(e)||alpha(e)<.1||(other&&other.contains(e)))return;
    var s=getComputedStyle(e),r=parseFloat(s.borderTopLeftRadius),round=/%$/.test(s.borderTopLeftRadius)?r>=40:r>=.4*b.height;
    var seen=!/rgba\\(0, 0, 0, 0\\)|transparent/.test(s.backgroundColor)||parseFloat(s.borderTopWidth)>0;if(round&&seen)dots.push({e:e,b:b,y:b.top+b.height/2})});
  dots.sort(function(p,q){return p.b.left-q.b.left});
  var rowOf={};dots.forEach(function(d){var k=Math.round(d.y/4);(rowOf[k]=rowOf[k]||[]).push(d)});
  Object.keys(rowOf).some(function(k){var r=rowOf[k],run=1;for(var i=1;i<r.length;i++){var g=r[i].b.left-r[i-1].b.right,h=Math.max(r[i].b.height,r[i-1].b.height);
      var on=g>=0&&g<=2*h+10&&(i<2||run<2||Math.abs(g-(r[i-1].b.left-r[i-2].b.right))<=3);if(on)run++;
      if((!on||i===r.length-1)&&run>=3){add('CHROME',r[on?i:i-1].e,'','a row of '+run+' dots, as the app counts pages',st(r[i].e,['width','height','border-radius']));return true}if(!on)run=1}return false});
  var tw2=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),m,turns=!!(nav.back&&nav.next)||out.some(function(d){return d.kind==='CHROME'&&/dots|arrows/.test(d.px)});
  while((m=tw2.nextNode())){var tx=m.textContent.replace(/ /g,''),pe=m.parentElement;if(!pe||!live(pe))continue;
    var ct=tx.match(/^([0-9]{1,2})(\\/|of)([0-9]{1,2})$/);if(ct&&turns&&+ct[1]<=+ct[3]){add('CHROME',pe,m.textContent.trim(),'a page count, as the app counts pages',st(pe,['position']));continue}
    if(/\\bswipe\\b[^.]{0,24}\\b(next|page|pages|through|between|left or right|more)\\b|\\btap next\\b|\\bhow to read\\b/i.test(m.textContent)){add('CHROME',pe,m.textContent.trim(),'words that tell the person how to use the app',st(pe,['position']));continue}
if(/^[•·●○◦∙⚬]{3,}$/.test(tx)){add('CHROME',pe,tx,'a row of dots, as the app counts pages',st(pe,['font-size']))}}
  document.body.querySelectorAll('*').forEach(function(e){var s=getComputedStyle(e);if(!/^(fixed|sticky)$/.test(s.position)||!live(e))return;var b=e.getBoundingClientRect();
    var top=b.top<=4&&b.top>=-2,low=b.bottom>=H-4&&b.bottom<=H+2;if(!(top||low)||b.width<.9*W||b.height<36||b.height>140)return;
    var bg=(s.backgroundColor.match(/rgba?\\(([^)]+)\\)/)||[])[1],al=bg?(bg.split(',').length>3?parseFloat(bg.split(',')[3]):1):0,f=s.backdropFilter||s.webkitBackdropFilter||'';
    if((al>=.5||/blur/.test(f))&&(ownText(e)||e.querySelector('img,svg')))add('CHROME',e,ownText(e),top?'a bar fixed across the top, as the app has its header':'a bar fixed across the bottom, as the app has its foot',st(e,['position','top','height','background-color']))});
`;
