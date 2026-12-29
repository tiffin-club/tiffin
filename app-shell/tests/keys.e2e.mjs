// The line where somebody a link brought says what to change, on a phone's keys: in Safari, with the page carried up, and as a Home
// Screen app, whose window shrinks to them. The two smaller phones, measured as the release measures it (tools/iphone/keyboard.mjs), on the real worker.
//   vite build && node tests/keys.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { CLASSES, run } from '../../tools/iphone/keyboard.mjs';
import { HOUSE, world } from './carried.world.mjs';
const w = await world(Number(process.env.PORT ?? 8874)); let ok = false;
try {
  const id = await w.put(w.ben, 'Little house', HOUSE); await w.openTo(id); w.run('UPDATE pages SET lounge_at = ? WHERE id = ?', Date.now(), id);
  const r = await run({ base: w.BASE, classes: CLASSES.slice(0, 2), out: process.env.SHOTS }); console.log(r.lines.join('\n')); ok = r.ok;
} finally { await w.done?.(); }
process.exit(ok ? 0 : 1);
