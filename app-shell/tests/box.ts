import { readBody } from '../../cside/box/body.mjs';

/** What a request to C-Side's box carried, read as the box reads it (cside/box/body.mjs), its files in base64 as tests compare them. */
export interface Sent { page?: string; files: { name: string; type: string; base64: string }[]; loads: (Record<string, unknown> & { html?: string; steps: unknown[] })[] }
export async function sentTo(init: RequestInit | undefined): Promise<Sent> {
  const type = new Headers(init?.headers).get('content-type') ?? 'application/json', b = init?.body;
  const { body, files } = readBody(type, Buffer.from(typeof b === 'string' ? new TextEncoder().encode(b) : await new Response(b).arrayBuffer()));
  return { ...body, files: [...files].map(([name, f]) => ({ name, type: f.type, base64: Buffer.from(f.body).toString('base64') })) } as Sent;
}
