import { Container, getContainer } from '@cloudflare/containers';
import { DurableObject } from 'cloudflare:workers';
import { dayOf, give, Guard, idles, POOL, ranToday, type Slots, take, verdict } from './pool.js';

/*
 * C-Side, the browser tiffin brought from Campsite ("C-Side라는 브라우저가 있고 그것을 쓴다. 렌더링 쓰지 않는다";
 * Campsite next/worker/csideObject.ts and next/services/cside @ 0cf5056). Cloudflare Containers, at most
 * POOL of them (src/pool.ts): each load goes to a free one, and to the box its name just used while that is warm. A box is
 * killed 10 s after its last load, and at once when a load fails or hangs with nothing else on it. It is reached only through the app's service binding: no route, no workers.dev address.
 *
 * It reads what a site shows once drawn, for making (acquisition). Keeping never browses (app-shell/src/track/sources.ts).
 * No secrets and no bindings go into the box: it runs tiffin's own page code on public pages, and nothing it answers is
 * taken as an instruction.
 */
export class CSide extends Container<Env> {
  override defaultPort = 8080;
  /**
   * Loads that come back to back (a look and its smoke, the covers' loop, a make's second batch of pictures, an agent's
   * next look a few seconds on) find the box warm; a make's next look, after the model rewrites its page, starts it anew.
   */
  override sleepAfter = '10s';
  override enableInternet = true;
  override envVars = {};

  /** A cold start can take longer than the library's 8 s wait (Campsite 12-04: 4 of 15 checks failed while several boxes started). */
  override async fetch(request: Request): Promise<Response> {
    const t0 = Date.now(), box = request.headers.get('x-slot') ?? '', id = request.headers.get('x-load') ?? '';
    let ok = false;
    try {
      const r = await this.guard.run(async () => {
        await this.startAndWaitForPorts(this.defaultPort, { instanceGetTimeoutMS: 30_000, portReadyTimeoutMS: 30_000, abort: request.signal });
        return super.fetch(request);
      }, request.signal);
      ok = true;
      return r;
    } catch (e) { return Response.json({ error: e instanceof Error ? e.message.slice(0, 200) : 'C-Side box failed' }, { status: 502 }); }
    finally {
      const now = Date.now(), day = 'worked:' + dayOf(now);
      await this.ctx.storage.put({ activeAt: now, [day]: ((await this.ctx.storage.get<number>(day)) ?? 0) + Math.ceil((now - t0) / 1000) });
      // A load the app gave up still runs in the box: its place lapses by itself, and the next load goes to another box.
      if (!request.signal.aborted) await pool(this.env).give(box, id, ok).catch(() => undefined);
    }
  }

  /** When the box started, so the seconds it runs are counted from there (a box runs from its start). */
  override async onStart(): Promise<void> { await this.ctx.storage.put({ startedAt: Date.now(), activeAt: Date.now() }); }

  /** The run that ended is added to today's seconds; a run over midnight counts from midnight. */
  override async onStop(): Promise<void> {
    const now = Date.now(), day = 'ran:' + dayOf(now);
    const startedAt = await this.ctx.storage.get<number>('startedAt');
    await this.ctx.storage.put(day, ranToday(now, (await this.ctx.storage.get<number>(day)) ?? 0, startedAt));
    await this.ctx.storage.delete('startedAt');
  }

  private async ranToday(): Promise<number> {
    const now = Date.now();
    return ranToday(now, (await this.ctx.storage.get<number>('ran:' + dayOf(now))) ?? 0, this.ctx.container?.running ? await this.ctx.storage.get<number>('startedAt') : undefined);
  }

  /** The seconds this box ran today, and the seconds of its loads. */
  async today(): Promise<{ ran: number; worked: number }> {
    return { ran: await this.ranToday(), worked: (await this.ctx.storage.get<number>('worked:' + dayOf(Date.now()))) ?? 0 };
  }

  /** The watchdog's look (scheduled, below): a box too old or idle is killed, whether or not the library's alarm still runs. */
  async reap(): Promise<string> {
    const running = this.ctx.container?.running ?? false;
    const v = verdict(Date.now(), { running, startedAt: await this.ctx.storage.get<number>('startedAt'), activeAt: await this.ctx.storage.get<number>('activeAt'), busy: this.guard.busy });
    if (v !== 'keep') { await this.destroy().catch(() => undefined); await this.onStop(); }
    else if (!running && (await this.ctx.storage.get<number>('startedAt')) !== undefined) await this.onStop();
    return v;
  }

  /** A box that failed or hung is killed, SIGKILL, so it cannot keep the object's alarm going (the library's own stop only asks). */
  private readonly guard = new Guard(() => this.destroy());

  /**
   * Idle for sleepAfter: killed, not asked to stop, for the same reason. Not while one of its requests is still under way:
   * the library counts a request only once the box answers, so a cold start longer than sleepAfter would be killed
   * while the request waits on it. The library looks again after another sleepAfter; a hung one is the Guard's.
   */
  override async onActivityExpired(): Promise<void> {
    if (this.guard.busy > 0) return;
    await this.destroy().catch(() => undefined);
  }
}

/** Which box is free (src/pool.ts take, give). One object for the pool, so two loads at once never take the same free box; kept in storage, since it sleeps while loads run. */
export class Pool extends DurableObject<Env> {
  private async slots(): Promise<Slots> { return (await this.ctx.storage.get<Slots>('slots')) ?? {}; }
  async take(name: string, id: string): Promise<string> {
    const r = take(await this.slots(), name, id, Date.now());
    await this.ctx.storage.put('slots', r.slots);
    if (r.shared) console.log(JSON.stringify({ level: 'warn', event: 'cside.shared', box: r.box, loads: Object.values(r.slots).reduce((n, s) => n + s.loads.length, 0) }));
    return r.box;
  }
  async give(box: string, id: string, stands: boolean): Promise<void> { await this.ctx.storage.put('slots', give(await this.slots(), box, id, stands, Date.now())); }
}

interface Env { CSIDE: DurableObjectNamespace<CSide>; POOL: DurableObjectNamespace<Pool> }
const pool = (env: Env): DurableObjectStub<Pool> => env.POOL.get(env.POOL.idFromName('pool'));

const BOX = /^[\w-]{1,80}$/;

export default {
  /** POST /load or /captions, as services/cside/server.mjs takes them, to the box the x-box header names. */
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (request.method !== 'POST' || (path !== '/load' && path !== '/captions')) return Response.json({ error: 'POST /load or /captions' }, { status: 404 });
    const name = request.headers.get('x-box') ?? '';
    if (!BOX.test(name)) return Response.json({ error: 'x-box names the box' }, { status: 400 });
    const id = crypto.randomUUID(), box = await pool(env).take(name, id);
    return getContainer(env.CSIDE, box).fetch(new Request('http://cside' + path, { method: 'POST', headers: { 'content-type': request.headers.get('content-type') ?? 'application/json', 'x-slot': box, 'x-load': id }, body: request.body }));
  },
  /** The watchdog (wrangler.toml crons): every box of the pool is looked at, one too old or idle is killed, and one that runs without work is said. */
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    await Promise.all(Array.from({ length: POOL }, async (_, i) => {
      const box = `cside-${i}`, at = getContainer(env.CSIDE, box);
      const v = await at.reap().catch((e: unknown) => `failed: ${e instanceof Error ? e.message.slice(0, 120) : 'unknown'}`);
      if (v !== 'keep') console.log(JSON.stringify({ level: 'warn', event: 'cside.reaped', box, verdict: v }));
      const t = await at.today().catch(() => null);
      if (t && idles(t.ran, t.worked)) console.error(JSON.stringify({ level: 'error', event: 'cside.idles', box, ...t }));
    }));
  },
};
