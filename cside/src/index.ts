import { Container, getContainer } from '@cloudflare/containers';
import { Guard, POOL, poolOf, verdict } from './pool.js';

/*
 * C-Side, the browser tiffin brought from Campsite ("C-Side라는 브라우저가 있고 그것을 쓴다. 렌더링 쓰지 않는다";
 * Campsite next/worker/csideObject.ts and next/services/cside @ 0cf5056). Cloudflare Containers, standard-1, at most
 * three (src/pool.ts): the app names a box by its make, and the name lands on one of the three, so every page one make
 * reads goes to the same box. A box is killed 20 s after its last load, and at once when a load fails or hangs with
 * nothing else on it (issue #546). It is reached only through the app's service binding: no route, no workers.dev address.
 *
 * It reads what a site shows once drawn, for making (acquisition). Keeping never browses (app-shell/src/track/sources.ts).
 * No secrets and no bindings go into the box: it runs tiffin's own page code on public pages, and nothing it answers is
 * taken as an instruction.
 */
export class CSide extends Container {
  override defaultPort = 8080;
  override sleepAfter = '20s';
  override enableInternet = true;
  override envVars = {};

  /** A cold start can take longer than the library's 8 s wait (Campsite 12-04: 4 of 15 checks failed while several boxes started). */
  override async fetch(request: Request): Promise<Response> {
    try {
      return await this.guard.run(async () => {
        await this.startAndWaitForPorts(this.defaultPort, { instanceGetTimeoutMS: 30_000, portReadyTimeoutMS: 30_000, abort: request.signal });
        return super.fetch(request);
      }, request.signal);
    } catch (e) { return Response.json({ error: e instanceof Error ? e.message.slice(0, 200) : 'C-Side box failed' }, { status: 502 }); }
    finally { await this.ctx.storage.put('activeAt', Date.now()); }
  }

  /** When the box started, so the watchdog knows its age. */
  override async onStart(): Promise<void> { await this.ctx.storage.put({ startedAt: Date.now(), activeAt: Date.now() }); }

  /** The watchdog's look (scheduled, below): a box too old or idle is killed, whether or not the library's alarm still runs. */
  async reap(): Promise<string> {
    const running = this.ctx.container?.running ?? false;
    const v = verdict(Date.now(), { running, startedAt: await this.ctx.storage.get<number>('startedAt'), activeAt: await this.ctx.storage.get<number>('activeAt'), busy: this.guard.busy });
    if (v !== 'keep') await this.destroy().catch(() => undefined);
    return v;
  }

  /** A box that failed or hung is killed, SIGKILL, so it cannot keep the object's alarm going (the library's own stop only asks). */
  private readonly guard = new Guard(() => this.destroy());

  /** Idle for sleepAfter: killed, not asked to stop, for the same reason. */
  override async onActivityExpired(): Promise<void> { await this.destroy().catch(() => undefined); }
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
    return getContainer(env.CSIDE, poolOf(name)).fetch(new Request('http://cside' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: request.body }));
  },
  /** The watchdog (wrangler.toml crons): every box of the pool is looked at, and one too old or idle is killed. */
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    for (let i = 0; i < POOL; i++) {
      const box = `cside-${i}`, v = await getContainer(env.CSIDE, box).reap().catch((e: unknown) => `failed: ${e instanceof Error ? e.message.slice(0, 120) : 'unknown'}`);
      if (v !== 'keep') console.log(JSON.stringify({ level: 'warn', event: 'cside.reaped', box, verdict: v }));
    }
  },
};
