/*
 * A finger on a page, and what it changed (server.mjs steps `touch`, load option `compare`).
 *
 * The touch goes in through the browser's own input (Chrome's Input.dispatchTouchEvent), as a phone's screen sends it: the
 * page gets trusted touch and pointer events, its touch-action and scrolling are honoured, and a pointer can be captured.
 * An event made by a script has none of that, so a page can answer one and not a hand, or a hand and not one.
 */

/** A path of points read strictly: 1 to 24 pairs inside the screen; null for anything else. */
export function pathOf(p, { width, height }) {
  if (!Array.isArray(p) || !p.length || p.length > 24) return null;
  const inside = p.every((q) => Array.isArray(q) && q.length === 2 && q.every((n) => typeof n === 'number' && Number.isFinite(n)) && q[0] >= 0 && q[1] >= 0 && q[0] <= width && q[1] <= height);
  return inside ? p.map(([x, y]) => [x, y]) : null;
}

/** Where the finger is at each move: the whole path walked in `n` even steps, its corners on the way. */
export function walk(path, n = 12) {
  if (path.length < 2) return [];
  const legs = path.slice(1).map((q, i) => ({ from: path[i], to: q, len: Math.hypot(q[0] - path[i][0], q[1] - path[i][1]) }));
  const all = legs.reduce((s, l) => s + l.len, 0);
  if (!all) return [];
  return Array.from({ length: n }, (_, i) => {
    let left = all * (i + 1) / n;
    for (const l of legs) { if (left <= l.len + 1e-6) return [l.from[0] + (l.to[0] - l.from[0]) * left / l.len, l.from[1] + (l.to[1] - l.from[1]) * left / l.len]; left -= l.len; }
    return legs.at(-1).to;
  });
}

/** One finger down on the path's first point, along it, and up: a tap where the path is one point. */
export async function touch(cdp, path, ms = 240) {
  const send = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1], id: 1 }] : [] });
  const wait = (t) => new Promise((r) => setTimeout(r, t));
  await send('touchStart', path[0]);
  const moves = walk(path);
  if (!moves.length) await wait(60);
  for (const at of moves) { await wait(ms / moves.length); await send('touchMove', at); }
  await send('touchEnd');
}

/**
 * What each shot shows against the one before it, run in a blank page: the share of the screen that changed (a pixel
 * counts when a channel moved more than 16 of 255, so grain and JPEG noise do not), and whether the shot is one colour.
 */
export const COMPARE = `(async function(shots){
  async function px(b){var i=new Image();i.src='data:image/jpeg;base64,'+b;await i.decode();var c=document.createElement('canvas');c.width=98;c.height=212;var g=c.getContext('2d');g.drawImage(i,0,0,98,212);return g.getImageData(0,0,98,212).data}
  var out=[],was=null;
  for(var k=0;k<shots.length;k++){if(!shots[k]){out.push(null);continue}
    var d=await px(shots[k]),n=0,lo=[255,255,255],hi=[0,0,0];
    for(var i=0;i<d.length;i+=4){if(was&&Math.max(Math.abs(d[i]-was[i]),Math.abs(d[i+1]-was[i+1]),Math.abs(d[i+2]-was[i+2]))>16)n++;for(var c=0;c<3;c++){lo[c]=Math.min(lo[c],d[i+c]);hi[c]=Math.max(hi[c],d[i+c])}}
    out.push({moved:was?Math.round(n/(d.length/4)*1000)/1000:null,flat:Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])<=8});was=d}
  return out})`;
