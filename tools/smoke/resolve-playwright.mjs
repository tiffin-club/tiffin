// The box imports `playwright-core`, as its container installs it; here it is whichever Playwright gate.mjs found
// (for the box's own import only: Playwright's own require of its core is left as it is).
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';

// Its ESM face where it has one (named exports), else its CommonJS.
const found = process.env.TIFFIN_PLAYWRIGHT ?? '', esm = found.replace(/index\.js$/, 'index.mjs');
const to = pathToFileURL(existsSync(esm) ? esm : found).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) {
  return s === 'playwright-core' && c.parentURL?.includes('/cside/box/') ? { url: ${JSON.stringify(to)}, shortCircuit: true } : next(s, c);
}`)}`);
