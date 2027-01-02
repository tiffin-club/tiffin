/** The edge's cache as the Worker has it: a hit's headers may not be changed, its cache time is the domain's own (four hours), and a range is cut from what is whole. */
export function edgeCache(): { kept: Map<string, { r: Response; until: number }>; cache: Cache } {
  const kept = new Map<string, { r: Response; until: number }>(), at = (k: Request | string): string => (typeof k === 'string' ? k : k.url);
  const shut = (r: Response): Response => { r.headers.set = r.headers.delete = () => { throw new TypeError("Can't modify immutable headers."); }; return r; };
  return { kept, cache: {
    match: async (k: Request | string) => {
      const e = kept.get(at(k));
      if (!e || e.until <= Date.now()) return undefined;
      const r = e.r.clone(), all = new Uint8Array(await r.arrayBuffer()), h = new Headers(r.headers), m = typeof k === 'string' ? null : /^bytes=(\d+)-(\d*)$/.exec(k.headers.get('range') ?? '');
      h.set('cache-control', 'public, max-age=14400'); h.set('age', '9');
      if (!m) return shut(new Response(all, { headers: h }));
      const from = Number(m[1]), to = m[2] ? Number(m[2]) : all.length - 1;
      h.set('content-range', `bytes ${from}-${to}/${all.length}`);
      return shut(new Response(all.slice(from, to + 1), { status: 206, headers: h }));
    },
    put: async (k: Request | string, r: Response) => {
      if (r.status === 206) throw new TypeError('Cannot cache response to a range request (206 Partial Content).');
      const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '')?.[1] ?? 0), body = await r.arrayBuffer();
      kept.set(at(k), { r: new Response(body, { headers: r.headers }), until: Date.now() + age * 1000 });
    },
    delete: async (k: Request | string) => kept.delete(at(k)),
  } as unknown as Cache };
}
