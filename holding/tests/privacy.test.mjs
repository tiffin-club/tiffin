// The privacy policy at tiffin.club/privacy states what PIPA art. 30 and GDPR art. 13 ask for, so it cannot drift
// silently from what the app does. Run: node --test holding/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

const page = async () => {
  const r = await worker.fetch(new Request('https://tiffin.club/privacy'));
  assert.equal(r.status, 200);
  return r.text();
};
const text = (html) => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the talk is kept 30 days, then deleted, in both languages', async () => {
  const t = text(await page());
  assert.match(t, /30 days/);
  assert.match(t, /30일/);
});

test('names every processor the talk and the account reach', async () => {
  const t = text(await page());
  for (const name of ['Cloudflare', 'Anthropic', 'OpenAI', 'Google']) assert.ok(t.includes(name), name);
});

test('says the talk is not used to train models and that the service runs on generative AI', async () => {
  const t = text(await page());
  assert.match(t, /not used to train/i);
  assert.match(t, /generative AI/i);
  assert.match(t, /생성형 인공지능/);
});

test('has a Korean section, the privacy contact and the date', async () => {
  const html = await page();
  assert.match(html, /<section lang="ko"/);
  assert.match(html, /개인정보 처리방침/);
  assert.match(html, /개인정보 보호책임자/);
  assert.match(html, /mailto:ckiwon7@gmail\.com/);
  assert.match(text(html), /Last updated: 2026-12-10/);
});

test('a deleted page waits 30 days in the Trash, said in both languages', async () => {
  const t = text(await page());
  assert.match(t, /A page you delete waits 30 days in Trash/);
  assert.match(t, /삭제한 페이지는 프로필의 휴지통에서 30일 동안/);
});
