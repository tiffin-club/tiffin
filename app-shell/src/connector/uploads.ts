import { PAGE_ASSET_MAX, PAGE_HTML_MAX } from '../page/limits.js';

/*
 * A page sent in pieces. An app whose tool calls are capped near 64 KB (claude.ai) cannot give publish_page a large html
 * or file in one argument: it starts an upload, appends its chunks by index, then publishes by the upload's id. The
 * chunks wait in R2 under tmp/mcp-uploads/{person}/{upload_id}/, for that person only, never listed or served, and go
 * once the page is up. The time is in the id, so an upload left behind is let go when the person starts the next one.
 */
export const UPLOAD_HELD_MS = 24 * 60 * 60 * 1000;
/** One chunk, in characters: under the ~64 KB a call can carry once wrapped in JSON-RPC. */
export const CHUNK_MAX = 64 * 1024;
/** Indexes 0..999: one upload is read whole in one R2 list. */
export const PARTS_MAX = 1000;

export type Kind = 'html' | 'asset';
type Meta = { kind: Kind; name: string | null; at: number };
export type UploadError = { error: 'NO_UPLOAD' | 'BAD_UPLOAD' | 'BAD_CHUNK' | 'UPLOAD_TOO_BIG' | 'UPLOAD_EMPTY' | 'UPLOAD_MISSING' | 'UPLOAD_NOT_HTML' | 'UPLOAD_NOT_ASSET' | 'UPLOAD_AND_HTML'; missing?: number[] };

const ROOT = (person: string): string => `tmp/mcp-uploads/${person.replace(/[^\w-]/g, '')}/`;
const ID = /^up_([0-9a-z]{9})[0-9a-z]{16}$/;
const PART = /\/part_(\d+)$/;
const B64 = /^[A-Za-z0-9+/=]+$/;
const enc = new TextEncoder();

/** Every key under a prefix, page after page. */
async function keys(r2: R2Bucket, prefix: string): Promise<{ key: string; size: number }[]> {
  const out: { key: string; size: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await r2.list({ prefix, ...(cursor ? { cursor } : {}) });
    out.push(...page.objects.map((o) => ({ key: o.key, size: o.size })));
    cursor = page.truncated ? (page as { cursor?: string }).cursor : undefined;
  } while (cursor);
  return out;
}

/** The upload's meta, for its own person and within its time; nothing for any other id. */
async function metaOf(r2: R2Bucket, person: string, id: unknown, now: number): Promise<{ id: string; meta: Meta } | null> {
  const m = typeof id === 'string' ? ID.exec(id) : null;
  if (!m || now - parseInt(m[1]!, 36) > UPLOAD_HELD_MS) return null;
  const o = await r2.get(ROOT(person) + id + '/meta.json');
  if (!o) return null;
  try { return { id: id as string, meta: JSON.parse(await o.text()) as Meta }; } catch { return null; }
}

/** Starts an upload of a page's html or of one of its files, and gives its id. This person's old uploads are let go first. */
export async function startUpload(r2: R2Bucket, person: string, a: { kind?: unknown; name?: unknown }, now = Date.now()): Promise<{ id: string } | UploadError> {
  if (a.kind !== 'html' && a.kind !== 'asset') return { error: 'BAD_UPLOAD' };
  if (a.name !== undefined && (typeof a.name !== 'string' || !/^[\w.-]{1,120}$/.test(a.name))) return { error: 'BAD_UPLOAD' };
  const old = (await keys(r2, ROOT(person)).catch(() => [])).filter((o) => {
    const m = ID.exec(o.key.slice(ROOT(person).length).split('/')[0] ?? '');
    return !m || now - parseInt(m[1]!, 36) > UPLOAD_HELD_MS;
  }).map((o) => o.key);
  for (let i = 0; i < old.length; i += 1000) await r2.delete(old.slice(i, i + 1000)).catch(() => undefined);
  const id = 'up_' + now.toString(36).padStart(9, '0') + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join('');
  const meta: Meta = { kind: a.kind, name: typeof a.name === 'string' ? a.name : null, at: now };
  await r2.put(ROOT(person) + id + '/meta.json', JSON.stringify(meta), { httpMetadata: { contentType: 'application/json' } });
  return { id };
}

/**
 * Keeps one chunk at its index; the same index sent again replaces it. Html is UTF-8 text; a file is base64, cut
 * anywhere. Refused at once when it would carry the upload past what a page's html or one file may be.
 */
export async function appendChunk(r2: R2Bucket, person: string, a: { upload_id?: unknown; index?: unknown; chunk?: unknown }, now = Date.now()): Promise<{ parts: number; bytes: number } | UploadError> {
  const up = await metaOf(r2, person, a.upload_id, now);
  if (!up) return { error: 'NO_UPLOAD' };
  const i = a.index;
  if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= PARTS_MAX) return { error: 'BAD_CHUNK' };
  if (typeof a.chunk !== 'string' || !a.chunk || a.chunk.length > CHUNK_MAX) return { error: 'BAD_CHUNK' };
  const chunk = up.meta.kind === 'asset' ? a.chunk.replace(/\s+/g, '') : a.chunk;
  if (up.meta.kind === 'asset' && !B64.test(chunk)) return { error: 'BAD_CHUNK' };
  const body = enc.encode(chunk);
  const prefix = ROOT(person) + up.id + '/';
  const others = (await keys(r2, prefix)).filter((o) => PART.test(o.key) && o.key !== `${prefix}part_${i}`);
  const bytes = others.reduce((n, o) => n + o.size, 0) + body.byteLength;
  // A file's chunks are base64: four characters carry three bytes.
  if (up.meta.kind === 'html' ? bytes > PAGE_HTML_MAX : Math.floor(bytes * 0.75) > PAGE_ASSET_MAX) return { error: 'UPLOAD_TOO_BIG' };
  await r2.put(`${prefix}part_${i}`, body);
  return { parts: others.length + 1, bytes };
}

/** The whole of an upload, its chunks in order; refused, naming them, when any before the last is missing. */
async function assemble(r2: R2Bucket, person: string, id: unknown, want: Kind, now: number): Promise<{ id: string; text: string; name: string | null } | UploadError> {
  const up = await metaOf(r2, person, id, now);
  if (!up) return { error: 'NO_UPLOAD' };
  if (up.meta.kind !== want) return { error: want === 'html' ? 'UPLOAD_NOT_HTML' : 'UPLOAD_NOT_ASSET' };
  const prefix = ROOT(person) + up.id + '/';
  const have = new Set((await keys(r2, prefix)).map((o) => PART.exec(o.key)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])));
  if (!have.size) return { error: 'UPLOAD_EMPTY' };
  const last = Math.max(...have);
  const missing = Array.from({ length: last + 1 }, (_, i) => i).filter((i) => !have.has(i));
  if (missing.length) return { error: 'UPLOAD_MISSING', missing };
  const parts = await Promise.all(Array.from({ length: last + 1 }, (_, i) => r2.get(`${prefix}part_${i}`).then((o) => (o ? o.text() : null))));
  if (parts.some((p) => p === null)) return { error: 'UPLOAD_MISSING', missing: parts.flatMap((p, i) => (p === null ? [i] : [])) };
  return { id: up.id, text: parts.join(''), name: up.meta.name };
}

/**
 * publish_page's arguments with every upload put together: upload_id becomes html, and an asset's upload_id becomes its
 * base64. Gives the uploads it used, to let go of once the page is up. Arguments with no upload come back as they were.
 */
export async function fromUploads(r2: R2Bucket, person: string, args: Record<string, unknown>, now = Date.now()): Promise<{ args: Record<string, unknown>; used: string[] } | UploadError> {
  const used: string[] = [];
  const out = { ...args };
  if (args.upload_id !== undefined) {
    if (args.html !== undefined) return { error: 'UPLOAD_AND_HTML' };
    const got = await assemble(r2, person, args.upload_id, 'html', now);
    if ('error' in got) return got;
    out.html = got.text; used.push(got.id);
    delete out.upload_id;
  }
  if (Array.isArray(args.assets)) {
    const assets: unknown[] = [];
    for (const a of args.assets) {
      const id = a && typeof a === 'object' ? (a as { upload_id?: unknown }).upload_id : undefined;
      if (id === undefined) { assets.push(a); continue; }
      const got = await assemble(r2, person, id, 'asset', now);
      if ('error' in got) return got;
      const { upload_id: _, ...rest } = a as Record<string, unknown>;
      assets.push({ ...rest, name: rest.name ?? got.name, base64: got.text });
      used.push(got.id);
    }
    out.assets = assets;
  }
  return { args: out, used };
}

/** Lets go of uploads once what they carried is kept. */
export async function dropUploads(r2: R2Bucket, person: string, ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    if (!ID.test(id)) continue;
    const ks = (await keys(r2, ROOT(person) + id + '/').catch(() => [])).map((o) => o.key);
    for (let i = 0; i < ks.length; i += 1000) await r2.delete(ks.slice(i, i + 1000)).catch(() => undefined);
  }
}
