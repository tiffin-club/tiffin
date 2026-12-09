import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { makeTiffin } from '../src/make/maker.js';
import { houseRail } from '../src/model/rails/house.js';
import { withInitialData } from '../src/page/bundle.js';
import { d1 } from './d1.js';

/*
 * The live eval of the in-app agent (owner 12-09: make tracking and travel really well in the app). The real model and
 * the real web, for people from the 12-09 synthetic consumer research who would use these two first. Each tiffin is
 * graded by what disappoints: the checks every page passes through (a page that fails them is not made at all), how
 * many tries it took, how many sources it is kept from, and whether every tap on it does something in a real browser.
 *
 *   ANTHROPIC_API_KEY=… npm run eval          (writes eval-make.json beside this file's folder)
 */
const PEOPLE: { who: string; character: 'tracking' | 'travel'; subject: string; likes: string[]; lang: string }[] = [
  { who: 'Mei, 38, Singapore', character: 'tracking', subject: 'Semiconductor supply chain', likes: ['fabs', 'export controls'], lang: 'en' },
  { who: 'Minjun, 48, Korea', character: 'tracking', subject: 'AI 산업 동향', likes: ['AI', '반도체'], lang: 'ko' },
  { who: 'Daniel, 29, US', character: 'tracking', subject: 'Seed-stage startup funding', likes: ['startups'], lang: 'en' },
  { who: 'Fatima, 58, UAE', character: 'tracking', subject: 'Dubai real estate market', likes: ['property'], lang: 'en' },
  { who: 'Emma, 24, US', character: 'travel', subject: 'Lisbon', likes: ['budget travel'], lang: 'en' },
  { who: 'Jisoo, 34, Korea', character: 'travel', subject: 'Osaka', likes: ['가족 여행'], lang: 'ko' },
  { who: 'Sofia, 56, Spain', character: 'travel', subject: 'Barcelona', likes: ['architecture'], lang: 'es' },
  { who: 'Robert, 67, UK', character: 'travel', subject: 'Kyoto', likes: ['slow travel'], lang: 'en' },
];

function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  } as unknown as R2Bucket };
}

/** Taps every button and link-less control on a page in a real browser: what threw, and how many there were. */
async function taps(html: string): Promise<{ controls: number; errors: string[] }> {
  // The browser the container already has (tests/play.e2e.mjs uses it the same way); not a dependency of the app.
  const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(): Promise<Browser> } };
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent(html, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const controls = await page.locator('button, [onclick], [role=button]').all();
    for (const c of controls) await c.click({ timeout: 1000, force: true }).catch((e: Error) => errors.push('tap: ' + e.message.split('\n')[0]));
    return { controls: controls.length, errors };
  } finally { await browser.close(); }
}

interface Control { click(o: { timeout: number; force: boolean }): Promise<void> }
interface Browser { newPage(o: object): Promise<{ on(e: 'pageerror', f: (e: Error) => void): void; setContent(h: string, o: object): Promise<void>; waitForTimeout(ms: number): Promise<void>; locator(s: string): { all(): Promise<Control[]> } }>; close(): Promise<void> }

const key = process.env.ANTHROPIC_API_KEY;

describe.skipIf(!key)('the in-app agent, live, for the people who would use tracking and travel first', () => {
  it('makes each one a tiffin that holds up', async () => {
    const results = [];
    for (const p of PEOPLE) {
      const shared = d1(), { r2, kept } = bucket();
      shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
      const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club', ANTHROPIC_API_KEY: key, HOUSE_PER_PERSON: '100' };
      const rails = { house: houseRail(env, 'p1')! };
      const at = Date.now();
      const out = await makeTiffin(env, { id: 'p1', topics: p.likes }, { subject: p.subject, character: p.character, lang: p.lang }, rails, fetch);
      const page = 'page' in out ? withInitialData(kept.get(`pages/${out.page}/index.html`)!, JSON.parse(kept.get(`pages/${out.page}/data.json`)!)) : null;
      results.push({ who: p.who, character: p.character, subject: p.subject, seconds: Math.round((Date.now() - at) / 1000),
        ...('error' in out ? { made: false, error: out.error, faults: out.faults } : { made: true, tries: out.tries, sources: out.sources, taps: await taps(page!) }) });
    }
    writeFileSync(new URL('../eval-make.json', import.meta.url), JSON.stringify(results, null, 2));
    console.table(results.map((r) => ({ who: r.who, made: r.made, tries: 'tries' in r ? r.tries : '-', sources: 'sources' in r ? r.sources : '-', seconds: r.seconds })));
    // The bar: every one of them made, none of their taps dead.
    expect(results.filter((r) => !r.made)).toEqual([]);
    expect(results.flatMap((r) => ('taps' in r && r.taps ? r.taps.errors : []))).toEqual([]);
  });
});
