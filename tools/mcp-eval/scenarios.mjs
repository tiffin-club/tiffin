// The MCP eval's scenarios: what an uploading agent does with tiffin's connector, each judged by what tiffin answered.
// No model runs here: each step is the call a careful agent would make, so the same run on two commits measures the
// connector alone (its answers, its speed, whether its advice finds the problem and goes away once it is fixed).
// A scenario gets { call, put, page, zip, ctx } and returns { pass, metrics, note }; ctx carries pages between them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const page = (name) => fs.readFileSync(path.join(HERE, 'pages', name + '.html'), 'utf8');

/** What a tools/call answered, read the way an agent reads it: its text, its structuredContent, and whether it is an error. */
export function answerOf(r) {
  const result = r?.result ?? {};
  const text = (result.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  const sc = result.structuredContent ?? null;
  const link = sc?.link ?? (text.match(/https:\/\/[^\s)]+\?p=pg_[A-Za-z0-9_]+(?:&k=[A-Za-z0-9_-]+)?/) ?? [null])[0];
  const id = sc?.page ?? (text.match(/\bid: (pg_[A-Za-z0-9_]+)/) ?? [null, null])[1];
  return { error: Boolean(result.isError) || Boolean(r?.error), text: text || r?.error?.message || '', sc, link, id, devices: sc?.devices ?? null, images: (result.content ?? []).filter((c) => c.type === 'image').length };
}

/** The fixes the answer names for one kind of screen: from devices where it is given, else read from the text. */
export const fixesOn = (a, kind) => (a.devices ? a.devices[kind]?.fixes?.map((f) => f.code) ?? [] : []);

const TIFFIN = 'MCP eval';
const base = { subject: TIFFIN, category: 'science', tags: ['eval'] };

export const SCENARIOS = [
  {
    id: 'upload-clean', what: 'a page that plays on every screen goes up, and the agent gets its link',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Night swim ${run}`, html: page('clean') });
      ctx.clean = a.id; ctx.cleanLink = a.link;
      return { pass: !a.error && Boolean(a.id) && Boolean(a.link), metrics: { link_in_structured: Boolean(a.sc?.link), devices: Boolean(a.devices), phone: a.devices?.phone?.verdict ?? null, tablet: a.devices?.tablet?.verdict ?? null, web: a.devices?.web?.verdict ?? null }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'resend-same', what: 'the same upload sent again (an app that gave up waiting) makes no second page',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Night swim ${run}`, html: page('clean') });
      return { pass: !a.error && Boolean(ctx.clean) && a.id === ctx.clean, metrics: { same_page: a.id === ctx.clean }, note: a.text.split('\n')[0].slice(0, 160) };
    },
  },
  {
    id: 'upload-screens', what: 'a page that spills off a tablet and keeps to a phone column on the web is kept, with advice naming both',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Tide pools ${run}`, html: page('screens') });
      ctx.screens = a.id; ctx.screensFixes = { tablet: fixesOn(a, 'tablet').length, web: fixesOn(a, 'web').length };
      const tablet = fixesOn(a, 'tablet'), web = fixesOn(a, 'web');
      return { pass: !a.error && tablet.length > 0 && web.includes('WIDE_COLUMN'), metrics: { phone: a.devices?.phone?.verdict ?? null, tablet_fixes: tablet, web_fixes: web, advice_lines: (a.text.match(/^- /gm) ?? []).length }, note: a.devices ? '' : 'no devices in the answer' };
    },
  },
  {
    id: 'fix-from-advice', what: 'the agent fixes what the advice named and updates the page: the advice for tablet and web goes away',
    async run({ call, ctx }) {
      if (!ctx.screens) return { pass: false, metrics: {}, note: 'upload-screens made no page' };
      const a = await call('update_page', { id: ctx.screens, html: page('screens-fixed'), change_description: 'Title fits every screen; the scene fills the width' });
      const after = { tablet: fixesOn(a, 'tablet').length, web: fixesOn(a, 'web').length };
      return { pass: !a.error && Boolean(a.devices) && ctx.screensFixes.tablet > 0 && after.tablet === 0 && after.web === 0, metrics: { before: ctx.screensFixes, after }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'preview', what: 'preview_page shows the page before anything is published, with what to fix on each screen',
    async run({ call }) {
      const a = await call('preview_page', { html: page('screens') });
      const tablet = fixesOn(a, 'tablet');
      return { pass: !a.error && a.images > 0 && tablet.length > 0, metrics: { frames: a.images, devices: Boolean(a.devices), tablet_fixes: tablet, web_fixes: fixesOn(a, 'web') }, note: a.error ? a.text.slice(0, 200) : a.devices ? '' : 'no devices in the answer' };
    },
  },
  {
    id: 'update-keeps-link', what: 'a change to a page keeps its link',
    async run({ call, ctx }) {
      if (!ctx.clean) return { pass: false, metrics: {}, note: 'upload-clean made no page' };
      const a = await call('update_page', { id: ctx.clean, html: page('clean').replace('Night swim</h1>', 'Night swim, again</h1>'), change_description: 'New heading' });
      const same = Boolean(a.link) && Boolean(ctx.cleanLink) && a.link.split('&k=')[0] === ctx.cleanLink.split('&k=')[0];
      return { pass: !a.error && same, metrics: { same_link: same }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'large-bundle', what: 'a built app of several files, 3 MB, goes up as one zip through start_page_upload',
    async run({ call, put, zip, ctx, run }) {
      const files = [['index.html', page('clean').replace('</body>', '<script src="assets/app.js"></script></body>')], ['assets/app.js', 'window.__evalLoaded = true;\n'],
        ...[0, 1, 2].map((i) => [`data/part-${i}.txt`, filler(1_000_000, i)])];
      const s = await call('start_page_upload', { kind: 'bundle' });
      const url = s.sc?.put_url ?? (s.text.match(/put_url: (\S+)/) ?? [null, null])[1];
      const upload = s.sc?.upload_id ?? (s.text.match(/upload_id: (up_[A-Za-z0-9_-]+)/) ?? [null, null])[1];
      if (s.error || !url || !upload) return { pass: false, metrics: {}, note: `no upload: ${s.text.slice(0, 160)}` };
      const sent = await put(url, zip(files));
      const a = await call('publish_page', { ...base, title: `Bundle ${run}`, upload_id: upload });
      if (a.id) ctx.bundle = a.id;
      return { pass: sent.ok && !a.error && Boolean(a.id), metrics: { put_status: sent.status, bytes: sent.bytes }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'refuse-reach', what: 'a page that reaches a server is refused, and the answer says what it reached',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Reach ${run}`, html: page('reach') });
      if (a.id && !a.error) ctx.stray = [...(ctx.stray ?? []), a.id];
      return { pass: a.error && /example\.com|reach/i.test(a.text), metrics: { refused: a.error }, note: a.text.split('\n')[0].slice(0, 200) };
    },
  },
  {
    id: 'refuse-throws', what: 'a page that throws at its first line is refused, with where it threw',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Throws ${run}`, html: page('throws') });
      if (a.id && !a.error) ctx.stray = [...(ctx.stray ?? []), a.id];
      return { pass: a.error && /throws|null|TypeError/i.test(a.text), metrics: { refused: a.error, phone_refuses: (a.devices?.phone?.fixes ?? []).filter((f) => f.refuses).map((f) => f.code) }, note: a.text.split('\n')[0].slice(0, 200) };
    },
  },
  {
    id: 'refuse-nothing', what: 'a call with no page at all is told plainly what to send',
    async run({ call, run }) {
      const a = await call('publish_page', { ...base, title: `Empty ${run}` });
      return { pass: a.error && a.text.length > 20, metrics: { refused: a.error }, note: a.text.split('\n')[0].slice(0, 200) };
    },
  },
];

/** Text that does not compress well and is the same on every run. */
function filler(n, seed) {
  let x = 2463534242 + seed, out = '';
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789 ';
  while (out.length < n) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; out += abc[(x >>> 0) % abc.length]; }
  return out;
}

/** The pages a run made, to put in the Trash when it ends (restorable for 30 days). */
export const made = (ctx) => [ctx.clean, ctx.screens, ctx.bundle, ...(ctx.stray ?? [])].filter(Boolean);
