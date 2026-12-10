/*
 * The page of a tracking tiffin: a brief to read (owner 12-09, on the AI 반도체 공급망 page: "비주얼이 쓰레기다": a
 * decorative wafer, an empty detail face, headlines one per screen). What a tracking page is for is reading what moved
 * today, so tiffin draws it itself, the same way every time, and the maker writes only what it found (the character's
 * page data, src/track/character.ts). Kept up by the keeper, the page never breaks: it draws only from its data.
 *
 * The front is the cover: the subject and the day, today's main change in large type, its context, and the events in
 * order of weight. It sets in once, in under two seconds, and holds; nothing on it is ornament. The back is the reader:
 * every event with what was reported, the numbers, what it may mean (marked where it is tiffin's reading and not the
 * outlet's), and the articles, one tap away. It scrolls inside its own column, clear of the app's header, rail and
 * name. State is said by place, weight and type, never by a sentence about it.
 */
import { MOTION_CSS, MOTION_JS } from './motion.js';
import { OPENING_JS, OPENING_WORKER_JS } from './opening.js';

export interface Labels { parts: string; first: string; since: string; meaning: string; reading: string; unsure: string; sources: string; also: string; events: string; asOf: string; locale: string; score: string }

export const LABELS: Record<'ko' | 'en', Labels> = {
  ko: { parts: '어디가 움직였나', first: '첫 브리핑 · 비교할 이전 기록이 없습니다', since: '지난 브리핑 대비', meaning: '의미', reading: '해석', unsure: '확인되지 않음', sources: '출처', also: '같은 사건', events: '건', asOf: '기준', locale: 'ko-KR', score: '스코어 보기' },
  en: { parts: 'Where it moved', first: 'First briefing · nothing earlier to compare', since: 'Since the last briefing', meaning: 'What it means', reading: 'Our reading', unsure: 'not confirmed', sources: 'Sources', also: 'Also reported', events: 'events', asOf: 'as of', locale: 'en-GB', score: 'Show the score' },
};

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The whole page for a tracking tiffin on `subject`, its words in `lang`. It reads window.__INITIAL_DATA__. */
export function briefPage(subject: string, lang = 'en'): string {
  const L = lang.toLowerCase().startsWith('ko') ? LABELS.ko : LABELS.en;
  return `<!doctype html>
<html lang="${L === LABELS.ko ? 'ko' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(subject)}</title>
<style>${MOTION_CSS}  :root { --paper: #F3F0E9; --ink: #16140F; --soft: #3B372F; --mute: #7A7365; --rule: #DAD3C4; --mark: #A3341D;
    --top: 96px; --right: 72px; --bottom: 150px; --side: max(22px, 6vw);
    --sans: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Noto Sans CJK KR", "Segoe UI", Roboto, sans-serif;
    --serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Noto Serif KR", "Noto Serif CJK KR", serif; }
  html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); font-family: var(--sans);
    -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; word-break: keep-all; overflow-wrap: break-word; line-break: strict; }
  .face { position: absolute; inset: 0; transition: opacity var(--t-slow) var(--ease-out), visibility var(--t-slow); }
  .back { opacity: 0; visibility: hidden; }
  body.turned .front { opacity: 0; visibility: hidden; } body.turned .back { opacity: 1; visibility: visible; }
  a { color: inherit; }
  .num { font-family: var(--serif); font-variant-numeric: lining-nums tabular-nums; }
  .kicker { display: flex; flex-wrap: wrap; gap: 0 .9em; align-items: baseline; font-size: 13px; letter-spacing: .02em; color: var(--mute); }
  .kicker b { color: var(--ink); font-weight: 650; letter-spacing: 0; }

  /* The cover */
  .cover { position: absolute; top: var(--top); bottom: var(--bottom); left: var(--side); right: calc(var(--right) + 8px); display: flex; flex-direction: column; justify-content: space-between; gap: 18px; }
  .mast { padding-top: 12px; border-top: 2px solid var(--top-line, var(--ink)); display: grid; gap: 12px; }
  .badge { display: inline-grid; place-items: center; align-self: center; min-width: 26px; height: 26px; padding: 0 6px; box-sizing: border-box; border-radius: 6px; background: var(--mark); color: var(--surface, var(--paper)); font: 700 11.5px/1 var(--sans); letter-spacing: .05em; overflow: hidden; }
  .badge img { display: block; width: 26px; height: 26px; object-fit: contain; }
  .story { display: flex; flex-direction: column; gap: 18px; }
  .chain { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 0; font-size: 13px; line-height: 1.5; color: var(--mute); }
  .chain li { white-space: nowrap; }
  .chain li i { display: none; }
  .chain li:not(:last-child)::after { content: "→"; margin: 0 .45em; color: #BDB5A5; font-weight: 400; }
  .chain li.hit { color: var(--ink); font-weight: 650; }
  .chain sup { font-family: var(--serif); font-size: 10.5px; font-weight: 600; color: var(--mark); margin-left: 2px; letter-spacing: .04em; }
  .lede { margin: 0; font-family: var(--display, var(--sans)); font-weight: 700; font-size: clamp(27px, 7.6vw, 58px); line-height: 1.24; letter-spacing: -.025em; max-width: 17em; text-wrap: balance; }
  .context { margin: 0; font-size: clamp(15px, 3.9vw, 19px); line-height: 1.62; color: var(--soft); max-width: 36em; text-wrap: pretty; }
  .toc { list-style: none; margin: 4px 0 0; padding: 14px 0 0; border-top: 1px solid var(--ink); display: grid; gap: 10px; }
  .toc li { display: grid; grid-template-columns: 1.7em 1fr; align-items: baseline; font-size: 15px; line-height: 1.38; font-weight: 560; }
  .toc li small { display: block; font-size: 11.5px; font-weight: 500; color: var(--mute); letter-spacing: .02em; margin-bottom: 1px; }
  .toc li .num { font-size: 15px; color: var(--mute); }
  .toc li.w3 .num { color: var(--mark); }
  .toc li.w3 { background: var(--accent-soft, transparent); }
  .set, .toc li { opacity: 0; }
  .open { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 5; display: block; touch-action: manipulation; }
  .open[hidden] { display: none; }
  .open.code { z-index: 6; }

  /* Blocks: what the sources gave in the shape of the thing: a match, a table, numbers. Words only from the data. */
  .deck { display: grid; gap: 12px; margin: 0; }
  .blk { border: 1px solid var(--rule); border-radius: 12px; padding: 13px 15px 14px; background: color-mix(in srgb, var(--ink) 5%, var(--paper)); display: grid; gap: 10px; }
  .blk .k { font-size: 12px; letter-spacing: .03em; color: var(--mute); display: flex; gap: 0 .8em; flex-wrap: wrap; }
  .match .row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; }
  .match .team { font-family: var(--display, var(--sans)); font-weight: 700; font-size: clamp(17px, 4.8vw, 25px); line-height: 1.2; letter-spacing: -.01em; }
  .match .team:last-child { text-align: right; }
  .match .mid { font-family: var(--serif); font-size: 26px; font-variant-numeric: lining-nums tabular-nums; min-width: 76px; text-align: center; color: var(--mute); }
  .veil { appearance: none; border: 0; cursor: pointer; width: 76px; height: 34px; border-radius: 17px; background: var(--accent-soft, var(--rule)); color: var(--ink); font: inherit; font-family: var(--serif); font-size: 24px; font-variant-numeric: lining-nums tabular-nums; padding: 0; transition: background var(--t-base) var(--ease-out), transform var(--t-fast) var(--ease-out); }
  .veil:active { transform: scale(.94); }
  .veil span { opacity: 0; transition: opacity var(--t-base) var(--ease-out); }
  .veil[aria-pressed="true"] { background: transparent; width: auto; min-width: 76px; }
  .veil[aria-pressed="true"] span { opacity: 1; }
  .table { display: grid; gap: 0; font-size: 14px; font-variant-numeric: tabular-nums; }
  .table .r { display: grid; grid-template-columns: 1.6em 1fr 2.4em 2.6em; gap: 6px; padding: 6px 4px; border-top: 1px solid var(--rule); align-items: baseline; }
  .table .r:first-child { border-top: 0; }
  .table .r.mine { background: var(--accent-soft, transparent); font-weight: 700; border-radius: 6px; }
  .table .r span:nth-child(n+3) { text-align: right; color: var(--mute); }
  .table .r span:last-child { color: var(--ink); font-weight: 650; }
  .strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); gap: 12px; }
  .strip .m .num { font-size: 28px; line-height: 1.1; font-weight: 700; display: block; }
  .strip .m small { display: block; font-size: 12px; color: var(--mute); margin-top: 2px; }
  .strip .m em { font-style: normal; font-size: 12.5px; color: var(--mark); font-weight: 650; }
  .story .deck { margin-top: 2px; }
  .has-deck .toc li:nth-child(n+4) { display: none; }
  @media (min-width: 880px) { .story .deck { grid-column: 1; } .has-deck .toc li:nth-child(n+4) { display: grid; } }
  @media (max-height: 790px) and (max-width: 879px) { .has-deck .toc { display: none; } }
  body.turned .read article:nth-of-type(-n+8) { animation: rise var(--t-slow) var(--ease-out) both; animation-delay: calc(var(--i, 0) * var(--stagger)); }

  /* The reader */
  .read { position: absolute; top: var(--top); bottom: var(--bottom); left: 0; right: var(--right); overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;
    padding: 6px var(--side) 40px; box-sizing: border-box; scrollbar-width: none;
    -webkit-mask-image: linear-gradient(transparent, #000 14px, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(transparent, #000 14px, #000 calc(100% - 28px), transparent); }
  .read::-webkit-scrollbar { display: none; }
  .wrap { display: grid; grid-template-columns: minmax(0, 660px); column-gap: 64px; }
  .side { display: none; }
  .read header { padding: 10px 0 22px; border-bottom: 1px solid var(--ink); }
  .read header h1 { margin: 14px 0 0; font-family: var(--display, var(--sans)); font-size: clamp(22px, 5.6vw, 34px); line-height: 1.3; letter-spacing: -.02em; font-weight: 700; text-wrap: balance; }
  .read header p { margin: 12px 0 0; font-size: 15px; line-height: 1.65; color: var(--soft); }
  .since { margin-top: 16px !important; padding-top: 12px; border-top: 1px solid var(--rule); font-size: 13.5px !important; color: var(--mute) !important; }
  .since b { color: var(--ink); font-weight: 600; margin-right: .5em; }
  article { display: grid; grid-template-columns: 2.1em 1fr; column-gap: 4px; padding: 22px 0 24px; border-bottom: 1px solid var(--rule); }
  article > .num { font-size: 24px; line-height: 1.1; color: var(--mute); }
  @media (max-width: 879px) { article { display: block; } article > .num { display: block; font-size: 22px; margin-bottom: 6px; } }
  article.w3 > .num { color: var(--mark); }
  .meta { font-size: 12.5px; color: var(--mute); letter-spacing: .02em; display: flex; flex-wrap: wrap; gap: 0 .8em; }
  .meta .area { color: var(--ink); font-weight: 600; }
  .fresh .meta::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--mark); align-self: center; margin-right: -.3em; }
  article h2 { margin: 6px 0 0; font-size: 18.5px; line-height: 1.4; letter-spacing: -.012em; font-weight: 680; }
  article.w1 h2 { font-size: 16.5px; font-weight: 640; }
  article .ctx { margin: 9px 0 0; font-size: 15px; line-height: 1.66; color: var(--soft); }
  article ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 5px; }
  article li { position: relative; padding-left: 1em; font-size: 14px; line-height: 1.55; color: var(--soft); font-variant-numeric: tabular-nums; }
  article li::before { content: "–"; position: absolute; left: 0; color: var(--mute); }
  .mean { margin: 14px 0 0; font-size: 15px; line-height: 1.62; }
  .mean b { display: block; font-size: 12px; letter-spacing: .06em; font-weight: 650; margin-bottom: 3px; }
  .mean.unsure { color: var(--soft); font-style: italic; }
  .mean.unsure b { font-style: normal; color: var(--mark); }
  .links { margin-top: 13px; display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13.5px; }
  .links a { display: inline-block; text-decoration: none; border-bottom: 1px solid var(--rule); padding: 3px 0; font-weight: 600; }
  .links a.also { font-weight: 450; color: var(--mute); }
  .foot { padding: 22px 0 0; font-size: 12.5px; line-height: 1.7; color: var(--mute); }

  @media (min-width: 880px) {
    :root { --side: max(48px, 8vw); }
    .cover { top: calc(var(--top) + 2vh); bottom: calc(var(--bottom) - 40px); }
    /* The chain as a track across the cover: every part a station, today's events standing on theirs. */
    .cover .mast { gap: 0; flex: 1; display: flex; flex-direction: column; }
    .cover .chain { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; margin: auto 0 clamp(20px, 5vh, 56px); padding-top: 28px; font-size: 13px; }
    .lede { font-size: clamp(40px, 4.6vw, 72px); }
    .cover .chain li { position: relative; padding-top: 22px; white-space: normal; padding-right: 10px; }
    .cover .chain li::after { content: "" !important; margin: 0 !important; position: absolute; top: 5px; left: 0; right: 0; height: 1px; background: var(--rule); }
    .cover .chain li i { display: block; position: absolute; top: 0; left: 0; width: 11px; height: 11px; border-radius: 50%; background: var(--paper); border: 1px solid var(--mute); box-sizing: border-box; z-index: 1; }
    .cover .chain li.hit i { background: var(--ink); border-color: var(--ink); }
    .cover .chain li.run::after { background: var(--ink); height: 2px; top: 4.5px; }
    .cover .chain sup { position: absolute; top: -26px; left: 0; font-size: 20px; letter-spacing: .06em; margin: 0; }
    .story { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(260px, .65fr); column-gap: 6vw; row-gap: 20px; align-items: end; }
    .story .lede { grid-column: 1; }
    .story .context { grid-column: 1; }
    .story .toc { grid-column: 2; grid-row: 1 / span 2; align-self: end; margin: 0; }
    .toc li { font-size: 16px; }
    .read { padding-left: var(--side); }
    .wrap { grid-template-columns: minmax(0, 660px) minmax(200px, 280px); }
    .side { display: block; position: sticky; top: 16px; align-self: start; padding-top: 12px; border-top: 2px solid var(--ink); margin-top: 10px; }
    .side .chain { flex-direction: column; flex-wrap: nowrap; align-items: stretch; gap: 0; font-size: 13.5px; }
    .side .chain li { padding: 7px 0; border-bottom: 1px solid var(--rule); display: flex; justify-content: space-between; }
    .side .chain li::after { content: none !important; }
    .side h3 { margin: 0 0 6px; font-size: 11.5px; letter-spacing: .08em; color: var(--mute); font-weight: 600; }
    .side .chain sup { font-size: 12px; }
    article { grid-template-columns: 3em 1fr; }
    article > .num { font-size: 30px; }
    article h2 { font-size: 21px; }
    article.w1 h2 { font-size: 18px; }
  }
  @media (max-height: 760px) and (max-width: 879px) { .toc li:nth-child(n+4) { display: none; } }
  @media (max-height: 640px) and (max-width: 879px) { .toc { display: none; } }
  @media (prefers-reduced-motion: reduce) { body.turned .read article { animation: none; } }
</style></head>
<body>
  <section class="face front" aria-label="${esc(subject)}"><canvas class="open" data-open aria-hidden="true"></canvas><canvas class="open code" data-open-code aria-hidden="true" hidden></canvas><div class="cover">
    <div class="mast set"><div class="kicker"><span class="badge" data-badge hidden></span><b>${esc(subject)}</b><span data-day></span><span data-status></span></div><ol class="chain" data-chain></ol></div>
    <div class="story">
      <h1 class="lede set" data-lede></h1>
      <p class="context set" data-context></p>
      <div class="deck set" data-deck></div>
      <ol class="toc" data-toc></ol>
    </div>
  </div></section>
  <section class="face back" aria-hidden="true"><div class="read"><div class="wrap"><div class="col" data-read></div><aside class="side" data-side></aside></div></div></section>
<script>${MOTION_JS}</script>
<script>${OPENING_JS}</script>
<script>
(function () {
  var L = ${JSON.stringify(L)}, SUBJECT = ${JSON.stringify(subject)}, WORKER_SRC = ${JSON.stringify(OPENING_WORKER_JS)};
  var data = window.__INITIAL_DATA__ || {}, items = Array.isArray(data.items) ? data.items.slice() : [];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\\./, ''); } catch (e) { return ''; } }
  function https(u) { try { return new URL(u).protocol === 'https:'; } catch (e) { return false; } }
  function day(s, long) { var t = Date.parse(s); if (isNaN(t)) return ''; return new Date(t).toLocaleDateString(L.locale, long ? { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC' } : { month: 'long', day: 'numeric', timeZone: 'UTC' }); }
  function weight(it) { var w = Number(it.weight); return w === 3 || w === 2 ? w : 1; }
  // Heaviest first; among equals, a fresh one first, then the order written.
  items = items.map(function (it, i) { return { it: it, i: i }; }).sort(function (a, b) { return weight(b.it) - weight(a.it) || (b.it.fresh ? 1 : 0) - (a.it.fresh ? 1 : 0) || a.i - b.i; }).map(function (x) { return x.it; });
  var first = !data.since || data.since === 'first';

  // The tiffin's kit (tiffin puts it into the data when it serves the page, src/make/briefkit.ts): colors, display face,
  // the badge. Each value is checked again here; a page with no kit keeps the paper it has.
  (function (K) {
    var HEX = /^#[0-9a-f]{6}$/i, root = document.documentElement.style;
    if (!K || ['ground', 'surface', 'ink', 'accent', 'accentSoft'].some(function (c) { return typeof K[c] !== 'string' || !HEX.test(K[c]); })) return;
    root.setProperty('--paper', K.ground); root.setProperty('--surface', K.surface); root.setProperty('--ink', K.ink);
    root.setProperty('--mark', K.accent); root.setProperty('--top-line', K.accent); root.setProperty('--accent-soft', K.accentSoft);
    root.setProperty('--soft', 'color-mix(in srgb, ' + K.ink + ' 82%, ' + K.ground + ')'); root.setProperty('--mute', 'color-mix(in srgb, ' + K.ink + ' 56%, ' + K.ground + ')');
    root.setProperty('--rule', 'color-mix(in srgb, ' + K.ink + ' 18%, ' + K.ground + ')');
    if (typeof K.fontDisplay === 'string' && /^[A-Za-z0-9 ]{1,40}$/.test(K.fontDisplay)) root.setProperty('--display', '"' + K.fontDisplay + '", var(--sans)');
    var b = document.querySelector('[data-badge]');
    if (typeof K.crestUrl === 'string' && /^assets\\/[a-z0-9_-]+\\.(png|jpe?g|webp|gif|avif)$/i.test(K.crestUrl)) { var img = el('img'); img.src = K.crestUrl; img.alt = ''; b.appendChild(img); }
    else b.textContent = String(K.badgeLabel || '').slice(0, 4);
    b.hidden = false;
  })(data.kit);

  // Blocks: each is data the sources gave, drawn as its own module; words are set as text, never as markup.
  var blocks = (Array.isArray(data.blocks) ? data.blocks : []).filter(function (b) { return b && typeof b === 'object' && !Array.isArray(b); }).slice(0, 4);
  function block(b) {
    var d = el('div', 'blk ' + (b.type === 'hero_match' ? 'match' : b.type === 'standings_mini' ? 'standings' : 'metrics')); d.setAttribute('data-block', String(b.type));
    if (b.type === 'hero_match') {
      var k = el('div', 'k'); if (b.competition) k.appendChild(el('span', '', b.competition)); if (b.at) k.appendChild(el('span', '', day(b.at))); d.appendChild(k);
      var row = el('div', 'row'); row.appendChild(el('span', 'team', b.home));
      var sc = b.score && typeof b.score === 'object' ? b.score : null, mid;
      if (sc && b.status !== 'upcoming') {
        // The score stays behind a tap: a result is not pushed at someone who has not looked yet.
        mid = el('button', 'veil'); mid.type = 'button'; mid.setAttribute('aria-label', L.score); mid.setAttribute('aria-pressed', 'false');
        mid.appendChild(el('span', '', sc.home + ' – ' + sc.away));
        mid.addEventListener('click', function () { mid.setAttribute('aria-pressed', mid.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); });
      } else mid = el('span', 'mid', 'vs');
      row.appendChild(mid); row.appendChild(el('span', 'team', b.away)); d.appendChild(row);
    } else if (b.type === 'standings_mini') {
      if (b.title) d.appendChild(el('div', 'k', b.title));
      var t = el('div', 'table'); (Array.isArray(b.rows) ? b.rows : []).slice(0, 6).forEach(function (r, i) { var tr = el('div', 'r' + (r.mine === true ? ' mine' : '')); tr.appendChild(el('span', '', i + 1)); tr.appendChild(el('span', '', r.name)); tr.appendChild(el('span', '', r.played)); tr.appendChild(el('span', '', r.points)); t.appendChild(tr); }); d.appendChild(t);
    } else {
      var st = el('div', 'strip'); (Array.isArray(b.metrics) ? b.metrics : []).slice(0, 4).forEach(function (m) { var c = el('div', 'm'); c.appendChild(el('span', 'num', m.value)); c.appendChild(el('small', '', m.label)); if (m.delta) c.appendChild(el('em', '', m.delta)); st.appendChild(c); }); d.appendChild(st);
    }
    return d;
  }
  var KNOWN = { hero_match: 1, standings_mini: 1, metric_strip: 1 };
  blocks = blocks.filter(function (b) { return KNOWN[b.type] === 1; });
  if (blocks.length) { document.body.classList.add('has-deck'); document.querySelector('[data-deck]').appendChild(block(blocks[0])); } else document.querySelector('[data-deck]').remove();

  // The cover.
  // The subject's parts in the order they connect, each marked with the events that touched it today.
  var parts = (Array.isArray(data.parts) ? data.parts : []).filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 8);
  function hit(name) { return items.some(function (it) { return it.area === name; }); }
  function chain(into) {
    parts.forEach(function (name, j) {
      var hits = []; items.forEach(function (it, i) { if (it.area === name) hits.push(i + 1); });
      // A stretch between two parts that both moved is drawn as one line: what moved together reads together.
      var li = el('li', (hits.length ? 'hit' : '') + (hits.length && j + 1 < parts.length && hit(parts[j + 1]) ? ' run' : ''), name); li.insertBefore(el('i'), li.firstChild); if (hits.length) li.appendChild(el('sup', '', hits.join(' '))); into.appendChild(li);
    });
  }
  chain(document.querySelector('[data-chain]'));
  document.querySelector('[data-day]').textContent = day(data.asOf, true);
  document.querySelector('[data-status]').textContent = first ? L.first.split(' · ')[0] : L.since;
  document.querySelector('[data-lede]').textContent = data.lede || (items[0] && items[0].title) || SUBJECT;
  document.querySelector('[data-context]').textContent = data.context || '';
  var toc = document.querySelector('[data-toc]');
  items.slice(0, 5).forEach(function (it, i) { var li = el('li', 'w' + weight(it)), t = el('span'); li.appendChild(el('span', 'num', i + 1)); if (it.area) t.appendChild(el('small', '', it.area)); t.appendChild(document.createTextNode(it.title)); li.appendChild(t); toc.appendChild(li); });

  // The reader.
  var col = document.querySelector('[data-read]'), head = el('header');
  var k = el('div', 'kicker'); k.appendChild(el('b', '', SUBJECT)); k.appendChild(el('span', '', day(data.asOf, true) + ' ' + L.asOf)); k.appendChild(el('span', '', items.length + (L.events === 'events' ? ' ' : '') + L.events)); head.appendChild(k);
  head.appendChild(el('h1', '', data.lede || SUBJECT));
  if (data.context) head.appendChild(el('p', '', data.context));
  var s = el('p', 'since');
  if (first) s.textContent = L.first; else { s.appendChild(el('b', '', L.since)); s.appendChild(document.createTextNode(String(data.since))); }
  head.appendChild(s); col.appendChild(head);
  if (blocks.length) { var deck = el('div', 'deck'); deck.style.marginTop = '18px'; blocks.forEach(function (b) { deck.appendChild(block(b)); }); col.appendChild(deck); }
  items.forEach(function (it, i) {
    var a = el('article', 'w' + weight(it) + (it.fresh ? ' fresh' : '')), body = el('div'); a.id = 'e' + (i + 1);
    a.appendChild(el('span', 'num', i + 1));
    var m = el('div', 'meta'); if (it.area) m.appendChild(el('span', 'area', it.area)); if (it.at) m.appendChild(el('span', '', day(it.at))); if (it.source) m.appendChild(el('span', '', host(it.source))); body.appendChild(m);
    body.appendChild(el('h2', '', it.title));
    if (it.context) body.appendChild(el('p', 'ctx', it.context));
    var facts = (Array.isArray(it.facts) ? it.facts : []).filter(function (f) { return typeof f === 'string' && f.trim(); });
    if (facts.length) { var ul = el('ul'); facts.forEach(function (f) { ul.appendChild(el('li', '', f)); }); body.appendChild(ul); }
    if (it.why) { var sure = it.sure === true, p = el('p', 'mean' + (sure ? '' : ' unsure')); p.appendChild(el('b', '', sure ? L.meaning : L.reading + ' · ' + L.unsure)); p.appendChild(document.createTextNode(it.why)); body.appendChild(p); }
    var links = el('div', 'links');
    if (https(it.source)) { var o = el('a', '', host(it.source) + ' ↗'); o.href = it.source; links.appendChild(o); }
    (Array.isArray(it.also) ? it.also : []).filter(https).slice(0, 4).forEach(function (u) { var x = el('a', 'also', host(u) + ' ↗'); x.href = u; links.appendChild(x); });
    if (links.childNodes.length) body.appendChild(links);
    a.appendChild(body); a.style.setProperty('--i', Math.min(i, 7)); col.appendChild(a);
  });
  var hosts = []; items.forEach(function (it) { [it.source].concat(Array.isArray(it.also) ? it.also : []).forEach(function (u) { var h = host(u); if (h && hosts.indexOf(h) < 0) hosts.push(h); }); });
  Array.prototype.forEach.call(col.querySelectorAll('.links a'), window.tiffinMotion.press);
  col.appendChild(el('p', 'foot', L.sources + ' · ' + hosts.join(' · ')));
  // Wide screens: the chain stays beside the reading, and a part tapped goes to its first event.
  if (parts.length) { var side = document.querySelector('[data-side]'), sc = el('ol', 'chain'); side.appendChild(el('h3', '', L.parts)); chain(sc); side.appendChild(sc);
    Array.prototype.forEach.call(sc.children, function (li, j) { var at = -1; items.forEach(function (it, i) { if (at < 0 && it.area === parts[j]) at = i + 1; }); if (at > 0) { li.style.cursor = 'pointer'; li.addEventListener('click', function () { document.getElementById('e' + at).scrollIntoView({ behavior: 'smooth', block: 'start' }); }); } }); }

  // Time: the cover sets in, holds, and at D seconds the page turns to the reader. Held, it waits; sought, it goes there.
  // The opening plays first: the page's own choreography if it wrote one, else the default of the same layers; 2.5 to 3.5 s,
  // a tap skips it, reduced motion shows its end. The cover sets in after it, and the page turns 6.5 s after that.
  var cv = document.querySelector('[data-open]'), g = cv.getContext('2d'), cs = getComputedStyle(document.documentElement);
  var theme = { ground: cs.getPropertyValue('--paper').trim(), ink: cs.getPropertyValue('--ink').trim(), accent: cs.getPropertyValue('--mark').trim(), sans: cs.getPropertyValue('--sans').trim(), display: cs.getPropertyValue('--display').trim() || cs.getPropertyValue('--sans').trim() };
  var kitIn = data.kit && typeof data.kit === 'object' ? data.kit : {}, texts = { subject: SUBJECT, lede: data.lede || SUBJECT };
  var spec = window.tiffinOpening.clean(data.opening, [], texts) || window.tiffinOpening.fallback(theme, SUBJECT, typeof kitIn.badgeLabel === 'string' ? kitIn.badgeLabel.slice(0, 4) : '');
  // A choreography written as code runs in a worker with an offscreen canvas, apart from the page and the app; if the
  // browser cannot, or the code fails, the score (or the default) plays instead.
  var opened = data.opening && typeof data.opening === 'object' && typeof data.opening.code === 'string' && data.opening.code.length <= 6000 ? data.opening : null, wk = null, wcv = document.querySelector('[data-open-code]');
  var OPEN = opened ? Math.min(3.5, Math.max(2.5, Number(opened.dur) || 3.2)) : spec.dur, D = OPEN + 6.5, t = 0, held = false, last = 0, back = document.querySelector('.back');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) t = OPEN;
  function endWorker() { if (wk) { wk.terminate(); wk = null; } wcv.hidden = true; }
  if (opened && window.Worker && wcv.transferControlToOffscreen) {
    try {
      var r0 = window.devicePixelRatio || 1; wcv.width = Math.round(innerWidth * r0); wcv.height = Math.round(innerHeight * r0);
      var off = wcv.transferControlToOffscreen(); wk = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })));
      wk.onmessage = function (e) { if (e.data && e.data.error) { endWorker(); show(); } };
      wk.onerror = function () { endWorker(); show(); };
      wk.postMessage({ init: 1, canvas: off, code: opened.code }, [off]);
    } catch (err) { endWorker(); }
  }
  function sized() { var r = window.devicePixelRatio || 1, w = Math.round(innerWidth * r), h = Math.round(innerHeight * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  [cv, wcv].forEach(function (c) { c.addEventListener('click', function () { if (t < OPEN) { t = OPEN; show(); } }); });
  function show() {
    var M = window.tiffinMotion, u = t - OPEN;
    if (t >= OPEN) { cv.hidden = true; endWorker(); }
    else if (wk) { var r = window.devicePixelRatio || 1; wcv.hidden = false; cv.hidden = true; wk.postMessage({ t: t, W: Math.round(innerWidth * r), H: Math.round(innerHeight * r), th: theme }); }
    else { sized(); window.tiffinOpening.paint(g, spec, t, cv.width, cv.height, theme); cv.hidden = false; }
    M.reveal([document.querySelector('.mast')], u, { start: 0 });
    M.reveal([document.querySelector('.lede')], u, { start: .12 });
    M.reveal([document.querySelector('.context')], u, { start: .3 });
    M.reveal(document.querySelectorAll('.cover .deck'), u, { start: .38 });
    M.reveal(document.querySelectorAll('.toc li'), u, { start: .5, step: .05, dur: .5, rise: 8 });
    var turned = t >= D; document.body.classList.toggle('turned', turned); back.setAttribute('aria-hidden', turned ? 'false' : 'true');
    if (window.tiffinTime) window.tiffinTime(t, D);
  }
  function frame(ms) { if (last && !held && t < D) { t = Math.min(D, t + Math.min(.1, (ms - last) / 1000)); show(); } last = ms; requestAnimationFrame(frame); }
  addEventListener('tiffinhold', function () { held = true; });
  addEventListener('tiffinresume', function () { held = false; });
  addEventListener('tiffinseek', function (e) { t = Math.max(0, Math.min(D, e.detail.t)); show(); });
  show(); requestAnimationFrame(frame);
})();
</script>
</body></html>`;
}
