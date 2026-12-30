import { change } from '../src/page/confirm.js';

/** Its owner presses Keep on the change an app sent (src/page/confirm.ts): it is up, or in the Lounge once it has been played. A page with none waiting is left as it is. */
export async function pressKeep(env: object, page: string): Promise<void> {
  const at = env as Parameters<typeof change>[0];
  const r = await at.DB.prepare('SELECT c.next, p.place FROM page_checks c JOIN pages p ON p.id = c.page_id WHERE c.page_id = ? AND c.yours = 1').bind(page).first<{ next: string; place: string }>();
  const out = r && await change(at, page, { change: r.next, do: 'keep' }, r.place);
  if (out && !(out[0] as { ok?: boolean }).ok) throw new Error(`${page} was not kept: ${JSON.stringify(out)}`);
}
