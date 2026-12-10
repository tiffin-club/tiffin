import { describe, expect, it } from 'vitest';
import { blocks, plain, type Block, type Inline } from '../web/src/markdown.js';

/*
 * The agent's bubble shows the markdown a model writes (owner 12-10: Hermes's `**12월 11일 금요일**` showed as stars),
 * on web, iPad and phone alike: they share one Curtain. The tree is shown here as the html Words.tsx makes of it.
 */
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = (c: Inline[]): string => c.map((x) => (typeof x === 'string' ? esc(x) : x.t === 'code' ? `<code>${esc(x.text)}</code>` : x.t === 'br' ? '<br>' : x.t === 'a' ? `<a href="${x.href}">${run(x.c)}</a>` : `<${{ b: 'strong', i: 'em', s: 's' }[x.t]}>${run(x.c)}</${{ b: 'strong', i: 'em', s: 's' }[x.t]}>`)).join('');
const one = (b: Block): string => b.t === 'p' ? `<p>${run(b.c)}</p>` : b.t === 'h' ? `<p class="md-h">${run(b.c)}</p>` : b.t === 'quote' ? `<p class="md-quote">${run(b.c)}</p>`
  : b.t === 'pre' ? `<pre><code>${esc(b.text)}</code></pre>` : 'items' in b ? `<${b.t}>${b.items.map((i) => `<li>${run(i)}</li>`).join('')}</${b.t}>` : '';
const html = (text: string): string => { const bs = blocks(text); return bs.length === 1 && bs[0]!.t === 'p' ? run(bs[0]!.c) : bs.map(one).join(''); };

describe('a bubble shows markdown as what it means', () => {
  it('bolds beside Korean particles and punctuation', () => {
    expect(html('기억할게요. **12월 11일 금요일**, 성수동에서 2인 저녁과 바 투어')).toBe('기억할게요. <strong>12월 11일 금요일</strong>, 성수동에서 2인 저녁과 바 투어');
  });
  it('italic, strike and code, nested', () => {
    expect(html('*soft* and ~~gone~~ and `code` and **a *b* c**')).toBe('<em>soft</em> and <s>gone</s> and <code>code</code> and <strong>a <em>b</em> c</strong>');
  });
  it('lists, ordered and not', () => {
    expect(html('- one\n- **two**\n\n'.trim())).toBe('<ul><li>one</li><li><strong>two</strong></li></ul>');
    expect(html('1. a\n2) b')).toBe('<ol><li>a</li><li>b</li></ol>');
  });
  it('a paragraph before a list, a heading and a quote', () => {
    expect(html('Plan:\n- a\n- b')).toBe('<p>Plan:</p><ul><li>a</li><li>b</li></ul>');
    expect(html('## Today')).toBe('<p class="md-h">Today</p>');
    expect(html('> a\n> b')).toContain('class="md-quote"');
  });
  it('a fence, even one still open', () => {
    expect(html('```\nconst a = 1;\n```')).toBe('<pre><code>const a = 1;</code></pre>');
    expect(html('```\nstill')).toBe('<pre><code>still</code></pre>');
  });
  it('a plain line is only its text, as before', () => {
    expect(html('Just a line.')).toBe('Just a line.');
  });
  // Owner 12-11: a reply the agent wrote on two lines showed as one run-on line.
  it('a line break the agent wrote stays a line break', () => {
    expect(html('Just a line.\nSecond.')).toBe('Just a line.<br>Second.');
    expect(html('오늘은 **볼드**입니다.\n자세한 건 아래.\n\n- 첫째')).toBe('<p>오늘은 <strong>볼드</strong>입니다.<br>자세한 건 아래.</p><ul><li>첫째</li></ul>');
  });
  it('an address in angle brackets is a link, without the brackets', () => {
    expect(html('원문 <https://example.com/a/b>')).toBe('원문 <a href="https://example.com/a/b">example.com/…</a>');
  });
});

describe('what is not markdown stays as written', () => {
  it('marks that never close', () => {
    expect(html('**still being wri')).toBe('**still being wri');
    expect(html('a * b * c, 2*3')).toBe('a * b * c, 2*3');
  });
  it('snake_case and a price of 3_000', () => {
    expect(html('my_var_name and file_name_here')).toBe('my_var_name and file_name_here');
  });
  it('escapes', () => {
    expect(html('\\*not bold\\*')).toBe('*not bold*');
  });
  it('html is text, never markup', () => {
    expect(html('<img src=x onerror=alert(1)> **b**')).toBe('&lt;img src=x onerror=alert(1)&gt; <strong>b</strong>');
  });
});

describe('a link is a hyperlink, and only a safe one', () => {
  it('a labelled link keeps its words', () => {
    expect(html('후기 ([방문 후기](https://m.blog.naver.com/hyewon0705/224405403899))')).toBe('후기 (<a href="https://m.blog.naver.com/hyewon0705/224405403899">방문 후기</a>)');
  });
  it('a bare address is shown as its site, and a cut path says so', () => {
    expect(html('See https://www.example.com/a/b?x=1. Then')).toBe('See <a href="https://www.example.com/a/b?x=1">example.com/…</a>. Then');
    expect(html('https://example.com')).toBe('<a href="https://example.com/">example.com</a>');
  });
  it('a label that is itself an address is shortened', () => {
    expect(html('[https://example.com/very/long](https://example.com/very/long)')).toBe('<a href="https://example.com/very/long">example.com/…</a>');
  });
  it('an address with escaped bytes and a bracket in a path holds together', () => {
    expect(html('[x](https://hotel.example/offers/%EB%B0%94-(a)-b)')).toBe('<a href="https://hotel.example/offers/%EB%B0%94-(a)-b">x</a>');
  });
  it('only https, with no name or password in it', () => {
    expect(html('[a](http://example.com/x)')).not.toContain('<a');
    expect(html('[a](javascript:alert(1))')).not.toContain('<a');
    expect(html('[a](https://apple.com@evil.example/x)')).not.toContain('<a');
    expect(html('https://localhost/x')).not.toContain('<a');
  });
  it('an image is no image', () => {
    expect(html('![a](https://example.com/a.png)')).not.toContain('<img');
  });
});

describe('plain, for a notification', () => {
  it('a line break is a space', () => {
    expect(plain('one\ntwo')).toBe('one two');
  });
  it('has no marks', () => {
    expect(plain('**Booked**, `Seongsu`\n- a\n- [b](https://example.com/x)')).toBe('Booked, Seongsu a b');
  });
});

describe('blocks', () => {
  it('a quote joins its lines', () => {
    expect(blocks('> a\n> b')).toHaveLength(1);
  });
});
