// What a visitor reads first is one line: the home page, its title and About. The app's own description says it too
// (app-shell/tests/play.test.ts).
// Run: node --test holding/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

const LINE = 'A social feed you can touch';
const html = async (path) => (await worker.fetch(new Request('https://tiffin.club' + path))).text();

test('the home page opens on the line, in its title and its heading, with its three points under it', async () => {
  for (const path of ['/', '/index.html']) {
    const page = await html(path);
    assert.ok(page.includes(`<title>tiffin.club — ${LINE}</title>`), path);
    assert.ok(page.includes(`<h1>${LINE}.</h1>\n    <ul><li>Curated for you</li><li>Published continuously</li><li>Made to be shared</li></ul>`), path);
  }
});

test('About says the same, and no page a visitor reads keeps the old line', async () => {
  assert.match(await html('/about'), /tiffin is a social feed you can touch: /);
  for (const path of ['/', '/index.html', '/about', '/privacy', '/terms']) assert.doesNotMatch(await html(path), /concierge curator/i, path);
});

test('the picture on the home page is the ring, and the site itself gives it', async () => {
  const asked = [...(await html('/')).matchAll(/(?:src|srcset)="(\/[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(asked.sort(), ['/ring-phone.webp', '/ring-wide.webp']);
  for (const path of asked) {
    const r = await worker.fetch(new Request('https://tiffin.club' + path));
    assert.equal(r.status, 200, path);
    assert.equal(r.headers.get('content-type'), 'image/webp', path);
    const b = Buffer.from(await r.arrayBuffer());
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', path);
  }
});
