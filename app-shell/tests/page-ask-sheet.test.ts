import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/* The sheet a work's tiffin.ask() stands on (web/src/PageAsk.tsx): the AI it goes to, the words, and one press. */
const from = async <T,>(name: string): Promise<T> => (await import(/* @vite-ignore */ new URL(`../web/src/${name}.tsx`, import.meta.url).href)) as T;
const { PageAsk, standing } = await from<{ PageAsk: (p: Record<string, unknown>) => null; standing: (since: number, now: number) => boolean }>('PageAsk'), { STANDS_MS } = await from<{ STANDS_MS: number }>('PhoneAsk');
const none = (): void => undefined;
const sheet = (o: Record<string, unknown>): string => renderToStaticMarkup(createElement(PageAsk, { words: 'Make the next chapter.', status: 'ready', ai: 'Claude', gone: false, others: [], sending: false, onSend: none, onCancel: none, onConnect: none, onSignIn: none, onTo: none, ...o }));
/** What is written on it, and its buttons. */
const text = (html: string): string => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, '');

describe('the sheet', () => {
  it('holds a face, the words and Send, and not a word more', () => {
    const html = sheet({ label: 'Angle B' });
    expect(text(html)).toBe('Make the next chapter.|Send'); expect(html).toContain('ask-face'); expect(html).toMatch(/aria-label="Send to Claude: Angle B"/);
  });
  it('has the one step that is missing in the place of Send', () => {
    expect(text(sheet({ status: 'signed-out', ai: null }))).toBe('Make the next chapter.|Sign in');
    expect(text(sheet({ status: 'no-ai', ai: null }))).toBe('Make the next chapter.|Connect');
    expect(sheet({ status: 'loading', ai: null })).toMatch(/<button[^>]*disabled=""[^>]*>Send/);
  });
  it('says the AI it showed is gone, and sends to another only once the person has pressed that one', () => {
    const html = sheet({ gone: true, others: ['ChatGPT'] });
    expect(text(html)).toBe('Make the next chapter.|Claude is not connected|ChatGPT'); expect(html).toContain('role="alert"'); expect(html).not.toContain('>Send<');
    expect(text(sheet({ gone: true }))).toBe('Make the next chapter.|Claude is not connected|Connect');
  });
  it('cannot be put away or sent twice while it goes', () => {
    const html = sheet({ sending: true });
    expect([...html.matchAll(/<button[^>]*>/g)].every((b) => b[0].includes('disabled=""'))).toBe(true);
  });
  it('takes no press for as long as a finger already playing may still be coming down', () => {
    expect(standing(1000, 1000 + STANDS_MS - 1)).toBe(false); expect(standing(1000, 1000 + STANDS_MS)).toBe(true);
  });
});
