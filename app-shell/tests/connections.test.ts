import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listConnections, setConnection } from '../src/connector/connections.js';
import { d1 } from './d1.js';

/*
 * Owner 12-10: tiffin shows what is connected, as Claude does, with a switch to turn each off and on. An app switched off
 * stays connected but its calls are refused; the ChatGPT plan switched off leaves the agent on the house key.
 */

describe('what is connected, and a switch for each', () => {
  it('lists only what tiffin\'s agent reads or runs on, never the AI apps that come to tiffin', async () => {
    const { db, raw } = d1();
    raw.exec("INSERT INTO people (id, email, created_at) VALUES ('p1', 'a@x.y', 1)");
    raw.exec("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 1)");
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES ('h', 'refresh', 'p1', 'c_1', ?)").run(Date.now() + 3_600_000);
    expect(await listConnections({ DB: db }, 'p1')).toEqual([]);
    await setConnection({ DB: db }, 'p1', 'app:Claude', false);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM app_paused').get()).toEqual({ n: 0 });
  });
});

describe('the Apps sheet shows them', () => {
  const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('draws one switch per connection, on or off by its shape, and flips it by its id', () => {
    const src = read('../web/src/Connections.tsx');
    expect(src).toMatch(/role="switch" aria-checked=\{c\.on\}/);
    expect(src).toMatch(/api\.switchConnection\(c\.id, !c\.on\)/);
  });
  it('sits below the dial, folded under the connections screen in the Apps step (baseline 3)', () => {
    expect(read('../web/src/App.tsx')).toMatch(/body: <Linkup \/>/);
    expect(read('../web/src/Linkup.tsx')).toMatch(/<Connect \/><Connections skip=\{next\?\.name\} \/>/);
  });
  // Staging 12-11: with the fold open, Google stood twice, as the one big + and again as a row under it.
  it('leaves out of the fold the one already offered big', () => {
    expect(read('../web/src/Connections.tsx')).toMatch(/list\.filter\(\(c\) => c\.name !== skip\)/);
  });
});
