import { describe, expect, it } from 'vitest';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { STAGE } from '../src/make/stage.js';
import { PLAYBOOK, SPEC, WRITE } from '../src/page/make.js';
import { breaks } from '../src/make/inspect.js';
import type { Spec } from '../src/make/order.js';
import { stageFaults } from '../src/track/character.js';

/*
 * The front stage: every front face an agent makes is a live broadcast or magazine stage, never a still
 * poster. Six rules, one text (src/make/stage.ts) carried by every call that makes a page: the in-app maker, the
 * keeper's first page and Hermes's guide. What a machine can read in the page's own code is held as a floor
 * (src/track/character.ts stageFaults), for the in-app maker and for Hermes alike; the rest the look judges.
 */
const codes = (html: string): string[] => stageFaults(html).map((f) => f.code);
const page = (style: string, body = '<h1>x</h1>'): string => `<!doctype html><html><head><style>${style}</style></head><body>${body}</body></html>`;
const ENTER = '@keyframes up{from{opacity:0;transform:translateY(12px);filter:blur(6px)}}';

describe('the stage rules are one text, carried by every call that makes a page', () => {
  it('names all six rules', () => {
    expect(STAGE).toMatch(/Nothing just appears/);
    expect(STAGE).toMatch(/never the linear keyword/);
    expect(STAGE).toMatch(/cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
    expect(STAGE).toMatch(/two or three properties at once/);
    expect(STAGE).toMatch(/50 to 80 ms apart/);
    expect(STAGE).toMatch(/within the first 0\.5 s/);
    expect(STAGE).toMatch(/five depths/);
    expect(STAGE).toMatch(/Ken Burns/);
    expect(STAGE).toMatch(/grain and vignette/);
    expect(STAGE).toMatch(/breathes/);
    expect(STAGE).toMatch(/counts up/);
    // The first paint never shows a figure as 0 (QA 12-12/13: "초속 약 0 km", "서울 지금 0°C", "이유 0가지").
    expect(STAGE).toMatch(/is never 0 on the first paint/);
    expect(STAGE).toMatch(/a figure with no value is left out/);
    expect(STAGE).toMatch(/no empty canvas, wireframe placeholder or broken picture/);
  });

  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each, and the work order and the build read it through the playbook', () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(STAGE).length - 1).toBe(1);
    expect(SPEC.startsWith(PLAYBOOK)).toBe(true);
    expect(WRITE.startsWith(PLAYBOOK)).toBe(true);
  });

  it('leaves no older rule that says the opposite (what has come in stays still; a fade is enough)', () => {
    expect(GUIDE).not.toMatch(/Animate transform, opacity and clip-path only/);
    expect(GUIDE).not.toMatch(/what has come in stays still/);
  });
});

describe('the floor: what a page\'s own code shows of the rules', () => {
  it('refuses the linear timing function, wherever a page writes it, and lets gradients and linear() easing through', () => {
    for (const bad of ['h1{animation:up 1s linear both}', 'h1{transition:opacity .3s linear}', 'h1{animation-timing-function:linear}', 'h1{transition-timing-function: linear}'])
      expect(codes(page(`${ENTER}${bad}`)), bad).toContain('LINEAR');
    expect(codes(page(`${ENTER}h1{animation:up 1s both}`).replace('</body>', '<script>el.animate(k,{duration:600,easing:"linear"})</script></body>'))).toContain('LINEAR');
    expect(codes(page(`${ENTER}h1{animation:up 1s cubic-bezier(.22,1,.36,1) .06s both}h2{animation-delay:.12s}`))).toEqual([]);
    expect(codes(page(`${ENTER}body{background:linear-gradient(#000,#fff)}h1{animation:up 1s cubic-bezier(.22,1,.36,1) .06s both}h2{animation-delay:.12s}`))).toEqual([]);
    expect(codes(page(`${ENTER}h1{animation:up 1s linear(0,.6,1) .06s both}h2{animation-delay:.12s}`))).toEqual([]);
  });

  it('refuses entrances that are a fade and nothing else', () => {
    expect(codes(page('@keyframes up{from{opacity:0}}h1{animation:up 1s both .06s}h2{animation-delay:.12s}'))).toEqual(['FADE_ONLY']);
    // A breathing light that is only opacity is fine beside an entrance that moves more.
    expect(codes(page(`${ENTER}@keyframes glow{50%{opacity:.6}}h1{animation:up 1s both .06s}h2{animation-delay:.12s}.dot{animation:glow 3s infinite}`))).toEqual([]);
  });

  it('refuses a CSS entrance that brings everything in together, and takes a delay, a computed one or a library\'s stagger', () => {
    expect(codes(page(`${ENTER}h1{animation:up 1s both}h2{animation:up 1s both}`))).toEqual(['NO_STAGGER']);
    expect(codes(page(`${ENTER}h1{animation:up 1s both .06s}h2{animation:up 1s both .12s}`))).toEqual([]);
    expect(codes(page(`${ENTER}li{animation:up 1s both;animation-delay:calc(var(--i) * 60ms)}`))).toEqual([]);
    expect(codes(page(`${ENTER}li{animation:up 1s both}`, '<script>els.forEach(function(e,i){e.style.animationDelay=(i*60)+"ms"})</script>'))).toEqual([]);
  });

  it('does not judge a page whose entrance is drawn by script (a canvas or three.js front), only its linear easing', () => {
    expect(codes(page('', '<canvas></canvas><script>function f(t){requestAnimationFrame(f)}</script>'))).toEqual([]);
    expect(codes(page('', '<script>gsap.from(".a",{y:20,ease:"none"})</script>'))).toContain('LINEAR');
  });
});

describe('the in-app maker holds a built page to the floor as faults the builder can fix', () => {
  const spec: Spec = { title: 'x', theme: '#112233', palette: ['#112233', '#445566'], kit: null, front: '', touch: '', back: [{ role: 'r', text: 't', link: null }], pictures: [], copy: [], scene: null };
  const whole = (style: string): string => `<!doctype html><html><head><title>x</title><meta name="theme-color" content="#112233"><style>${style}@media (prefers-reduced-motion:reduce){*{animation:none}}</style></head><body style="background:#112233;color:#445566"><section class="face front"></section><section class="face back"></section><script>window.tiffinTime=function(){}</script></body></html>`;
  it('says what to change', () => {
    expect(breaks(spec, whole(`${ENTER}h1{animation:up 1s linear both .06s}h2{animation-delay:.12s}`))).toEqual([expect.stringMatching(/no linear timing/)]);
    expect(breaks(spec, whole(`${ENTER}h1{animation:up 1s cubic-bezier(.22,1,.36,1) both .06s}h2{animation-delay:.12s}`))).toEqual([]);
  });
});
