import { describe, expect, it } from 'vitest';
import { appsLine } from '../web/src/appsline.js';

// P1-11 (usability audit 12-21): the row read "Antigravity Tiffin Uploader · C…" for seven apps.
describe('Profile\'s AI apps row', () => {
  it('names the known agents first, two at most, and counts the rest', () => {
    expect(appsLine(['Antigravity Tiffin Uploader', 'ChatGPT', 'Claude', 'Grok', 'Pickle Anamorphic Demo', 'Pickle Staging Demo', 'Pickle Tiffin Uploader'])).toBe('Claude, ChatGPT +5');
    expect(appsLine(['Claude'])).toBe('Claude');
    expect(appsLine([])).toBe('');
    expect(appsLine(['Zed', 'Alpha'])).toBe('Alpha, Zed');
  });
});
