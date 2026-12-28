// An agent that guesses tiffin.club/mcp is pointed to the connector that answers. Run: node --test holding/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

const at = (path, method = 'GET') => worker.fetch(new Request('https://tiffin.club' + path, { method, ...(method === 'POST' ? { body: '{}' } : {}) }));

test('/mcp keeps its method on the way, and says the address to one that stops there', async () => {
  const r = await at('/mcp', 'POST');
  assert.equal(r.status, 307);
  assert.equal(r.headers.get('location'), 'https://staging.tiffin.club/mcp');
  assert.equal((await r.json()).mcp, 'https://staging.tiffin.club/mcp');
});

test('llms.txt and the OAuth documents point there too, and the site stays as it was', async () => {
  for (const p of ['/llms.txt', '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server'])
    assert.equal((await at(p)).headers.get('location'), 'https://staging.tiffin.club' + p);
  assert.equal((await at('/')).status, 200);
  assert.equal((await at('/nowhere')).headers.get('location'), 'https://tiffin.club/');
});
