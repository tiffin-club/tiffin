import { describe, expect, it } from 'vitest';
import { consentPage } from '../src/connector/consent.js';
import { MARKS } from '../src/connector/marks.js';

/*
 * Backend review 12-21, S1: the consent screen chose an AI app's mark by the name whoever registered the app typed, so
 * any app could wear a known app's mark. A mark is shown only where the app's answers go back to that app's own host.
 */
const shown = async (app: string, host: string): Promise<string> => (await consentPage({ app, host, who: 'a@b.c', csrf: 'x', scopes: [] }).text());
const MARK = /<svg viewBox="0 0 24 24"/;

describe('the consent screen names an app by where its answers go', () => {
  it('shows a known mark only for that app\'s own host', async () => {
    expect(await shown('Claude', 'claude.ai')).toContain(MARKS.claude);
    expect(await shown('ChatGPT', 'chatgpt.com')).toContain(MARKS.openai);
    expect(await shown('Grok', 'grok.com')).toContain(MARKS.grok);
    expect(await shown('Google', 'oauth-redirect.googleusercontent.com')).toContain(MARKS.gemini);
  });

  it('gives an app that calls itself a known app, returning elsewhere, no mark and names its host', async () => {
    const html = await shown('Claude', 'evil.example');
    expect(html).not.toMatch(MARK);
    expect(html).toContain('<h1>evil.example wants to upload to your tiffin</h1>');
    expect(html).toContain('Unverified app');
    expect(html).not.toContain('<h1>Claude');
  });

  it('does not take a look-alike host for the app\'s own', async () => {
    for (const host of ['claude.ai.evil.example', 'evilclaude.ai', 'chatgpt.com.example', 'localhost:53172']) expect(await shown('Claude', host)).not.toMatch(MARK);
  });
});
