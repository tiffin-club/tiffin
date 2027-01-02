#!/usr/bin/env node
// What it is and how it is run: header.txt, which stands first in the built file (app-shell/scripts/claude-files.mjs).
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { load } from '../../../cside/box/play.mjs';
import { lookAt, oneLine, smokeAt } from '../../../app-shell/src/make/critic.ts';
import { devicesOf, devicesSaid } from '../../../app-shell/src/make/devices.ts';
import { keepable, stopsOf, verdictOf } from '../../../app-shell/src/make/verdict.ts';
import { fileOf, kindOf, rooted } from '../../../app-shell/src/page/paths.ts';
import { chromiumHere } from '../skills/see-it-play/scripts/browser.mjs';

const args = process.argv.slice(2), i = args.indexOf('--cover'), cover = i >= 0 ? args[i + 1] : undefined;
const target = args.find((a, k) => !a.startsWith('--') && (i < 0 || k !== i + 1));
const entry = target && existsSync(target) ? (statSync(target).isDirectory() ? join(target, 'index.html') : target) : '';
if (!entry || !existsSync(entry)) { console.error('usage: node check.mjs <page.html | folder with index.html> [--cover cover.jpg]'); process.exit(2); }
const root = resolve(dirname(entry)), html = rooted(readFileSync(entry, 'utf8')), missing = new Set();

/** The page's own files, read from its folder as they are asked for, at the paths tiffin keeps them at. */
const files = { get(name) {
  const at = fileOf(name) === null ? undefined : [join(root, name), join(root, 'assets', name)].find((p) => existsSync(p) && statSync(p).isFile());
  if (!at) { missing.add(name); return undefined; }
  return { type: kindOf(name) ?? 'application/octet-stream', body: readFileSync(at) };
} };

const browser = await (await chromiumHere()).launch({ args: ['--disable-dev-shm-usage', '--disable-gpu', '--enable-unsafe-swiftshader', '--font-render-hinting=none'] });
const env = { CSIDE: { fetch: async (_url, init) => Response.json(await load({ body: JSON.parse(init.body), files }, async () => browser)) } };
const passes = (look) => keepable(verdictOf({ html, look }), look);
const look = await lookAt(env, 'check', html, [], { rest: passes }) ?? await smokeAt(env, 'check', html);
await browser.close();
if (!look) { console.log('NOT SEEN: the page did not play in this browser in time. This says nothing about the page.'); process.exit(2); }

const ok = passes(look), stops = ok ? [] : stopsOf(verdictOf({ html, look }), look), first = ok ? null : oneLine(look) ?? stops[0];
const shot = ok && cover && look.card;
if (shot) writeFileSync(cover, Buffer.from(look.card, 'base64'));
console.log([
  ok ? 'PASS: this page plays, and tiffin\'s look would pass it.' : 'FAIL: tiffin\'s look would keep this page out of the Lounge.',
  ...stops.map((s) => `- ${s}`),
  ...(missing.size ? [`Asked for and not in the page's folder: ${[...missing].slice(0, 8).join(', ')}`] : []),
  ...(first ? [`Fix first: ${first}`] : []),
  devicesSaid(devicesOf(look)).replace(' (also in structuredContent.devices)', ''),
  ...(shot ? [`Cover: ${cover}`] : []),
].join('\n'));
process.exit(ok ? 0 : 1);
