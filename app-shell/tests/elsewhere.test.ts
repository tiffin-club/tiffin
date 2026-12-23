import fs from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { fatal, forLook, frontOf, lookAt, oneLine, ON_IPHONE, PHONE_UA, sightOf, smokeAt, type Look } from '../src/make/critic.js';
import { GEOMETRY, type Defect } from '../src/make/geometry.js';
import { keepable, verdictOf } from '../src/make/verdict.js';
import { createHash } from 'node:crypto';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';

/*
 * A page that refuses to play on a phone (owner 12-21): staging "Exploded View" went up from claude.ai with
 * Unsupported.gate({ computerOnly: true }), which reads the user agent and, on any phone, lays "Open this on a computer"
 * over the work. The look played the phone with a desktop Chromium's user agent, so tiffin saw the work and kept it; the
 * owner's iPhone saw the card. The look now plays every phone screen as an iPhone says it is, reads what is on top of
 * the screen, shadow roots included, and a screen that sends the person elsewhere in place of the work is never kept.
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
const GATED = fs.readFileSync(new URL('./fixtures/computer-only.html', import.meta.url), 'utf8');

async function found(html: string, ua?: string): Promise<Defect[]> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...(ua ? { userAgent: ua } : {}) });
  try {
    await page.setContent(forLook(html));
    await page.waitForTimeout(300);
    return (await page.evaluate(GEOMETRY('front'))) as Defect[];
  } finally { await page.close(); }
}
const elsewhere = (d: Defect[]): Defect | undefined => d.find((x) => x.kind === 'ELSEWHERE');

describe.skipIf(!browser)('the phone reads what is on top of its screen (GEOMETRY ELSEWHERE)', () => {
  it('the real gate, played as an iPhone, shows "Open this on a computer" over the work: measured', async () => {
    expect(elsewhere(await found(GATED, PHONE_UA))).toMatchObject({ kind: 'ELSEWHERE', selector: 'unsupported-page', px: expect.stringContaining('Open this on a computer') });
  });
  it('played as a desktop browser, as the look did before, it shows the work: nothing is measured', async () => {
    expect(elsewhere(await found(GATED))).toBeUndefined();
  });
  it('a page whose own words speak of a computer, or that hides such words under its cover, is left alone', async () => {
    const guide = '<!doctype html><html><body style="margin:0;font:18px sans-serif"><h1>Back up your photos</h1><p>Open Settings on your Mac, then choose iCloud.</p><p>Desktop wallpapers, and a computer from 1984.</p></body></html>';
    expect(elsewhere(await found(guide, PHONE_UA))).toBeUndefined();
    const covered = '<!doctype html><html><body style="margin:0"><p style="position:absolute;top:300px">Open this on a computer, in Chrome or Edge 157.</p><div style="position:fixed;inset:0;background:#123;color:#fff;font:40px sans-serif">The work itself</div></body></html>';
    expect(elsewhere(await found(covered, PHONE_UA))).toBeUndefined();
  });
  it('words of a subject, and a note beside a work that plays, are left alone: it fires only where the message covers the screen', async () => {
    const tech = '<!doctype html><html><body style="margin:0;font:18px sans-serif"><h1>View Transitions</h1><p>Shipped in Chrome 111 and Edge 111; not yet supported in Safari, and the app is not available for iOS.</p></body></html>';
    expect(elsewhere(await found(tech, PHONE_UA))).toBeUndefined();
    const note = '<!doctype html><html><body style="margin:0"><div style="position:fixed;inset:0;background:#000"><canvas id="c" style="width:100%;height:100%;display:block"></canvas><p style="position:absolute;left:16px;bottom:16px;margin:0;color:#fff;font:12px sans-serif">Best viewed on a desktop. Open this on a computer for the full map.</p></div><script>var c=document.getElementById("c");c.width=390;c.height=844;var g=c.getContext("2d");g.fillStyle="#2a6";g.fillRect(40,40,300,600)</script></body></html>';
    expect(elsewhere(await found(note, PHONE_UA))).toBeUndefined();
  });
});

describe('the look plays a phone as an iPhone', () => {
  it('is a plain iPhone Safari user agent, with nothing a page could tell the look by', () => {
    expect(PHONE_UA).toMatch(/^Mozilla\/5\.0 \(iPhone; CPU iPhone OS [\d_]+ like Mac OS X\) AppleWebKit\/[\d.]+ \(KHTML, like Gecko\) Version\/[\d.]+ Mobile\/\w+ Safari\/[\d.]+$/);
  });
  it('every phone-size load carries it, the look, the smoke and the cover shots; the wide screen does not', async () => {
    const loads: { ua?: string; viewport: { width: number } }[] = [];
    const CSIDE = { fetch: async (_u: string, init: { body: string }) => {
      const b = JSON.parse(init.body) as { loads: { ua?: string; viewport: { width: number } }[] };
      loads.push(...b.loads);
      return Response.json({ outs: b.loads.map(() => ({ ok: false })) });
    } } as unknown as Fetcher;
    const html = '<!doctype html><html><body><p>x</p></body></html>';
    await lookAt({ CSIDE }, 'b', html);
    await smokeAt({ CSIDE }, 'b', html);
    await frontOf({ CSIDE }, 'b', html);
    await sightOf({ CSIDE }, 'b', html);
    expect(loads.length).toBeGreaterThanOrEqual(9);
    for (const l of loads) expect([l.viewport.width, l.ua]).toEqual([l.viewport.width, l.viewport.width === 1440 ? undefined : PHONE_UA]);
  });
});

describe('a screen that sends the person elsewhere is never kept, and the agent is told how to make it play', () => {
  const at = 'iPhone 16 front';
  const said: Defect = { kind: 'ELSEWHERE', selector: 'unsupported-page', px: '"Open this on a computer, in Chrome or Edge 157 or newer" over the work', css: '', at };
  const look: Look = { frameMs: 4, errors: [], defects: [said] };
  it('refuses it for every maker alike (verdict.ts keepable)', () => {
    expect(fatal(said)).toBe(true);
    expect(keepable(verdictOf({ html: GATED, look }), look)).toBe(false);
  });
  it('the line to fix first is the one voice: no device, browser or user agent gate; features detected; one path at 390 by 844 by touch', () => {
    const line = oneLine(look)!;
    expect(line.startsWith(ON_IPHONE)).toBe(true);
    expect(ON_IPHONE).toMatch(/Safari's engine/);
    expect(ON_IPHONE).toMatch(/never .*device, browser.*user agent/i);
    expect(ON_IPHONE).toMatch(/detect each feature/i);
    expect(ON_IPHONE).toMatch(/390 by 844.*touch/);
    expect(line).toContain('Open this on a computer');
    // A work made for HTML-in-Canvas plays with tiffin's stand-in once its own device check lets the phone in (four works, 12-23).
    expect(line).toMatch(/computerOnly: false.*stand-in for HTML-in-Canvas.*change that alone/);
  });
  it('comes first, before what it hid: the canvas of the work under the card never drew (staging 12-21: the line was CANVAS_SCALE)', () => {
    const under: Defect = { kind: 'CANVAS_SCALE', selector: 'canvas#gl', px: 'main canvas: 300×150 of buffer for 980×2121 at dpr 2', css: '', at };
    const both: Look = { frameMs: 4, errors: [], defects: [under, { ...under, kind: 'CANVAS_BLANK', px: 'nothing was drawn' }, said] };
    expect(oneLine(both)!.startsWith(ON_IPHONE)).toBe(true);
    expect(verdictOf({ html: GATED, look: both }).says[0]).toContain('ELSEWHERE');
  });
  it('publish_page says it in the same words, and its floor names it as refused', async () => {
    const { db, raw } = d1(), T = 'a'.repeat(32);
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(createHash('sha256').update(T).digest('hex'), Date.now() + 3_600_000);
    const res = await mcp(new Request('https://staging.tiffin.club/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), { DB: db, APP_ORIGIN: 'https://staging.tiffin.club' } as never);
    const pub = ((await res.json()) as { result: { tools: { name: string; description: string }[] } }).result.tools.find((t) => t.name === 'publish_page')!.description;
    expect(pub).toContain(ON_IPHONE);
    expect(pub).toMatch(/refused only for what never plays:[^.]*sends a phone elsewhere/);
  });
});
