import { pages, publishPage } from '../src/page/bundle.js';
import { bucket } from './bucket.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';

/** One person's page put up as an upload puts it, in the Lounge, and asked for as a browser asks. */
export async function keptPage(page: { subject: string; title: string; html?: string }) {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const [made] = await publishPage(env, 'p1', { html: '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1></body></html>', ...page });
  const { id } = made as { id: string };
  raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
  const get = async (path: string): Promise<Response> => (await pages(new Request(ORIGIN + path), env as never))!;
  return { env, raw, id, get };
}
