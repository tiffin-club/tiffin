import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { appsNow, appsOf, forgetApps, YOUNG_MS } from '../web/src/apps.js';

/* The AIs somebody connected are wanted by many places of the app at once (owner 12-30: five calls as one work opened). They are asked for once. */
let asked = 0, answer: () => Promise<Response>;
const says = (...names: string[]) => () => Promise.resolve(Response.json({ apps: names.map((name) => ({ name })) }));
const names = async (old?: number) => (await appsNow(old))?.map((a) => a.name) ?? null;
beforeEach(() => { vi.useFakeTimers(); forgetApps(); asked = 0; answer = says('One'); vi.stubGlobal('fetch', () => { asked++; return answer(); }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('all who ask while an answer is awaited get that one, and one who does not mind an old answer the last', async () => {
  expect(await Promise.all([names(), names(), names(YOUNG_MS)])).toEqual([['One'], ['One'], ['One']]); expect(asked).toBe(1);
  expect(await names(YOUNG_MS)).toEqual(['One']); expect(asked).toBe(1);
  vi.advanceTimersByTime(YOUNG_MS); await names(YOUNG_MS); expect(asked).toBe(2);
});
it('one who waits for a change is always told anew, and so is everyone once an app was switched', async () => {
  await names(); answer = says('One', 'Two'); expect(await names()).toEqual(['One', 'Two']);
  answer = says('Two'); forgetApps(); expect(await names(YOUNG_MS)).toEqual(['Two']); expect(asked).toBe(3);
});
it('what was heard before a sign-in is not told after it', async () => {
  appsOf(''); answer = says(); await names(); appsOf(''); await names(YOUNG_MS); expect(asked).toBe(1);
  appsOf('ana@tiffin.test'); answer = says('One'); expect(await names(YOUNG_MS)).toEqual(['One']); expect(asked).toBe(2);
});
it('no answer is null, and is never kept', async () => {
  answer = () => Promise.reject(new Error('offline')); expect(await names()).toBeNull();
  answer = () => Promise.resolve(new Response('no', { status: 503 })); expect(await names(YOUNG_MS)).toBeNull();
  answer = says('One'); expect(await names(YOUNG_MS)).toEqual(['One']); expect(asked).toBe(3);
});
