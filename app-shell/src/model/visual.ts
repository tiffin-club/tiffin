import { playHeaders } from '../play/serve.js';

/*
 * A visual (owner 12-09): when a thing is clearer seen than said, the agent's reply carries a small working screen of
 * its own, drawn in the talk (a calendar whose days open, a comparison, a sum worked out). The model writes it as an
 * html fragment between ```visual and ```; the app draws it in one fixed frame (/play/visual) that plays sandboxed
 * like a page: no origin, no server to call, no picture from the web, framed by the app alone, links out through it.
 */

/** The most a visual may be, in characters: larger is slow to write and to draw, so it is left out. */
export const VISUAL_MAX = 24_000;
const OPEN = /(^|\n)[ \t]*```visual[^\n]*\n/;

/**
 * What makes a visual whole, whatever it shows (owner 12-09: "a calendar without its weekdays", and "a visual that only
 * does calendars means nothing"). Each kind it may take has what a person looks for in it first; what is counted or
 * dated is worked out by its script, never written by hand.
 */
export const VISUAL_WAYS = [
  'A visual stands on its own: a title that says what it shows; every number with its unit; every date with its weekday; every colour or mark named on the thing itself, not in a legend or a line telling them to tap.',
  'Work out in its script whatever is counted or dated: weekdays and calendar grids with Date (a date given without a year is the next one from new Date()), totals and conversions from the figures it holds. Never write a weekday, a total or a grid by hand. Names of days and months come from toLocaleDateString in the language of your reply.',
  'Take the form the question asks for:',
  '- a calendar: the month and year on top, a row of weekday names, each date under its own weekday (weeks begin as the person\'s country begins them), days outside the month left blank, stays and trips as tinted runs with their names on them, and a tapped day opening what it holds;',
  '- a comparison: the options side by side, the same rows for each (price, time, what each is best at), the best in each row marked by weight or a shape, and a tap that brings one forward with what it means;',
  '- a plan in time (a day, a trip, a timeline): time running down, each step with its time and place, the gaps between steps with their length, and the next step marked;',
  '- numbers over time or between things: a chart drawn in SVG, its axis labelled in units, values written on the marks that matter, and a tap or a pointer over any mark showing its exact value in a tooltip;',
  '- a sum to work out (a budget, a split, a conversion): its inputs as sliders or steppers with their values shown, and the result large, worked out again as they move;',
  '- steps or a choice: one step or question at a time, moved through by tapping, always showing where they are and what is left;',
  '- a route: no map can be drawn from the web, so its stops on a line with the distance and time between them.',
  'It fills the width, never scrolls sideways, sits on the dark ground in quiet colours of its own, and shows a state by shape, place or motion rather than words about it.',
];

/** The reply's words, and its visual when it has a whole one. A visual cut off, or too large, is left out. */
export function visualOf(reply: string): { text: string; visual?: string } {
  const at = reply.match(OPEN);
  if (!at || at.index === undefined) return { text: reply.trim() };
  const before = reply.slice(0, at.index), rest = reply.slice(at.index + at[0].length);
  const end = rest.search(/(^|\n)[ \t]*```[ \t]*(\n|$)/);
  const text = (before + (end < 0 ? '' : rest.slice(end).replace(/^\n?[ \t]*```[ \t]*/, ''))).replace(/\n{3,}/g, '\n\n').trim();
  const visual = end < 0 ? '' : rest.slice(0, end).trim();
  return visual && visual.length <= VISUAL_MAX ? { text, visual } : { text };
}

/**
 * What is written of a visual so far, as the reply comes (owner 12-09: fast): nothing before its fence, and never a
 * last line that may yet be its closing fence. It is always the start of the visual the whole reply ends with.
 */
export function drawingOf(partial: string): string {
  const at = partial.match(OPEN);
  if (!at || at.index === undefined) return '';
  let rest = partial.slice(at.index + at[0].length);
  const end = rest.search(/(^|\n)[ \t]*```[ \t]*(\n|$)/);
  if (end >= 0) rest = rest.slice(0, end);
  else if (/(^|\n)[ \t]*`*[ \t]*$/.test(rest)) rest = rest.slice(0, Math.max(0, rest.lastIndexOf('\n')));
  return rest.trim().slice(0, VISUAL_MAX);
}

/** What every visual stands on: the app's type and colours, so a fragment needs none of its own to sit in the talk. */
const BASE = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  + '<style>:root{color-scheme:dark}html,body{margin:0;background:transparent;color:#ededed;font:15px/1.45 ui-sans-serif,-apple-system,system-ui,sans-serif;-webkit-text-size-adjust:100%}'
  + 'body{padding:12px}a{color:#e8b16a}button{font:inherit;color:inherit}*{box-sizing:border-box}</style></head><body>';

/**
 * The frame: the app hands it the visual piece by piece as it is written ({d}; {fresh} starts it again; {end} closes
 * it), and the frame writes each piece in at once, so it draws while the reply is still coming. It says how tall it
 * is whenever that changes, and sends an https link out through the app (a sandboxed frame cannot leave). Only the
 * app's own messages are taken.
 */
export const VISUAL_FRAME = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>
(function () {
  var up = parent, h = 0, ro = null, writing = false, BASE = ${JSON.stringify(BASE)};
  function size() { var b = document.body; if (!b) return; var n = Math.ceil(b.getBoundingClientRect().height); if (n > 0 && n !== h) { h = n; up.postMessage({ tiffin: 'visual-size', h: n }, '*'); } }
  function click(e) {
    if (e.defaultPrevented || e.button) return;
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https:/.test(a.href) || (a.getAttribute('href') || '').charAt(0) === '#') return;
    e.preventDefault();
    up.postMessage({ tiffin: 'open', url: a.href }, '*');
  }
  function start() {
    document.open();
    addEventListener('message', on);
    addEventListener('click', click);
    document.write(BASE);
    writing = true;
    if (ro) ro.disconnect();
    ro = new ResizeObserver(size);
    ro.observe(document.body);
  }
  function on(e) {
    var m = e.data;
    if (e.source !== up || !m || m.tiffin !== 'visual') return;
    if (typeof m.d === 'string') { if (m.fresh || !writing) start(); document.write(m.d); size(); }
    if (m.end && writing) { document.close(); writing = false; size(); }
  }
  addEventListener('message', on);
})();
</script></body></html>`;

/** The frame as the app asks for it; opened by itself it is sent to the app. */
export function visualFrame(request: Request, origin: string): Response {
  if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: origin + '/', vary: 'Sec-Fetch-Dest' } });
  // A visual a model wrote shows no picture from the web (playHeaders' model pages).
  const headers = playHeaders(origin, true);
  headers.set('vary', 'Sec-Fetch-Dest');
  headers.set('cache-control', 'public, max-age=3600');
  return new Response(VISUAL_FRAME, { headers });
}
