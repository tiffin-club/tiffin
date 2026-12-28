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

/** The card of a page whose files the asker may have; null where there is none to be made, and its cover stands for it. */
export async function cardOf(env: { R2: R2Bucket; IMAGES?: ImagesBinding }, id: string, cover: string): Promise<ArrayBuffer | null> {
  const at = `pages/${id}/${CARD_FILE}`, from = `pages/${id}/assets/${cover}`;
  const [kept, now] = await Promise.all([env.R2.get(at), env.R2.head(from)]);
  if (!now) return null;
  if (kept?.customMetadata?.of === now.etag) return kept.arrayBuffer();
  if (!env.IMAGES) return null;
  try {
    const o = await env.R2.get(from);
    if (!o) return null;
    const made = await drawn(env.IMAGES, await o.arrayBuffer());
    await env.R2.put(at, made, { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { of: o.etag } });
    return made;
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', event: 'card.failed', page: id, error: String(e).slice(0, 200) }));
    return null;
  }
}
