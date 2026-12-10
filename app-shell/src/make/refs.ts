import type { Attached } from '../model/ask.js';
import type { CSideEnv } from './capture.js';

/*
 * References (owner 12-10): words about taste did not move the pages the agent made, and the playbook did not either.
 * A model can look at a picture of the finish to reach, so before the work order is written C-Side draws these pages, which
 * editors made, as a phone shows them, and the model that decides the page is shown the pictures.
 *
 * They are the model's input only: never kept with a page, never shown in one, and their sites are never named in
 * one. They are the same for every page (one voice), and a set that gives way (a wall, a banner over the screen) is
 * the set without it: The Atlantic and It's Nice That were tried and left out for that. Where C-Side is not bound, or
 * answers nothing, the page is made as before.
 */
export const REFERENCES = ['https://www.kinfolk.com/', 'https://press.stripe.com/', 'https://www.readcereal.com/', 'https://pudding.cool/'] as const;

/** A phone's browser, with a named reader after it, as a site is told who is reading (Campsite #380). */
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1 TiffinReader';

/** What the model is told the pictures are for. A constant of this repository. */
export const referencesText = (n: number): string =>
  `Pictures of ${n} pages that editors made, as a phone shows them. They show the finish to reach: the scale of the type, the grid, how a picture is cropped, the space left around things. They are not material for the page: show none of them, name none of their sites, copy none of their words.`;

/** The pictures of the reference pages that were drawn; never throws, and none is an empty list. */
export async function references(env: CSideEnv, box: string): Promise<Attached[]> {
  if (!env.CSIDE) return [];
  try {
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: REFERENCES.map((url) => ({ url, net: 'open', ua: UA, settleMs: 3500, viewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: [{ shot: { qualities: [70, 50], maxChars: 350_000 } }] })) }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) return [];
    const outs = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[] }[] }).outs ?? [];
    return outs.flatMap((o) => (o?.ok && typeof o.outputs?.[0] === 'string' && o.outputs[0] ? [o.outputs[0] as string] : []))
      .map((data, i) => ({ type: 'image/jpeg', data, name: `reference-${i + 1}.jpg` }));
  } catch { return []; }
}
