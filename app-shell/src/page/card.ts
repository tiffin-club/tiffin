/*
 * The picture a shared link carries (review 12-23: 45 of 54 covers stand upright, and X, KakaoTalk and Slack cut a link's
 * picture to a lying one, so a work showed as the middle strip of its cover). The cover, whole, on its own blurred light,
 * at the size every reader of a link takes. A cover that lies already fills it.
 *
 * Made the first time it is asked for, by Cloudflare Images (the IMAGES binding), and kept beside the page's files, so it goes
 * with them; made again when the cover is another. Where it cannot be made the cover itself is the picture, as before.
 * Who may have it is decided where the page's files are served (bundle.ts), so a private work's stays behind its key.
 */
export const CARD_FILE = '~card.jpg', CARD_W = 1200, CARD_H = 630;
/** X cuts 1200x630 to 2:1, 15 px off the top and the foot: the cover keeps inside that. */
const AIR = 20;

/** Where the cover stands on the card, in pixels: whole, in the middle. Null: it is near enough the card's shape to fill it. */
export function placeOf(w: number, h: number): { width: number; height: number; left: number; top: number } | null {
  const shape = w / h;
  if (shape >= 1.7 && shape <= 2.1) return null;
  const by = Math.min((CARD_W - 2 * AIR) / w, (CARD_H - 2 * AIR) / h), width = Math.round(w * by), height = Math.round(h * by);
  return { width, height, left: Math.round((CARD_W - width) / 2), top: Math.round((CARD_H - height) / 2) };
}

async function drawn(images: ImagesBinding, cover: ArrayBuffer): Promise<ArrayBuffer> {
  const read = (): ReadableStream<Uint8Array> => new Response(cover).body as ReadableStream<Uint8Array>;
  const info = await images.info(read());
  if (!('width' in info)) throw new Error('NO_SIZE');
  const at = placeOf(info.width, info.height);
  const ground = images.input(read()).transform({ width: CARD_W, height: CARD_H, fit: 'cover', ...(at ? { blur: 60, brightness: 0.6 } : {}) });
  const card = at ? ground.draw(images.input(read()).transform({ width: at.width, height: at.height, fit: 'squeeze' }), { left: at.left, top: at.top }) : ground;
  return (await card.output({ format: 'image/jpeg', quality: 86 })).response().arrayBuffer();
}

/** The cover as an agent is shown it among others in one answer (connector/mcp/seen.ts): upright and small, no more than this of bytes. */
export const FACE_FILE = '~face.jpg', FACE_MOST = 64_000;
const FACE = { width: 360, height: 780, fit: 'scale-down' } as const;

const faced = async (images: ImagesBinding, cover: ArrayBuffer): Promise<ArrayBuffer> =>
  (await images.input(new Response(cover).body as ReadableStream<Uint8Array>).transform(FACE).output({ format: 'image/jpeg', quality: 80 })).response().arrayBuffer();

/** The icon a work has on a Home Screen (homescreen.ts): the middle of its cover, square and with nothing to see through, for an iPhone rounds it itself. */
export const ICON_FILE = '~icon.png', ICON_SIDE = 512;
const iconed = async (images: ImagesBinding, cover: ArrayBuffer): Promise<ArrayBuffer> =>
  (await images.input(new Response(cover).body as ReadableStream<Uint8Array>).transform({ width: ICON_SIDE, height: ICON_SIDE, fit: 'cover' }).output({ format: 'image/png', background: '#111112' })).response().arrayBuffer();

/** A picture made of a cover the first time it is asked for, and kept under `file` until the cover is another; null where none can be made. */
async function madeOf(env: { R2: R2Bucket; IMAGES?: ImagesBinding }, id: string, cover: string, file: string, make: typeof drawn, contentType = 'image/jpeg'): Promise<ArrayBuffer | null> {
  const at = `pages/${id}/${file}`, from = `pages/${id}/assets/${cover}`;
  const [kept, now] = await Promise.all([env.R2.get(at), env.R2.head(from)]);
  if (!now) return null;
  if (kept?.customMetadata?.of === now.etag) return kept.arrayBuffer();
  if (!env.IMAGES) return null;
  try {
    const o = await env.R2.get(from);
    if (!o) return null;
    const made = await make(env.IMAGES, await o.arrayBuffer());
    await env.R2.put(at, made, { httpMetadata: { contentType }, customMetadata: { of: o.etag } });
    return made;
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', event: 'card.failed', page: id, error: String(e).slice(0, 200) }));
    return null;
  }
}

/** The card of a page whose files the asker may have; null where there is none to be made, and its cover stands for it. */
export const cardOf = (env: { R2: R2Bucket; IMAGES?: ImagesBinding }, id: string, cover: string): Promise<ArrayBuffer | null> => madeOf(env, id, cover, CARD_FILE, drawn);
/** The Home Screen icon of a page whose files the asker may have; null where there is none to be made, and tiffin's stands for it. */
export const iconOf = (env: { R2: R2Bucket; IMAGES?: ImagesBinding }, id: string, cover: string): Promise<ArrayBuffer | null> => madeOf(env, id, cover, ICON_FILE, iconed, 'image/png');
/** The small upright picture of a page the asker may have; null where there is none, or it is too heavy to stand beside others. */
export async function faceOf(env: { R2: R2Bucket; IMAGES?: ImagesBinding }, id: string, cover: string): Promise<ArrayBuffer | null> {
  const face = await madeOf(env, id, cover, FACE_FILE, faced);
  return face && face.byteLength <= FACE_MOST ? face : null;
}

/**
 * The cover as the app itself shows it: as a maker sends one it may weigh megabytes, and a phone waits on it before the work is there to see. The same
 * picture, no larger than any screen shows it, made after the first who asks has had their answer, and kept beside the page's files until the cover is another.
 * An empty one says that nothing lighter could be made: the cover as it was sent is the picture then, and it is not tried again.
 */
export const LIGHT_FILE = '~cover.webp', LIGHT_FROM = 100_000;
const LIGHT = { width: 1920, height: 2796, fit: 'scale-down' } as const;

/** The app's own <img>, in a browser that reads WebP. A work's own pictures come from its frame, which has no origin: those are as they were sent. */
export const showsCover = (request: Request): boolean => { const h = request.headers; return h.get('sec-fetch-dest') === 'image' && h.get('sec-fetch-site') === 'same-origin' && /image\/webp/.test(h.get('accept') ?? '') && !h.has('range'); };

export async function lightOf(env: { R2: R2Bucket; IMAGES?: ImagesBinding; WAIT?: (p: Promise<unknown>) => void }, id: string, cover: { etag: string; size: number; type: string }, from: string): Promise<R2ObjectBody | null> {
  if (cover.size < LIGHT_FROM || !/^image\/(?:jpeg|png|webp)$/.test(cover.type)) return null;
  const at = `pages/${id}/${LIGHT_FILE}`, kept = await env.R2.get(at);
  if (kept?.customMetadata?.of === cover.etag) return kept.size ? kept : null;
  const images = env.IMAGES;
  if (!images || !env.WAIT) return null;
  env.WAIT((async () => {
    const o = await env.R2.get(from);
    if (!o || o.etag !== cover.etag) return;
    const made = await images.input(o.body).transform(LIGHT).output({ format: 'image/webp', quality: 82 }).then((r) => r.response().arrayBuffer())
      .catch((e: unknown) => { console.error(JSON.stringify({ level: 'error', event: 'cover.light', page: id, error: String(e).slice(0, 200) })); return null; });
    await env.R2.put(at, made && made.byteLength < cover.size * 0.9 ? made : new ArrayBuffer(0), { httpMetadata: { contentType: 'image/webp' }, customMetadata: { of: cover.etag } });
  })().catch(() => undefined));
  return null;
}
