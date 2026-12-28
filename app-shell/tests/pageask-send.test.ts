import { describe, expect, it } from 'vitest';
import { api } from '../web/src/api.js';

/*
 * What the app says when a send of a page's words (web/src/api.ts pageAsk) does not go through: a server that failed is
 * tiffin's own trouble, not the person being offline; 401 is the way in; and the ticket the page was served with goes with it.
 */
describe('what the app says when the send does not go through', () => {
  it('tells a server that failed as tiffin\'s own trouble, not the person being offline; 401 is the way in; and the ticket the page was served with goes with the words', async () => {
    const calls: { url: string; init?: RequestInit }[] = [], real = globalThis.fetch;
    const answers = (status: number, body: object): typeof fetch => async (url, init) => { calls.push({ url: String(url), init }); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }); };
    try {
      globalThis.fetch = answers(500, {});
      expect(await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude', 'zz1.abcd0123abcd0123.sig')).toEqual({ error: 'SERVER' });
      expect(JSON.parse(String(calls[0]!.init!.body))).toEqual({ words: 'Make it snow.', to: 'Claude', proposed: true, ticket: 'zz1.abcd0123abcd0123.sig' });
      globalThis.fetch = answers(502, {});
      expect(await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude')).toEqual({ error: 'SERVER' });
      expect(JSON.parse(String(calls[1]!.init!.body))).toEqual({ words: 'Make it snow.', to: 'Claude', proposed: true });
      globalThis.fetch = answers(429, { error: 'RATE_LIMITED' });
      expect(await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude')).toEqual({ error: 'RATE_LIMITED' });
      globalThis.fetch = answers(401, {});
      expect(await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude')).toEqual({ error: 'SIGN_IN' });
      globalThis.fetch = answers(404, {});
      expect(await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude')).toEqual({ error: 'REFUSED' });
      globalThis.fetch = (async () => { throw new TypeError('offline'); }) as unknown as typeof fetch;
      expect(await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude')).toEqual({ error: 'OFFLINE' });
    } finally { globalThis.fetch = real; }
  });
  it('sends the work\'s own name for the control the person pressed with the words, where the page gave one', async () => {
    const calls: { url: string; init?: RequestInit }[] = [], real = globalThis.fetch;
    globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return new Response(JSON.stringify({ ask: { id: 'ak_000000000001' } }), { status: 201, headers: { 'content-type': 'application/json' } }); };
    try {
      await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude', 'zz1.abcd0123abcd0123.sig', 'Angle A');
      expect(JSON.parse(String(calls[0]!.init!.body))).toEqual({ words: 'Make it snow.', to: 'Claude', proposed: true, ticket: 'zz1.abcd0123abcd0123.sig', label: 'Angle A' });
      await api.pageAsk('pg_aaaaaaaaaaaa', 'Make it snow.', null, 'Claude', undefined, '');
      expect(JSON.parse(String(calls[1]!.init!.body))).toEqual({ words: 'Make it snow.', to: 'Claude', proposed: true });
    } finally { globalThis.fetch = real; }
  });
});

