/*
 * What a request to C-Side's box carries. A page's own files go raw, one after another behind the JSON (cside/box/body.mjs),
 * so the box plays any page tiffin keeps (30 MB) and the app never holds a second, longer copy of it: in base64 inside the
 * JSON a page past about 17 MB was refused by the box and went up unseen. Files the house's maker made, a few small pictures
 * already in base64, go as JSON as before.
 */
export const RAW = 'application/x-tiffin-look';
/** The most a raw request may be (cside/box/body.mjs MAX_RAW). */
export const RAW_MAX = 48_000_000;

/** A page's file as the box takes it: in base64, by its bytes, or read when its turn comes to be sent. */
export type LookFile = { name: string; type?: string } & (
  | { base64: string; bytes?: undefined; read?: undefined }
  | { bytes: Uint8Array; base64?: undefined; read?: undefined }
  | { size: number; read: () => Promise<Uint8Array>; base64?: undefined; bytes?: undefined });

const typeOf = (f: LookFile): string => f.type ?? (/\.png$/i.test(f.name) ? 'image/png' : /\.webp$/i.test(f.name) ? 'image/webp' : 'image/jpeg');
const plain = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** A file's bytes. */
export const bytesOf = async (f: LookFile): Promise<Uint8Array> => (f.bytes ?? (f.read ? await f.read() : plain(f.base64)));
/** How many bytes a file is, without reading it. */
export const sizeOf = (f: LookFile): number => (f.bytes ? f.bytes.length : f.read ? f.size : Math.floor(f.base64.replace(/=+$/, '').length * 3 / 4));

/** A request's body and its type, for the box: `head` is the JSON (page, loads), `files` the page's own. */
export function boxBody(head: Record<string, unknown>, files: readonly LookFile[] = []): { type: string; body: string | ReadableStream<Uint8Array> } {
  if (files.every((f) => f.base64 !== undefined)) return { type: 'application/json', body: JSON.stringify({ ...head, files: files.map((f) => ({ name: f.name, base64: f.base64, type: typeOf(f) })) }) };
  const json = new TextEncoder().encode(JSON.stringify({ ...head, files: files.map((f) => ({ name: f.name, type: typeOf(f), size: sizeOf(f) })) }));
  const first = new Uint8Array(4 + json.length);
  new DataView(first.buffer).setUint32(0, json.length);
  first.set(json, 4);
  let i = -1;
  return { type: RAW, body: new ReadableStream<Uint8Array>({
    async pull(c) {
      if (i < 0) { i = 0; c.enqueue(first); return; }
      for (; i < files.length;) {
        const f = files[i++]!, b = await bytesOf(f);
        // Changed since it was listed: the box would read the next file from the middle of this one.
        if (b.length !== sizeOf(f)) throw new Error(`${f.name} is ${b.length} bytes where ${sizeOf(f)} were listed`);
        if (b.length) { c.enqueue(b); return; }
      }
      c.close();
    },
  }) };
}
