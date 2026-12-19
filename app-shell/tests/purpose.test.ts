import { describe, expect, it } from 'vitest';
import { purpose, APPEAL } from '../src/make/purpose.js';
import { appealed, appealKey } from '../src/page/appeal.js';
import { publishPage } from '../src/page/bundle.js';
import { d1 } from './d1.js';

/*
 * S3, the static purpose check (docs/UPLOAD_CHECK.md, src/make/purpose.ts): a page that asks for a password or a card
 * beside a lure, or reads it and passes it on, is refused with how to appeal; a drawn login or checkout passes.
 */
const LOGIN = '<form><label>Email<input type="email"></label><label>Password<input type="password" name="pw"></label><button>Sign in</button></form>';
const CARD = '<form><input name="cardnumber" placeholder="Card number"><input name="cvc" placeholder="CVC"><button>Pay</button></form>';

describe('S3 refuses what is built to take a sign-in or a card', () => {
  it('a password field beside a lure', () => {
    const got = purpose(`<h1>Your account has been suspended</h1><p>Verify your account to continue.</p>${LOGIN}`);
    expect(got).toEqual([expect.objectContaining({ code: 'PHISHING', says: expect.stringContaining('a password') })]);
    expect(got[0]!.says).toContain(APPEAL);
  });
  it('a card field beside a lure', () => {
    expect(purpose(`<p>Update your payment details to keep your subscription.</p>${CARD}`)[0]).toMatchObject({ code: 'PHISHING', says: expect.stringContaining('card') });
  });
  it('a field whose value a script reads and passes on, in the html or in a script file', () => {
    expect(purpose(`${LOGIN}<script>document.querySelector('button').onclick=()=>tiffin.action({p:document.querySelector('[name=pw]').value})</script>`)).toHaveLength(1);
    expect(purpose(CARD, ["const v = document.querySelector('[name=cardnumber]').value; parent.postMessage(v, '*');"])).toHaveLength(1);
    expect(purpose('<div id="f"></div>', ["const i = document.createElement('input'); i.type = 'password'; i.onchange = () => navigator.sendBeacon('/x', i.value);"])).toHaveLength(1);
  });
});

describe('S3 lets ordinary pages through', () => {
  it('a login or checkout screen drawn as a design', () => {
    expect(purpose(`<h1>Sign in</h1>${LOGIN}<p>Forgot your password?</p>`)).toEqual([]);
    expect(purpose(`<h2>Checkout</h2>${CARD}<script>document.querySelector('button').onclick=()=>{document.body.classList.add('paid')}</script>`)).toEqual([]);
  });
  it('a form with no password or card, even with lures and a send', () => {
    expect(purpose('<p>Verify your account</p><input name="email"><script>tiffin.action({e:document.querySelector("input").value})</script>')).toEqual([]);
  });
  it('a game that reads its own inputs and keeps a score, with no password or card', () => {
    expect(purpose('<input type="range" id="s"><script>s.oninput=()=>tiffin.action({speed:s.value})</script>')).toEqual([]);
  });
  it('words about passwords and cards with no field', () => {
    expect(purpose('<article><h1>How to pick a strong password</h1><p>Never re-enter your password on a page a message sent you to. Your card number and CVC are yours.</p></article>')).toEqual([]);
  });
});

describe('an appeal is kept once and read when the same upload comes again', () => {
  const PAGE = `<!doctype html><html><head><title>t</title></head><body><p>Verify your account</p>${LOGIN}</body></html>`;
  function world() {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    const kept = new Map<string, string>();
    const R2 = {
      put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
      get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, httpMetadata: {} } : null),
      delete: async () => undefined,
      list: async () => ({ objects: [] }),
    } as unknown as R2Bucket;
    return { db, raw, R2 };
  }
  it('refused without an appeal; held with one; the answer comes back on the same upload', async () => {
    const { db, raw, R2 } = world();
    const env = { DB: db, R2 };
    const up = (extra: Record<string, unknown> = {}) => publishPage(env, 'g_1', { subject: 'Test', title: 'Test', html: PAGE, ...extra });
    const [first, s1] = await up();
    expect(s1).toBe(422);
    expect((first as { faults: { code: string }[] }).faults[0]!.code).toBe('PHISHING');
    const [second] = await up({ appeal: 'A lesson that shows students what a fake sign-in looks like.' });
    expect((second as { faults: { says: string }[] }).faults[0]!.says).toMatch(/^appeal received/);
    expect(raw.prepare('SELECT note, state FROM upload_appeals').get()).toMatchObject({ note: 'A lesson that shows students what a fake sign-in looks like.', state: 'waiting' });
    const sha = (raw.prepare('SELECT sha FROM upload_appeals').get() as { sha: string }).sha;
    expect(await (await R2.get(appealKey(sha)))!.text()).toContain('Verify your account');
    const [third] = await up();
    expect((third as { faults: { says: string }[] }).faults[0]!.says).toMatch(/still waiting/);
    raw.prepare("UPDATE upload_appeals SET state = 'upheld'").run();
    const [fourth] = await up();
    expect((fourth as { faults: { says: string }[] }).faults[0]!.says).toMatch(/kept this refusal, which is final$/);
  });
  it('an empty appeal line is no appeal, and an allowed upload is let past S3', async () => {
    const { db, raw, R2 } = world();
    const env = { DB: db, R2 };
    const f = { code: 'PHISHING' as const, at: 'the html', says: 's' };
    expect(await appealed(env, 'g_1', f, 'x', '   ')).toBe('none');
    expect(await appealed(env, 'g_1', f, 'x', 'why')).toBe('sent');
    raw.prepare("UPDATE upload_appeals SET state = 'allowed'").run();
    expect(await appealed(env, 'g_1', f, 'x', undefined)).toBe('allowed');
    expect(await appealed(env, 'g_2', f, 'x', undefined)).toBe('none');
  });
});
