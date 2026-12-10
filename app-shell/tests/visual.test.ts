import { describe, expect, it, vi, afterEach } from 'vitest';
import { shownOf } from '../src/model/craft.js';
import { TALK, talkFor } from '../src/model/talk.js';
import { mannerOf } from '../src/market/packs.js';
import { drawingOf, VISUAL_FRAME, VISUAL_MAX, VISUAL_WAYS, visualOf } from '../src/model/visual.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';

/*
 * A visual (owner 12-09): when a thing is clearer seen than said, the agent's reply carries a small working screen
 * of its own, drawn in the talk: a calendar whose days open, a comparison, a sum worked out. It plays sandboxed like a
 * page: no origin, no network, framed by the app alone, and its links leave through the app.
 */
const CAL = '<style>.d{width:40px}</style><button class="d" onclick="show(5)">5</button><p id="o"></p><script>function show(n){o.textContent=n}</script>';

describe('a visual in the agent’s reply', () => {
  it('is read off the reply: the words stay words, the fenced html is the visual', () => {
    expect(visualOf(`Your week, day by day.\n\n\`\`\`visual\n${CAL}\n\`\`\``)).toEqual({ text: 'Your week, day by day.', visual: CAL });
    expect(visualOf('Just words.')).toEqual({ text: 'Just words.' });
  });
  it('a visual cut off before its end, or too large to draw quickly, is left out, never half shown', () => {
    expect(visualOf('Here.\n```visual\n<style>.a{')).toEqual({ text: 'Here.' });
    expect(visualOf('Here.\n```visual\n' + 'x'.repeat(VISUAL_MAX + 1) + '\n```')).toEqual({ text: 'Here.' });
  });
  it('is never shown as words while it is written', () => {
    expect(shownOf('Your week.\n```vis')).toBe('Your week.');
    expect(shownOf('Your week.\n```visual\n<style>')).toBe('Your week.');
    expect(shownOf('Your week.\n\n```visual\n<b>5</b>\n```')).toBe('Your week.');
  });
  it('the agent is told when to draw one and what it may hold', () => {
    expect(TALK).toMatch(/```visual/);
    expect(TALK).toMatch(/clearer seen than said/);
    expect(TALK).toMatch(/no network/i);
  });
  // Owner 12-10: a comparison or a figure asked for came back as sentences alone. Asking is the trigger, not a hope.
  it('a question that compares, lists, asks figures or a trend always gets one, and a chart answers a pointer as well as a tap', () => {
    expect(TALK).toMatch(/compares options, ranks or lists things to choose between, asks for figures, or asks how something moved over time always gets a visual/);
    expect(TALK).toMatch(/never sentences alone/);
    expect(VISUAL_WAYS.join('\n')).toMatch(/a tap or a pointer over any mark showing its exact value in a tooltip/);
  });
});

describe('a visual is whole, whatever it shows (owner 12-09: not a calendar alone)', () => {
  const told = talkFor(mannerOf('KR'));
  it('names what it shows, gives every number its unit and every date its weekday, and works them out in its script', () => {
    expect(told).toMatch(/every number with its unit; every date with its weekday/);
    expect(told).toMatch(/weekdays and calendar grids with Date/);
    expect(told).toMatch(/Never write a weekday, a total or a grid by hand/);
  });
  it.each([
    ['a calendar', /a row of weekday names, each date under its own weekday/],
    ['a comparison', /the same rows for each/],
    ['a plan in time', /each step with its time and place/],
    ['numbers', /axis labelled in units/],
    ['a sum', /worked out again as they move/],
    ['steps or a choice', /what is left/],
    ['a route', /distance and time between them/],
  ])('%s has what a person looks for in it first', (_kind, rule) => expect(told).toMatch(rule));
});

describe('the visual’s frame', () => {
  afterEach(() => vi.unstubAllGlobals());
  const get = (dest = 'iframe'): Promise<Response> => handle(new Request('https://app.tiffin.club/play/visual', { headers: { 'sec-fetch-dest': dest } }), { ASSETS });
  it('plays sandboxed with no server to call and no picture from the web, framed by the app alone', async () => {
    const r = await get();
    expect(r.status).toBe(200);
    const csp = r.headers.get('content-security-policy')!;
    expect(csp.startsWith('sandbox allow-scripts')).toBe(true);
    expect(csp).not.toMatch(/allow-(same-origin|top-navigation|popups|forms)/);
    expect(csp).toContain('connect-src blob: data:;');
    expect(csp).not.toMatch(/img-src[^;]*https:;/);
    expect(csp).toContain('frame-ancestors https://app.tiffin.club');
    const html = await r.text();
    // It takes its html from the app only, says how tall it is, and sends an https link out through the app.
    expect(html).toContain("tiffin: 'visual-size'");
    expect(html).toContain("tiffin: 'open'");
    expect(html).toContain('e.source !== up');
  });
  it('opened by itself, it is sent to the app', async () => {
    const r = await get('document');
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('https://app.tiffin.club/');
  });
});

describe('a visual is drawn as it is written (owner 12-09: fast)', () => {
  it('is nothing before its fence, then what is written of it, never a closing fence half come', () => {
    expect(drawingOf('Your week.')).toBe('');
    expect(drawingOf('Your week.\n```visual\n')).toBe('');
    expect(drawingOf('Your week.\n```visual\n<style>b{}</style>\n<b>5')).toBe('<style>b{}</style>\n<b>5');
    expect(drawingOf('Your week.\n```visual\n<b>5</b>\n`')).toBe('<b>5</b>');
    expect(drawingOf('Your week.\n```visual\n<b>5</b>\n```\nMore words')).toBe('<b>5</b>');
  });
  it('what was drawn as it came is the start of the visual the reply ends with', () => {
    const reply = 'Here.\n\n```visual\n<style>b{}</style>\n<b>5</b>\n```';
    for (let n = 0; n <= reply.length; n++) expect(visualOf(reply).visual!.startsWith(drawingOf(reply.slice(0, n)))).toBe(true);
  });
  it('stops drawing past what a visual may be', () => {
    expect(drawingOf('```visual\n' + 'x'.repeat(VISUAL_MAX + 50)).length).toBe(VISUAL_MAX);
  });
  it('the frame writes in each piece as it comes and closes the document at the end', () => {
    expect(VISUAL_FRAME).toContain("typeof m.d === 'string'");
    expect(VISUAL_FRAME).toContain('m.end');
  });
});
