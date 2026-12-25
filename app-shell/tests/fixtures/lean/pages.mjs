/*
 * Small pages for the strip a page leaves down its right side (src/make/lean.ts), each 390 by 844. Written for the test:
 * `strip` keeps room for a rail and is named; `meant` is off centre on purpose and `level` stands even, and neither is.
 */
const page = (css, body, script = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><style>*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#17191d;color:#f2efe8;font:16px/24px sans-serif}h1{margin:0;font-size:34px;line-height:38px}p{margin:12px 0}button{height:44px;border:0;border-radius:10px;background:#d9a441;color:#111;font:600 16px sans-serif}canvas{display:block}${css}</style></head><body>${body}${script ? `<script>${script}</script>` : ''}</body></html>`;
const LOREM = 'The harbour froze twice that winter, and both times the ferries were cut out by hand before the morning boat was due to leave.';
const BOARD = (css) => page(`.app{height:100%;display:flex;flex-direction:column;gap:12px;${css}}.hud{display:flex;justify-content:space-between}.board{flex:1;background:#23262c;border-radius:14px;display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:8px}.board i{background:#343a44;border-radius:6px}.keys{display:flex;gap:8px}.keys button{flex:1}`,
  `<div class="app"><div class="hud"><b>Wave 3</b><b>1,240</b></div><div class="board">${'<i></i>'.repeat(54)}</div><div class="keys"><button>Left</button><button>Fire</button><button>Right</button></div></div>`);
/** A canvas over the whole screen that draws what `draw` says (g, W, H), on `ground`. */
const CANVAS = (draw, over = '', css = '') => page(`#c{position:fixed;inset:0;width:100%;height:100%}${css}`, `<canvas id="c"></canvas>${over}`,
  `var c=document.getElementById('c'),g=c.getContext('2d'),W=innerWidth,H=innerHeight,d=Math.min(devicePixelRatio||1,2);c.width=W*d;c.height=H*d;g.scale(d,d);g.fillStyle='#17191d';g.fillRect(0,0,W,H);${draw}`);
const SCENE = "for(var i=0;i<260;i++){g.fillStyle='hsl('+(i*37%360)+',40%,45%)';g.fillRect((i*83)%W,(i*131)%H,26,26)}";
const TILES = (x, w) => `for(var r=0;r<8;r++)for(var q=0;q<5;q++){g.fillStyle='hsl('+((r*5+q)*29%360)+',45%,50%)';g.fillRect(${x}+q*(${w}/5),90+r*80,${w}/5-4,76)}g.strokeStyle='#f2efe8';g.lineWidth=3;g.strokeRect(${x}-2,86,${w}+2,644)`;
const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844"><rect width="390" height="844" fill="#2c4a5e"/><circle cx="260" cy="300" r="150" fill="#c98f5a"/><path d="M0 700 L390 560 V844 H0Z" fill="#12202a"/></svg>')}`;
const BLEED = `<img alt="" src="${PHOTO}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`;
const DARK = 'text-shadow:0 1px 6px #000;';

export const strip = {
  'a game, its frame padded at the right': BOARD('padding:16px 72px 16px 14px'),
  'a game as wide as the screen less 64': BOARD('width:calc(100vw - 64px);padding:16px 0 16px 12px'),
  'a game held by max-width calc': BOARD('max-width:calc(100% - 72px);padding:16px 0 16px 12px'),
  'a column kept empty by a grid': page('.g{height:100%;display:grid;grid-template-columns:1fr 64px;padding:20px 0 20px 16px}.m{display:flex;flex-direction:column;justify-content:space-between}.m div{background:#23262c;padding:16px;border-radius:12px}', `<div class="g"><div class="m"><h1>Night shift</h1><div>${LOREM}</div><div>${LOREM}</div><button>Begin</button></div><div></div></div>`),
  'a canvas made narrower than the screen': page('', '<canvas id="c"></canvas>', `var c=document.getElementById('c'),g=c.getContext('2d'),W=innerWidth-72,H=innerHeight,d=Math.min(devicePixelRatio||1,2);c.width=W*d;c.height=H*d;c.style.width=W+'px';c.style.height=H+'px';g.scale(d,d);${SCENE}`),
  'a board drawn off centre on a whole canvas': CANVAS(TILES(14, 300)),
  'controls over a scene, all clear of the right': CANVAS(SCENE, '<div class="t"><b>Moon base</b><b>Shield 80%</b></div><div class="k"><button>Turn</button><button>Fire</button></div>', '.t,.k{position:fixed;left:14px;right:72px;display:flex;justify-content:space-between}.t{top:20px;padding:10px;background:#17191d}.k{bottom:40px}.k button{width:120px}'),
  'a reading page padded at the right': page('main{height:100%;padding:28px 84px 28px 20px}', `<main><h1>The winter the harbour froze</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p><a href="https://example.com" style="color:#d9a441">The ferry log</a></main>`),
  'a board centred in a narrower wrapper': page('.w{width:calc(100vw - 64px);height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}.t{width:300px;display:flex;justify-content:space-between}.b{width:300px;height:300px;background:#343a44;border-radius:10px;padding:10px;display:grid;grid-template:repeat(4,1fr)/repeat(4,1fr);gap:8px}.b i{background:#d9a441;border-radius:6px;font-style:normal}', `<div class="w"><div class="t"><h1>Merge</h1><b>1,364</b></div><div class="b">${'<i>2</i>'.repeat(16)}</div><span>Slide the tiles</span><button>New game</button></div>`),
  'readouts and a meter over a picture, their box ended early': page('.ui{position:fixed;inset:0 66px 0 0;padding:20px 14px 30px;display:flex;flex-direction:column;justify-content:space-between;align-items:center}.t{width:100%;display:flex;justify-content:space-between}.m{width:100%;height:20px;border-radius:10px;background:#0008}', `${BLEED}<div class="ui"><div class="t"><b>Perch 3</b><b>12 pts</b></div><div class="m"></div><button style="width:130px">Cast</button></div>`),
  'cards inside a frame sized by script': page('#g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:0 12px}#g i{aspect-ratio:3/4;border-radius:10px;background:#d9a441}h1{text-align:center;margin:60px 0 20px}', `<div id="r"><h1>Pairs</h1><div id="g">${'<i></i>'.repeat(20)}</div></div>`, "document.getElementById('r').style.width=innerWidth-56+'px'"),
  'a body with a margin at the right': page('body{margin:0 68px 0 12px}section{background:#23262c;border-radius:12px;padding:16px;margin-top:16px;height:230px}', `<section><h1>Tide</h1></section><section>${LOREM}</section><section>${LOREM}</section>`),
};

export const meant = {
  'a headline and caption held to a measure over a photograph': page(`h1,p,button{position:absolute;left:24px;${DARK}}h1{top:120px;max-width:7ch;font-size:52px;line-height:54px}p{top:470px;max-width:32ch}button{bottom:48px;width:200px}`, `${BLEED}<h1>Salt, wind, patience</h1><p>${LOREM}</p><button>Read on</button>`),
  'a copy column of its own width, with its button': page('.copy{position:absolute;left:24px;top:220px;max-width:290px}', `${BLEED}<div class="copy"><h1>A room above the sea</h1><p>${LOREM}</p><p>${LOREM}</p><button>See the room</button></div>`),
  'a column of words 290 wide': page('.copy{width:290px;margin:60px 0 0 24px}', `<div class="copy"><h1>A room above the sea</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p></div>`),
  'a column of words at 78%': page('.copy{width:78%;margin:60px 0 0 20px}', `<div class="copy"><h1>Low water</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p></div>`),
  'a poster of short lines': page('h1{position:absolute;left:20px;top:60px;font-size:84px;line-height:80px}b{position:absolute;left:24px;bottom:40px}', '<h1>One<br>long<br>night</h1><b>21 December, 19:00</b>'),
  'words over the left of a scene': CANVAS(SCENE, `<div class="w"><h1>Core sample</h1><p>${LOREM}</p></div>`, '.w{position:absolute;left:20px;top:90px;width:56%;background:#17191d;padding:16px}'),
  'a card low at the left over a scene': CANVAS(SCENE, `<div class="w"><b>Station 4</b><p>${LOREM}</p></div>`, '.w{position:absolute;left:16px;bottom:32px;width:300px;background:#17191d;padding:16px;border-radius:12px}'),
  'words set in from the left': page('main{padding:60px 24px 0 112px}', `<main><h1>Set in</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p></main>`),
  'a tall photograph off the left edge, white at the right': page('html,body{background:#efece4;color:#222}img{position:absolute;left:0;top:0;width:318px;height:620px;object-fit:cover}p{position:absolute;left:24px;top:640px;max-width:270px}', `<img alt="" src="${PHOTO}"><p>${LOREM}</p>`),
  'one side of a talk': page('.b{display:table;max-width:78%;background:#2c313a;border-radius:16px;padding:10px 14px;margin:12px 0 0 14px}', `<div class="b">${LOREM}</div><div class="b">Are you up?</div><div class="b">${LOREM}</div><div class="b">${LOREM}</div><div class="b">The boat is in.</div>`),
  'a column with a side label standing in the margin': page('main{padding:40px 84px 0 20px}i{position:absolute;right:20px;top:300px;writing-mode:vertical-rl;opacity:.4}', `<main><h1>Plate nine</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p></main><i>Fig. 9, the ice saw</i>`),
  'a timeline down the left': page('ol{list-style:none;margin:50px 0 0 24px;padding:0 0 0 20px;border-left:2px solid #d9a441;max-width:300px}li{margin-bottom:28px}', `<ol>${['1903', '1911', '1929', '1947'].map((y) => `<li><b>${y}</b><br>${LOREM.slice(0, 92)}</li>`).join('')}</ol>`),
  'pictures stepped down from left to right': page('img{position:absolute;width:210px;height:230px;object-fit:cover}', [0, 1, 2].map((i) => `<img alt="" src="${PHOTO}" style="left:${16 + i * 82}px;top:${40 + i * 250}px">`).join('')),
  'a list of short names': page('ul{list-style:none;margin:60px 0 0;padding:0 0 0 24px;font-size:30px;line-height:52px}', `<ul>${['Oslo', 'Bergen', 'Bodø', 'Tromsø', 'Alta', 'Vadsø', 'Kirkenes'].map((x) => `<li>${x}</li>`).join('')}</ul>`),
};

export const level = {
  'a game with the same room at both sides': BOARD('padding:16px 14px'),
  'a game that reads the inset, 0 in the app': BOARD('padding:16px calc(14px + var(--tf-safe-right, 72px)) 16px calc(14px + var(--tf-safe-left, 0px))'),
  'a reading page': page('main{padding:28px 24px}', `<main><h1>The winter the harbour froze</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p></main>`),
  'a narrow column in the middle': page('main{max-width:300px;margin:60px auto 0}', `<main><h1>Tide</h1><p>${LOREM}</p><p>${LOREM}</p><p>${LOREM}</p></main>`),
  'a board drawn in the middle of a whole canvas': CANVAS(TILES(46, 300)),
  'a scene with controls at both corners': CANVAS(SCENE, '<button style="position:fixed;left:16px;bottom:40px;width:90px">Turn</button><button style="position:fixed;right:16px;bottom:40px;width:90px">Fire</button>'),
  'a scene and nothing over it': CANVAS(SCENE),
  'a runner on a line, the way ahead empty': CANVAS("g.fillStyle='#d9a441';g.fillRect(0,600,W,4);g.fillRect(40,560,30,40);g.fillStyle='#b5533c';g.fillRect(230,570,26,30);", '<b style="position:fixed;left:16px;top:20px">Score 120</b>'),
  'centred words': page('body{display:grid;place-content:center;text-align:center;padding:0 30px}', `<h1>Low water</h1><p>${LOREM}</p><button>Go down</button>`),
  'rows that cross the screen': page('div{padding:18px 20px;border-bottom:1px solid #444;display:flex;justify-content:space-between}', ['Oslo', 'Bergen', 'Alta', 'Vadsø', 'Kirkenes'].map((x, i) => `<div><span>${x}</span><b>${i * 3 + 2}°</b></div>`).join('')),
};
