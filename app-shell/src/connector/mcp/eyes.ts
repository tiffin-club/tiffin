import { keepSeen, lastSeen, rememberPreview, seenTitleOf } from '../../page/previewed.js';
import { deltaOf, loopOf, seenOf } from '../../page/delta.js';
import { faultLines } from '../../make/director.js';
import { findInLounge } from '../../page/find.js';
import { studyLines } from '../exemplars.js';
import { isFeatured } from '../../page/featured.js';
import { publicAddress } from '../../safety/get.js';
import { designReadSaid, readDesignSite } from '../../make/designread.js';
import { quoted } from '../../safety/outside.js';
import { capture } from '../../make/capture.js';
import { watch } from '../../make/watch.js';
import { hold, looksADay, spendLook } from '../../make/held.js';
import { TIMEOUT_NEXT, previewPage, stoppedLines } from '../../page/preview.js';
import { fromUploads } from '../uploads.js';
import { SAID } from './refusals.js';
import { text } from './rpc.js';
import { SMALL, besideOf, clock, exemplarAt, finishedSaid, previewSaid, shotOf } from './seen.js';
import { spunOf } from './source.js';
import type { Call } from './call.js';

/*
 * What is seen in tiffin's browser for an agent: a page previewed, a site's look read, photographs and a clip's words. Each needs C-Side, and answers nothing where it is not bound.
 */

export async function previews({ env, who, origin, get, args }: Call): Promise<unknown> {
  if (!env.CSIDE || !env.R2) return undefined;
  // The upload is read, never let go of: the same upload_id is published after.
  const up = await fromUploads(env.R2, who.person, args);
  if ('error' in up) return text(up.missing ? `${SAID[up.error]} ${up.missing.join(', ')}.` : SAID[up.error]!, true);
  const whole = await spunOf({ ...env, DB: env.DB!, R2: env.R2 }, who.person, up.args); if ('refused' in whole) return text(whole.refused, true);
  up.args = whole.args;
  const v = await previewPage({ ...env, DB: env.DB!, R2: env.R2 }, who.person, up.args, get);
  if ('error' in v) {
    // A box that did not answer, or a look that ran out of time, says nothing about the page: the agent asked for the
    // preview, so the page is recorded as previewed and its publish is not refused for a look that could not be had
    // (src/page/previewed.ts); anything else refused (the page's own faults, a bad ask) is no preview.
    if (v.error === 'PREVIEW_DOWN' || v.error === 'PREVIEW_TIMEOUT') await rememberPreview(env.DB!, who.person, up.args);
    const lines = [SAID[v.error] ?? v.error, ...(v.stopped ? stoppedLines(v.stopped) : []), ...(v.error === 'PREVIEW_TIMEOUT' ? [TIMEOUT_NEXT] : []), ...faultLines(v.faults ?? [])];
    return { ...(text(lines.join('\n'), true) as object), ...(v.error === 'PREVIEW_TIMEOUT' && v.stopped ? { structuredContent: { error: v.error, stopped: v.stopped } } : {}) };
  }
  // It has been through preview_page: publish_page of the same page goes through (src/page/previewed.ts).
  await rememberPreview(env.DB!, who.person, up.args);
  const html0 = String(up.args.html ?? '');
  const titled = /<title[^>]*>([^<]*)/i.exec(html0)?.[1] ?? '';
  // Before and after (2026-12-28, src/page/delta.ts): the same work's last preview is held, and this one is told
  // what the numbers it measured do against it. Kept by its title, for this person, a week.
  const seenTitle = seenTitleOf(html0);
  if (v.measured && seenTitle) {
    const prev = await lastSeen(env.DB!, who.person, seenTitle), cur = seenOf(v, Date.now(), seenTitle, prev), delta = prev ? deltaOf(prev, cur) : null;
    if (delta) v.delta = delta;
    // The failure loop guard (2026-12-28, src/page/delta.ts loopOf): a worst-first row that stood unchanged from the last
    // preview is flagged once, and its exact fix is not told again.
    const loop = loopOf(prev, cur);
    if (loop) v.loop = loop;
    await keepSeen(env.DB!, who.person, seenTitle, cur);
  }
  if (await isFeatured(env.DB!, who.person)) return finishedSaid(v);
  return previewSaid(v, await besideOf({ ...env, DB: env.DB! }, who.person, origin, args.against, `${titled} ${v.frames.map((f) => f.words).join(' ')}`));
}

// Reading a live site's look into design tokens and a draft Brand Kit (src/make/designread.ts): one box load, nothing kept.
export async function readsBrand({ env, who, args }: Call): Promise<unknown> {
  if (!env.CSIDE) return undefined;
  const url = args.url;
  if (typeof url !== 'string' || !publicAddress(url)) return text(SAID.BAD_BRAND_URL!, true);
  if (!(await spendLook(env.DB!, who.person, looksADay(env)))) return text(SAID.LOOK_LIMIT!, true);
  const read = await readDesignSite(env, 'mcp-' + who.person.replace(/[^\w-]/g, '').slice(0, 70), url);
  if ('error' in read) return text(SAID[read.error] ?? read.error, true);
  return { content: [{ type: 'text', text: designReadSaid(read) }], structuredContent: { url: read.url, brand_kit: read.brand_kit, tokens: read.tokens, measured: { elements: read.sample.elements, text_chars: read.sample.textChars, ms: read.ms } } };
}

export async function looks({ env, who, origin, name, args }: Call): Promise<unknown> {
  // An exemplar is seen from its two kept frames: no browser runs, and none of the person's looks is spent (exemplars.ts).
  const studied = name === 'look_at_page' ? exemplarAt(origin, args.url) : undefined;
  if (studied && env.ASSETS) {
    const here = await (await findInLounge({ ...env, DB: env.DB! }, who.person, origin, '')).at(studied.page), shot = here && await shotOf(env, origin, here);
    if (here && shot) return { content: [
      { type: 'text', text: `A work to study, on a phone: as it opens, and after a finger. To learn from, not to use as an asset.\n${studyLines(here)}` }, shot,
    ] };
  }
  if ((name === 'look_at_page' || name === 'watch_video') && env.CSIDE && env.R2) {
    const box = 'mcp-' + who.person;
    if (!(await spendLook(env.DB!, who.person, looksADay(env)))) return text(SAID.LOOK_LIMIT!, true);
    const list = (pics: { name?: string; alt?: string; t?: number; base64: string; type: string; w?: number; h?: number; from?: string }[], ids: string[]): unknown[] => pics.flatMap((p, i) => [
      { type: 'text', text: `${ids[i]}: ${p.t !== undefined ? 'still at ' + clock(p.t) : `"${quoted(p.alt || 'no caption', 160)}"`}${p.w ? ` (${p.w}x${p.h})` : ''}${p.from ? `, from ${new URL(p.from).hostname}` : ''}` },
      ...(p.base64.length * 0.75 <= SMALL ? [{ type: 'image', data: p.base64, mimeType: p.type }] : []),
    ]);
    if (name === 'look_at_page') {
      const pics = await capture(env, box, [String(args.url ?? '')]);
      if (!pics.length) return text('No photographs could be kept from that page. It may not show any, may not be open to a browser, or tiffin\'s browser may not have answered in time.', true);
      const ids = await hold(env.R2, who.person, pics);
      return { content: [{ type: 'text', text: `${pics.length} photograph${pics.length === 1 ? '' : 's'} kept from the page. Give an id to publish_page as an asset to use it.` }, ...list(pics, ids)] };
    }
    const w = await watch(env, box, args.url, Array.isArray(args.at) ? args.at.map(Number) : []);
    if (!w) return text(SAID.BAD_LOOK!, true);
    const ids = await hold(env.R2, who.person, w.stills);
    const said = w.lines.length ? w.lines.map(([t, line]) => `[${clock(t)}] "${quoted(line, 400)}"`).join('\n') : 'No captions came back: the clip may have none, or they could not be read this time.';
    return { content: [{ type: 'text', text: `What the clip says${w.lang ? ` (${w.lang})` : ''}:\n${said}${Array.isArray(args.at) && args.at.length && !w.stills.length ? '\nNo stills could be taken: the player did not give a picture.' : ''}` }, ...list(w.stills.map((s) => ({ ...s })), ids)] };
  }
}
