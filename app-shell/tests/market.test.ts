import { describe, expect, it } from 'vitest';
import { languageOf, mannerOf, mannerFor, marketOf, rules } from '../src/market/packs.js';

const shopify = { host: 'shop.example.com', currency: 'USD' };
const cafe24 = { host: 'm.yarn-a.com', currency: 'KRW' };
const keys = { YOUTUBE_API_KEY: 'set', NAVER_CLIENT_ID: 'set' };

describe('a store belongs to the market it sells in', () => {
  it('reads it from the currency, then the domain', () => {
    expect(marketOf(shopify)).toBe('US');
    expect(marketOf(cafe24)).toBe('KR');
    expect(marketOf({ host: 'brand.co.kr', currency: '' })).toBe('KR');
    expect(marketOf({ host: 'brand.jp', currency: 'JPY' })).toBeNull();
  });
});

describe('commerce follows the store; what is shown and who may see it follow the person', () => {
  it('hands a verified US store over with a cart, wherever the person is', () => {
    const r = rules({ store: shopify, verified: true, viewer: 'KR', keys });
    expect(r.handoff).toBe('cart');
    expect(r.sources).toEqual(['store', 'youtube', 'naver']);
    expect(r.minAge).toBe(14);
  });

  it('only links to the store when it is not verified, or its market has no agent checkout yet', () => {
    expect(rules({ store: shopify, verified: false, viewer: 'US', keys }).handoff).toBe('link');
    expect(rules({ store: cafe24, verified: true, viewer: 'KR', keys }).handoff).toBe('link');
  });

  it('gives a market it does not know the core alone', () => {
    const r = rules({ store: { host: 'brand.jp', currency: 'JPY' }, verified: true, viewer: 'JP', keys });
    expect(r).toMatchObject({ handoff: 'link', sources: ['store', 'youtube'], minAge: 13 });
  });

  it('leaves out a source whose key the owner has not set', () => {
    expect(rules({ store: shopify, verified: true, viewer: 'KR', keys: {} }).sources).toEqual(['store']);
    expect(rules({ store: shopify, verified: true, viewer: 'US', keys: { YOUTUBE_API_KEY: 'set' } }).sources).toEqual(['store', 'youtube']);
  });
});

describe('the agent talks the way the person’s market talks', () => {
  it('opens in Korean 해요체 in Korea, reads silence as asking for something easier, and never presses', () => {
    const m = mannerOf('kr');
    expect(m.lang).toBe('ko');
    expect(m.ways.join(' ')).toMatch(/해요체.*반말/);
    expect(m.ways.join(' ')).toMatch(/눈치/);
    expect(m.unsure).toBe('잘 모르겠어요, 골라 주세요');
  });

  it('opens in direct US English in the US, and plainly anywhere it does not know', () => {
    expect(mannerOf('US')).toMatchObject({ lang: 'en', unsure: 'Not sure, you pick' });
    expect(mannerOf('US').ways.join(' ')).toMatch(/low-context/);
    expect(mannerOf('JP').ways.join(' ')).toMatch(/Assume no culture/);
    expect(mannerOf('')).toBe(mannerOf('JP'));
  });
});

describe('the reply speaks the language of the last line', () => {
  it('reads the language from the words, and none from a bare link', () => {
    expect(languageOf('안녕')).toBe('ko');
    expect(languageOf('What should I read')).toBe('en');
    expect(languageOf('https://m.yarn-a.com/shop')).toBeNull();
    expect(languageOf('m.yarn-a.com')).toBeNull();
    expect(languageOf('이거 https://x.com 봐줘')).toBe('ko');
    expect(languageOf('')).toBeNull();
  });
  it('follows the words over the country, and the country only for a bare link', () => {
    expect(mannerFor('US', '오늘 뭐 읽을까요')).toBe(mannerOf('KR'));
    expect(mannerFor('US', '오늘 뭐 읽을까요').unsure).toBe('잘 모르겠어요, 골라 주세요');
    expect(mannerFor('KR', 'What should I read today')).toBe(mannerOf('JP'));
    expect(mannerFor('US', 'What should I read today')).toBe(mannerOf('US'));
    expect(mannerFor('KR', 'm.yarn-a.com')).toBe(mannerOf('KR'));
  });
});
