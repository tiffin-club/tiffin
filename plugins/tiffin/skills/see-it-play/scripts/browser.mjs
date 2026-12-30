// Playwright's Chromium where the session has it: the project's own, or one installed globally (NODE_PATH, which import() ignores).
import { createRequire } from 'node:module';
import { join } from 'node:path';

export async function chromiumHere() {
  for (const load of [() => import('playwright'), async () => createRequire(join(process.cwd(), 'x.js'))('playwright'), async () => createRequire(import.meta.url)('playwright')]) { try { return (await load()).chromium; } catch { /* the next place */ } }
  console.error('Playwright is missing: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}
