/*
 * The admin's face: one HTML page (/) and its script (/app.js). No framework, no build step, no inline script (the CSP
 * allows scripts from this origin alone). Every value from D1 is put in the page as text nodes, never as HTML.
 */

export const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>tiffin admin</title>
<style>
:root{color-scheme:dark;--bg:#0e0e10;--panel:#161618;--panel2:#1c1c20;--fg:#ecebe8;--dim:#9c9994;--line:#2a2a2e;--on:#e9e2d0;--warn:#f0c27a;--bad:#ef9a9a;--act:#9cc2ff}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg)}
body{font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header.top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;max-width:1280px;margin:0 auto;padding:22px 20px 0}
h1{font-size:20px;font-weight:650;margin:0}
h2{font-size:14px;font-weight:650;margin:30px 0 10px;color:var(--fg)}
.sub{margin:2px 0 0;color:var(--dim);font-size:13px}
.who{color:var(--dim);font-size:13px;text-align:right;word-break:break-all}
main{max-width:1280px;margin:0 auto;padding:16px 20px 72px}
.muted{color:var(--dim);font-size:13px}
.say{min-height:1.2em;margin:10px 0;font-size:14px;color:var(--bad)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;min-width:0}
.card b{display:block;font-size:20px;font-variant-numeric:tabular-nums;font-weight:650;overflow-wrap:anywhere}
.card span{color:var(--dim);font-size:12px}
.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px}
input,select,button{font:inherit;font-size:14px;color:var(--fg);background:#1b1b1f;border:1px solid var(--line);border-radius:9px;min-height:40px;padding:0 11px}
input[type=search]{flex:1 1 280px;min-width:200px}
input[type=text]{flex:1 1 180px;min-width:150px}
input::placeholder{color:#77736d}
button{cursor:pointer}
button:hover:not(:disabled){border-color:#5a5a60}
button:disabled{opacity:.45;cursor:default}
button.pri{background:#2a2a30;border-color:#484850}
button.act{min-height:32px;padding:0 10px;font-size:13px;border-radius:8px;background:#212125;white-space:nowrap}
button.act.bad{color:var(--bad)}
.rankwrap{font-size:12px;color:var(--dim);display:inline-flex;align-items:center;gap:4px}
input.rank{width:64px;min-height:32px;padding:0 6px;text-align:right;font-size:13px}
.tablewrap{overflow-x:auto;border:1px solid var(--line);border-radius:12px;margin-top:12px}
table{width:100%;border-collapse:collapse;min-width:1080px}
th{font-size:12px;color:var(--dim);text-align:left;font-weight:600;padding:9px 10px;border-bottom:1px solid var(--line);background:#121214;position:sticky;top:0}
td{padding:10px;border-bottom:1px solid var(--line);vertical-align:top;font-size:14px}
tr:last-child td{border-bottom:0}
tbody tr:hover td{background:#151518}
.t{font-weight:600;line-height:1.35}
.id{color:var(--dim);font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;word-break:break-all}
.swatch{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:middle;border:1px solid #555}
.badge{display:inline-block;font-size:12px;padding:1px 7px;border-radius:999px;border:1px solid var(--line);margin:1px 4px 1px 0;white-space:nowrap;color:var(--dim)}
.b-lounge{color:#9fd4a5;border-color:#2f5b3a;background:#142318}
.b-warn{color:var(--warn);border-color:#5c4a26;background:#231d12}
.b-bad{color:var(--bad);border-color:#5b2f2f;background:#241414}
.b-pin{color:#c9b8ff;border-color:#43386b;background:#1a1628}
.b-star{color:var(--act);border-color:#2f4766;background:#121b28}
.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.warn{color:var(--warn)}
.acts{display:flex;gap:6px;align-items:center;flex-wrap:nowrap}
.q .acts{flex-wrap:wrap}
.pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;margin-top:10px;font-size:13px;color:var(--dim)}
.q{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:8px;display:grid;gap:6px}
.q small{color:var(--dim);font-size:12px;word-break:break-word}
.q blockquote{margin:0;padding:7px 10px;background:#1d1d21;border-radius:8px;font-size:13px;white-space:pre-wrap;word-break:break-word}
.q pre{margin:0;max-height:180px;overflow:auto;background:#1d1d21;border-radius:8px;padding:8px;font-size:12px;white-space:pre-wrap;word-break:break-word}
.inv{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px 16px}
.inv>div:first-child{min-width:0}
.inv small{display:block}
.gname{color:var(--dim);font-size:12px;font-weight:600;margin:14px 0 2px}
.k{display:grid;grid-template-columns:1fr 170px auto;gap:4px 10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
.k label{min-width:0;font-size:14px}
.k input,.k select{width:100%;text-align:right}
.k small{grid-column:1/-1;color:var(--dim);font-size:12px}
.k[data-off]{opacity:.5}
@media(max-width:700px){th,td{padding:8px 7px}header.top{padding:16px 14px 0}main{padding:12px 14px 56px}}
</style></head>
<body>
<header class="top"><div><h1>tiffin admin</h1><p class="sub">admin.tiffin.club · staging data</p></div><div class="who" id="who"></div></header>
<main id="m"><p class="muted">Loading…</p></main>
<script src="/app.js"></script>
</body></html>`;

export const APP = `(() => {
  var m = document.getElementById('m');
  var who = document.getElementById('who');
  var state = { q: '', status: 'all', cat: '', place: 'all', maker: '', sort: 'made', page: 1, size: 40 };
  var notice = '';

  function add(e, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { for (var i = 0; i < c.length; i++) add(e, c[i]); return; }
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function el(tag, attrs) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, String(v));
    }
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmt(t) { if (!t) return '—'; var d = new Date(t); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function ago(t) { if (!t) return ''; var s = Math.max(0, Math.round((Date.now() - t) / 1000)); if (s < 60) return s + 's ago'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago'; }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function safeColor(c) {
    if (typeof c === 'string' && c.charAt(0) === '#' && c.length >= 4 && c.length <= 9) {
      var okc = true;
      for (var i = 1; i < c.length; i++) if ('0123456789abcdefABCDEF'.indexOf(c.charAt(i)) < 0) okc = false;
      if (okc) return c;
    }
    return '#121110';
  }

  function act(body) {
    notice = '';
    return fetch('/api/action', { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) notice = 'Not done: ' + (j && j.error ? j.error : r.status) + (body.page ? ' · ' + body.page : '');
        });
      })
      .then(load);
  }

  function load() {
    var qs = new URLSearchParams();
    Object.keys(state).forEach(function (k) { qs.set(k, state[k]); });
    return fetch('/api/state?' + qs.toString()).then(function (r) {
      if (!r.ok) { m.replaceChildren(el('p', { class: 'say' }, 'Not available (' + r.status + ').')); return null; }
      return r.json();
    }).then(function (d) { if (d) render(d); });
  }

  function sel(value, options, onChange, label) {
    var s = el('select', { 'aria-label': label });
    options.forEach(function (o) { s.append(el('option', { value: o[0], selected: String(o[0]) === String(value) }, o[1])); });
    s.addEventListener('change', function () { onChange(s.value); state.page = 1; load(); });
    return s;
  }

  function render(d) {
    var c = d.catalog, s = c.summary, parts = [];
    who.textContent = d.actor + ' · ' + d.admins.length + ' admin' + (d.admins.length === 1 ? '' : 's');
    if (notice) parts.push(el('p', { class: 'say', role: 'status' }, notice));

    var beat = d.beat || {};
    parts.push(el('section', { class: 'cards' },
      el('div', { class: 'card' }, el('b', {}, beat.ok ? 'ok' : (beat.code || '—')), el('span', {}, 'beat · ' + fmt(beat.at))),
      el('div', { class: 'card' }, el('b', {}, d.release ? d.release.slice(0, 7) : '—'), el('span', {}, 'release')),
      el('div', { class: 'card' }, el('b', {}, num(s.total)), el('span', {}, 'pages')),
      el('div', { class: 'card' }, el('b', {}, num(s.lounge)), el('span', {}, 'in Lounge')),
      el('div', { class: 'card' }, el('b', {}, num(s.hidden)), el('span', {}, 'hidden')),
      el('div', { class: 'card' }, el('b', {}, num(s.trash)), el('span', {}, 'in Trash')),
      el('div', { class: 'card' }, el('b', {}, num(s.disabled)), el('span', {}, 'taken down')),
      el('div', { class: 'card' }, el('b', {}, num(s.pinned)), el('span', {}, 'pinned')),
      el('div', { class: 'card' }, el('b', {}, num(s.starters)), el('span', {}, 'starters'))
    ));
    if (d.cside) {
      var cs = d.cside;
      var byline = Object.keys(cs.by).map(function (k) { return k + ' ' + cs.by[k] + 's'; }).join(' · ');
      parts.push(el('div', { class: 'card', style: 'margin-top:8px' },
        el('span', { class: 'muted' }, 'C-Side ' + cs.used + ' s today · ' + byline)
      ));
    }

    var inv = d.invites || [];
    parts.push(el('h2', {}, 'Requests · ' + inv.filter(function (i) { return i.state === 'asked'; }).length));
    if (!inv.length) parts.push(el('p', { class: 'muted' }, 'No requests.'));
    inv.forEach(function (i) {
      function answer(on) { act({ act: 'invite', email: i.email, on: on }); }
      parts.push(el('div', { class: 'q inv' },
        el('div', {}, el('b', {}, i.name || i.email), el('small', {}, i.email + ' · ' + ago(i.askedAt))),
        el('div', { class: 'acts' },
          i.state === 'approved' ? el('span', { class: 'badge b-lounge' }, 'Approved') : el('button', { type: 'button', class: 'act', onclick: function () { answer(true); } }, 'Approve'),
          i.state === 'rejected' ? el('span', { class: 'badge b-bad' }, 'Rejected') : el('button', { type: 'button', class: 'act bad', onclick: function () { answer(false); } }, 'Reject')
        )
      ));
    });

    parts.push(el('h2', {}, 'Catalog'));
    var search = el('input', { type: 'search', placeholder: 'Title, page id, maker email or name, tiffin…', value: state.q, 'aria-label': 'Search catalog' });
    function go() { state.q = search.value.trim(); state.page = 1; load(); }
    search.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    var statusOpts = [['all', 'All statuses'], ['lounge', 'In Lounge'], ['out', 'Not in Lounge'], ['pinned', 'Pinned'], ['starter', 'Starter'], ['hidden', 'Hidden'], ['trash', 'In Trash'], ['disabled', 'Taken down']];
    var catOpts = [['', 'All categories']].concat((c.categories || []).map(function (x) { return [x.id, x.label + ' (' + x.count + ')']; }));
    var placeOpts = [['all', 'All places'], ['', 'staging'], ['hermes', 'hermes']];
    var sortOpts = [['made', 'Newest'], ['views', 'Most viewed'], ['remixes', 'Most remixed'], ['reports', 'Most reported'], ['title', 'Title A–Z']];
    var maker = el('input', { type: 'text', placeholder: 'Maker: email, name or id', value: state.maker, 'aria-label': 'Maker' });
    maker.addEventListener('keydown', function (e) { if (e.key === 'Enter') { state.maker = maker.value.trim(); state.page = 1; load(); } });
    parts.push(el('div', { class: 'controls' },
      search,
      el('button', { type: 'button', class: 'pri', onclick: go }, 'Search'),
      sel(state.status, statusOpts, function (v) { state.status = v; }, 'Status'),
      sel(state.cat, catOpts, function (v) { state.cat = v; }, 'Category'),
      sel(state.place, placeOpts, function (v) { state.place = v; }, 'Place'),
      sel(state.sort, sortOpts, function (v) { state.sort = v; }, 'Sort'),
      maker,
      el('button', { type: 'button', onclick: function () { state.maker = maker.value.trim(); state.page = 1; load(); } }, 'Apply maker')
    ));

    var head = el('tr', {},
      el('th', {}, 'Page'), el('th', {}, 'Maker'), el('th', {}, 'Tiffin · category'), el('th', {}, 'State'),
      el('th', { class: 'num' }, 'Views'), el('th', { class: 'num' }, 'Remixes'), el('th', { class: 'num' }, 'Reports'),
      el('th', {}, 'Made'), el('th', {}, 'Actions')
    );
    var tbody = el('tbody');
    if (!c.items.length) tbody.append(el('tr', {}, el('td', { colspan: 9, class: 'muted' }, 'No pages match these filters.')));
    c.items.forEach(function (p) {
      var badges = [];
      if (p.inLounge) badges.push(el('span', { class: 'badge b-lounge' }, 'Lounge'));
      else if (p.loungeAt) badges.push(el('span', { class: 'badge b-warn' }, 'Lounge · hidden'));
      else badges.push(el('span', { class: 'badge' }, 'Not in Lounge'));
      if (p.hiddenAt) badges.push(el('span', { class: 'badge b-warn' }, 'Hidden'));
      if (p.deletedAt) badges.push(el('span', { class: 'badge b-bad' }, 'Trash'));
      if (p.disabledAt) badges.push(el('span', { class: 'badge b-bad' }, 'Taken down'));
      if (p.pinnedAt) badges.push(el('span', { class: 'badge b-pin' }, 'Pinned'));
      if (p.starter) badges.push(el('span', { class: 'badge b-star' }, 'Starter #' + p.starterRank));
      if (p.place === 'hermes') badges.push(el('span', { class: 'badge' }, 'hermes'));
      if (p.origin === 'share') badges.push(el('span', { class: 'badge' }, 'Lounge copy'));

      var acts = el('div', { class: 'acts' });
      if (p.inLounge) acts.append(el('button', { type: 'button', class: 'act', title: 'Take out of the Lounge', onclick: function () { act({ act: 'lounge', page: p.id, on: false }); } }, 'Lounge ↓'));
      else acts.append(el('button', { type: 'button', class: 'act', disabled: (p.disabledAt || p.deletedAt || p.loungeAt) ? true : false, title: p.loungeAt ? 'In the Lounge but hidden or taken down' : 'Send to the Lounge', onclick: function () { act({ act: 'lounge', page: p.id, on: true }); } }, 'Lounge ↑'));
      if (p.deletedAt) acts.append(el('button', { type: 'button', class: 'act', title: 'Restore from Trash', onclick: function () { act({ act: 'trash', page: p.id, on: false }); } }, 'Untrash'));
      else acts.append(el('button', { type: 'button', class: 'act bad', title: 'Move to Trash', onclick: function () { act({ act: 'trash', page: p.id, on: true }); } }, 'Trash'));
      if (p.pinnedAt) acts.append(el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'pin', page: p.id, on: false }); } }, 'Unpin'));
      else acts.append(el('button', { type: 'button', class: 'act', disabled: p.inLounge ? false : true, title: p.inLounge ? 'Pin to the maker page' : 'Only a Lounge page can be pinned', onclick: function () { act({ act: 'pin', page: p.id, on: true }); } }, 'Pin'));
      if (p.starter) {
        var rank = el('input', { type: 'number', min: 0, max: 999, value: p.starterRank, class: 'rank', 'aria-label': 'Starter rank' });
        rank.addEventListener('change', function () { act({ act: 'starter', page: p.id, on: true, rank: Number(rank.value) }); });
        acts.append(el('label', { class: 'rankwrap' }, 'rank ', rank), el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'starter', page: p.id, on: false }); } }, 'Unstar'));
      } else {
        acts.append(el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'starter', page: p.id, on: true, rank: 0 }); } }, 'Starter'));
      }

      tbody.append(el('tr', {},
        el('td', {},
          el('div', { class: 't' }, el('i', { class: 'swatch', style: 'background:' + safeColor(p.color) }), p.title || '(untitled)'),
          el('div', { class: 'id' }, p.id + (p.remixedFrom ? ' · remix of ' + p.remixedFrom : '')),
          p.subtitle ? el('div', { class: 'muted' }, p.subtitle) : null
        ),
        el('td', {}, el('div', {}, p.makerName || '—'), el('div', { class: 'muted' }, p.makerEmail || p.makerId || '')),
        el('td', {}, el('div', {}, p.tiffin || '—'), el('div', { class: 'muted' }, p.category || '—')),
        el('td', {}, badges),
        el('td', { class: 'num' }, num(p.views)),
        el('td', { class: 'num' }, num(p.remixes)),
        el('td', { class: 'num' }, p.reports ? el('b', { class: 'warn' }, num(p.reports)) : '0'),
        el('td', {}, fmt(p.madeAt), el('div', { class: 'muted' }, ago(p.madeAt))),
        el('td', {}, acts)
      ));
    });
    parts.push(el('div', { class: 'tablewrap' }, el('table', {}, el('thead', {}, head), tbody)));
    parts.push(el('div', { class: 'pager' },
      el('span', {}, num(c.total) + ' pages · page ' + c.page + ' / ' + c.pages),
      el('button', { type: 'button', disabled: c.page <= 1, onclick: function () { state.page = c.page - 1; load(); } }, '← Prev'),
      el('button', { type: 'button', disabled: c.page >= c.pages, onclick: function () { state.page = c.page + 1; load(); } }, 'Next →')
    ));

    var rv = d.review || { queue: [], appeals: [], uploads: [] };
    parts.push(el('h2', {}, 'Reports · ' + rv.queue.length));
    if (!rv.queue.length) parts.push(el('p', { class: 'muted' }, 'No open reports.'));
    rv.queue.forEach(function (q) {
      var why = el('select', { 'aria-label': 'Reason' });
      var keys = Object.keys(q.reasons);
      if (keys.indexOf('other') < 0) keys.push('other');
      keys.forEach(function (r) { why.append(el('option', { value: r }, r)); });
      parts.push(el('div', { class: 'q' },
        el('b', {}, (q.title || q.page) + (q.reasons.child ? ' · child safety' : '') + (q.held ? ' · held from the Lounge' : '')),
        el('small', {}, q.page + (q.up ? '' : ' · already down') + ' · ' + q.reports + ' report' + (q.reports === 1 ? '' : 's') + ' · ' + Object.keys(q.reasons).map(function (k) { return k + ' ' + q.reasons[k]; }).join(', ')),
        q.notes.map(function (n) { return el('blockquote', {}, n); }),
        el('div', { class: 'acts' },
          el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'decide', page: q.page, decision: 'keep' }); } }, 'Keep'),
          why,
          el('button', { type: 'button', class: 'act bad', onclick: function () { act({ act: 'decide', page: q.page, decision: 'disable', reason: why.value }); } }, 'Take down')
        )
      ));
    });

    var looks = rv.looks || [], failed = rv.failed || [];
    parts.push(el('h2', {}, 'To play on a phone · ' + looks.length));
    if (!looks.length) parts.push(el('p', { class: 'muted' }, 'Nothing waits.'));
    looks.forEach(function (l) {
      var left = Math.round((l.since + 86400000 - d.now) / 3600000);
      var say = function (s) { return function () { act({ act: 'look', page: l.page, at: l.at, says: s }); }; };
      parts.push(el('div', { class: 'q' },
        el('b', {}, el('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.title || l.page)),
        el('small', {}, l.page + ' · ' + (l.change ? 'a change of a work in the Lounge' : 'for the Lounge') + ' · ' + (left > 0 ? left + ' h left' : 'late by ' + -left + ' h')),
        el('div', { class: 'acts' },
          el('button', { type: 'button', class: 'act', onclick: say('plays') }, 'It plays'),
          el('button', { type: 'button', class: 'act bad', onclick: say('fails') }, 'It does not'),
          el('button', { type: 'button', class: 'act', onclick: say('again') }, 'Try the browser again')
        )
      ));
    });

    parts.push(el('h2', {}, 'In the Lounge, did not pass · ' + failed.length));
    if (!failed.length) parts.push(el('p', { class: 'muted' }, 'None.'));
    failed.forEach(function (f) {
      parts.push(el('div', { class: 'q' },
        el('b', {}, el('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer' }, f.title || f.page)),
        f.says.slice(0, 3).map(function (s) { return el('blockquote', {}, s); }),
        el('div', { class: 'acts' }, el('button', { type: 'button', class: 'act bad', onclick: function () { act({ act: 'lounge', page: f.page, on: false }); } }, 'Take out of the Lounge'))
      ));
    });

    parts.push(el('h2', {}, 'Take-down appeals · ' + rv.appeals.length));
    if (!rv.appeals.length) parts.push(el('p', { class: 'muted' }, 'No waiting appeals.'));
    rv.appeals.forEach(function (a) {
      parts.push(el('div', { class: 'q' },
        el('b', {}, a.title || a.page),
        el('small', {}, a.page + ' · taken down for ' + a.reason + ' by ' + a.by + ' · ' + fmt(a.at)),
        el('blockquote', {}, a.note),
        el('div', { class: 'acts' },
          el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'appeal', page: a.page, outcome: 'restore' }); } }, 'Restore'),
          el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'appeal', page: a.page, outcome: 'uphold' }); } }, 'Uphold')
        )
      ));
    });

    parts.push(el('h2', {}, 'Refused uploads appealed · ' + rv.uploads.length));
    if (!rv.uploads.length) parts.push(el('p', { class: 'muted' }, 'No waiting upload appeals.'));
    rv.uploads.forEach(function (u) {
      parts.push(el('div', { class: 'q' },
        el('b', {}, u.code + ' · ' + fmt(u.at)),
        el('small', {}, 'sha ' + u.sha + ' · person ' + u.person + ' · says: ' + u.says),
        el('blockquote', {}, u.note),
        u.sent ? el('pre', {}, u.sent) : null,
        el('div', { class: 'acts' },
          el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'upload', sha: u.sha, person: u.person, outcome: 'allow' }); } }, 'Allow'),
          el('button', { type: 'button', class: 'act', onclick: function () { act({ act: 'upload', sha: u.sha, person: u.person, outcome: 'uphold' }); } }, 'Uphold')
        )
      ));
    });

    parts.push(el('h2', {}, 'Knobs'));
    ['model', 'motion', 'limits'].forEach(function (g) {
      parts.push(el('div', { class: 'gname' }, g));
      d.knobs.filter(function (k) { return k.group === g; }).forEach(function (k) {
        var input;
        if (k.kind === 'choice') {
          input = el('select', { 'aria-label': k.label });
          k.choices.forEach(function (ch) { input.append(el('option', { value: ch, selected: ch === k.value }, ch)); });
          input.addEventListener('change', function () { act({ act: 'knob', key: k.key, value: input.value }); });
        } else {
          input = el('input', { type: 'number', inputmode: 'numeric', min: k.min, max: k.max, value: k.value, 'aria-label': k.label });
          input.addEventListener('change', function () { act({ act: 'knob', key: k.key, value: Number(input.value) }); });
        }
        var row = el('div', { class: 'k', 'data-off': k.applies === false },
          el('label', {}, k.label), input,
          el('small', {}, 'from ' + k.from + (k.setBy ? ' · ' + k.setBy : '') + (k.setAt ? ' · ' + fmt(k.setAt) : '') + (k.applies === false ? ' · does not apply on production' : ''))
        );
        if (k.from === 'panel') row.append(el('button', { type: 'button', class: 'act', title: 'Back to ' + k.dflt, onclick: function () { act({ act: 'knob', key: k.key, value: null }); } }, 'Reset'));
        parts.push(row);
      });
    });

    m.replaceChildren.apply(m, parts);
  }

  load();
})();`;
