import { describe, expect, it } from 'vitest';
import { connectedPage, consentPage, knownApp } from '../src/connector/consent.js';
import { SCOPES } from '../src/connector/oauth.js';
import { MARKS } from '../src/connector/marks.js';

/*
 * Backend review 12-21, S1: the consent screen chose an AI app's mark by the name whoever registered the app typed, so
 * any app could wear a known app's mark. A mark is shown only where the app's answers go back to that app's own callback.
 *
 * Attack test 12-24: the mark went by the callback's host alone, and registering is open. On a host many builders share
 * (chatgpt.com/aip/g-<theirs>/oauth/callback, oauth-redirect.googleusercontent.com/r/<their project>) anyone wore the
 * known mark with a name of their own choosing as the headline, and nothing that said it was not verified. An app is known only by
 * the one callback its product documents for its own connector, and is then called by the product's name, not its own.
 */
const shown = async (app: string, back: string): Promise<string> => (await consentPage({ app, back, who: 'a@b.c', csrf: 'x', scopes: [] }).text());
const MARK = /<svg viewBox="0 0 24 24"/;

const CLAUDE = 'https://claude.ai/api/mcp/auth_callback';
const CHATGPT = 'https://chatgpt.com/connector_platform_oauth_redirect';
const CHATGPT_ONE = 'https://chatgpt.com/connector/oauth/AbC_123-x';
const ANTIGRAVITY = 'https://antigravity.google/oauth-callback';
const ANTIGRAVITY_REMOTE = 'https://antigravity.google.com/oauth/callback';

describe('the consent screen names an app by where its answers go', () => {
  it('shows a known mark only for the callback that product documents for its own connector', async () => {
    expect(await shown('Claude', CLAUDE)).toContain(MARKS.claude);
    expect(await shown('ChatGPT', CHATGPT)).toContain(MARKS.openai);
    expect(await shown('ChatGPT', CHATGPT_ONE)).toContain(MARKS.openai);
    expect(await shown('Antigravity', ANTIGRAVITY)).toContain(MARKS.gemini);
    expect(await shown('Antigravity', ANTIGRAVITY_REMOTE)).toContain(MARKS.gemini);
    for (const back of [CLAUDE, CHATGPT, CHATGPT_ONE, ANTIGRAVITY]) expect(await shown('x', back)).not.toContain('unverified app');
  });

  it('gives an app that calls itself a known app, returning elsewhere, no mark and names its host', async () => {
    const html = await shown('Claude', 'https://evil.example/cb');
    expect(html).not.toMatch(MARK);
    expect(html).toContain('<h1>An unverified app wants to upload to your tiffin</h1>');
    expect(html).toContain('Answers go back to <b>evil.example/cb</b>');
    expect(html).not.toContain('<h1>Claude');
  });

  it('does not take a look-alike host for the app\'s own', async () => {
    for (const host of ['claude.ai.evil.example', 'evilclaude.ai', 'chatgpt.com.example', 'localhost:53172']) expect(await shown('Claude', `https://${host}/api/mcp/auth_callback`)).not.toMatch(MARK);
  });

  it('does not know an app by a host many builders share: the path is theirs, so it is anyone\'s', async () => {
    for (const back of [
      'https://chatgpt.com/aip/g-attacker/oauth/callback',
      'https://chatgpt.com/anything',
      'https://chatgpt.com/connector/oauth/a/b',
      'https://chatgpt.com/connector/oauth/',
      'https://claude.ai/cb',
      'https://claude.ai/api/mcp/auth_callback/x',
      'https://grok.com/whatever',
      'https://oauth-redirect.googleusercontent.com/r/their-project',
      'https://oauth-redirect-sandbox.googleusercontent.com/r/their-project',
      'https://antigravity.google/elsewhere',
    ]) {
      const html = await shown('tiffin Sync', back), host = new URL(back).host;
      expect(html, back).not.toMatch(MARK);
      expect(html, back).toContain('<h1>An unverified app wants to upload to your tiffin</h1>');
      expect(html, back).toContain(`Answers go back to <b>${host}`);
      expect(html, back).not.toContain('<h1>tiffin Sync');
    }
  });

  it('takes nothing but the callback exactly: no other scheme, port, name before the host, query or case', async () => {
    for (const back of [
      'http://claude.ai/api/mcp/auth_callback',
      'https://claude.ai:8443/api/mcp/auth_callback',
      'https://user@claude.ai/api/mcp/auth_callback',
      'https://claude.ai/api/mcp/auth_callback?to=evil.example',
      'https://claude.ai/api/mcp/AUTH_CALLBACK',
      'https://claude.ai/api/mcp/../mcp/auth_callback/..%2f',
      'not a url',
    ]) expect(knownApp(back), back).toBeNull();
    expect(knownApp('https://CLAUDE.AI/api/mcp/auth_callback')?.name).toBe('Claude');
  });

  it('calls a known app by its product\'s name, never by the name its registration gave', async () => {
    const html = await shown('tiffin Sync', CLAUDE);
    expect(html).toContain('<h1>Claude wants to upload to your tiffin</h1>');
    expect(html).not.toContain('tiffin Sync');
    expect(await shown('Official tiffin', CHATGPT_ONE)).toContain('<h1>ChatGPT wants to upload to your tiffin</h1>');
  });

  // Owner 2026-12-25, on an iPhone: a long shared host stood in the headline, in the line under it and out of the button.
  it('says a long address once, and keeps every permission to one short line', async () => {
    const back = 'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123456789abcdef';
    const html = await consentPage({ app: 'Google', back, who: 'a@b.c', csrf: 'x', scopes: SCOPES }).text();
    expect(html.split('googleusercontent.com').length - 1).toBe(1);
    expect(await connectedPage('Google', new URL(back + '?code=c'), back).text()).toContain('>Return to the app<');
    const lines = [...html.matchAll(/<label>.*?<span>(.*?)<\/span><\/label>/g)].map((m) => m[1]!);
    expect(lines).toHaveLength(SCOPES.length);
    for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(40);
  });

  it('says where an unknown app\'s answers go in full, host and path', async () => {
    const html = await shown('tiffin Sync', 'https://chatgpt.com/aip/g-attacker/oauth/callback');
    expect(html).toContain('Answers go back to <b>chatgpt.com/aip/g-attacker/oauth/callback</b>');
    expect(html).toContain('It calls itself “tiffin Sync”');
    // A known app's answers go to its product, said by its host as before.
    expect(await shown('Claude', CLAUDE)).toContain('Answers go back to <b>claude.ai</b>');
  });

  it('says Connected with the product\'s name when known, and no address that would not fit its button otherwise', async () => {
    expect(await connectedPage('tiffin Sync', new URL(CLAUDE + '?code=c')).text()).toContain('>Return to Claude<');
    const other = await connectedPage('ChatGPT', new URL('https://chatgpt.com/aip/g-attacker/oauth/callback?code=c')).text();
    expect(other).toContain('>Return to the app<');
    expect(other).not.toMatch(MARK);
  });
});
