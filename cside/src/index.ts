import { Container, getContainer } from '@cloudflare/containers';

/*
 * C-Side, the browser tiffin brought from Campsite (owner 12-09: "C-Side라는 브라우저가 있고 그것을 쓴다. 렌더링 쓰지 않는다";
 * Campsite next/worker/csideObject.ts and next/services/cside @ 0cf5056). One Cloudflare Container, standard-1, per make:
 * the app names the box by its make, so every page one make reads goes to the same box, and the box sleeps 45 s after
 * its last load. It is reached only through the app's service binding: no route, no workers.dev address.
 *
 * It reads what a site shows once drawn, for making (acquisition). Keeping never browses (app-shell/src/track/sources.ts).
 * No secrets and no bindings go into the box: it runs tiffin's own page code on public pages, and nothing it answers is
 * taken as an instruction.
 */
export class CSide extends Container {
  override defaultPort = 8080;
  override sleepAfter = '45s';
  override enableInternet = true;
  override envVars = {};

  /** A cold start can take longer than the library's 8 s wait (Campsite 12-04: 4 of 15 checks failed while several boxes started). */
  override async fetch(request: Request): Promise<Response> {
    await this.startAndWaitForPorts(this.defaultPort, { instanceGetTimeoutMS: 30_000, portReadyTimeoutMS: 30_000, abort: request.signal });
    return super.fetch(request);
  }
}

interface Env { CSIDE: DurableObjectNamespace<CSide> }

const BOX = /^[\w-]{1,80}$/;

export default {
  /** POST /load or /captions, as services/cside/server.mjs takes them, to the box the x-box header names. */
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (request.method !== 'POST' || (path !== '/load' && path !== '/captions')) return Response.json({ error: 'POST /load or /captions' }, { status: 404 });
    const name = request.headers.get('x-box') ?? '';
    if (!BOX.test(name)) return Response.json({ error: 'x-box names the box' }, { status: 400 });
    return getContainer(env.CSIDE, name).fetch(new Request('http://cside' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: request.body }));
  },
};
