/** What the app asks the worker for. */
export interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number }

export async function feed(tab: 'lounge' | 'mine' = 'lounge'): Promise<PageInfo[]> {
  const r = await fetch('/api/feed?tab=' + tab, { credentials: 'same-origin' });
  if (!r.ok) throw new Error('feed ' + r.status);
  return ((await r.json()) as { pages: PageInfo[] }).pages;
}

export interface Me {
  person: { name: string; email: string; picture: string; topics: string[] } | null;
  joining: { name: string; email: string } | null;
  age: 'ok' | 'no' | null;
  google: boolean;
  test: boolean;
}

const post = async <T>(path: string, body: unknown = {}): Promise<T> => {
  const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify(body) });
  if (!r.ok && r.status !== 409) throw new Error(path + ' ' + r.status);
  return (await r.json()) as T;
};

export interface PlanView { connected: boolean; email?: string; status?: 'ok' | 'reconnect'; active?: boolean }
export interface Rail { chatgpt: PlanView | null; house: boolean }
/** One line of the talk; `att` counts what the person attached to it. */
export interface Said { who: 'me' | 'agent'; text: string; att?: number; /** Tapped from an offer, not typed. */ tap?: boolean }
/** A photo or document ready to go: its bytes in base64, and an address of its own for the thumbnail. */
export interface Attachment { name: string; type: string; data: string; url: string }
export type Talked = { text: string; rail: 'plan' | 'house'; offers?: string[]; unsure?: string; store?: { url: string; name: string }; /** A page the talk named, and the tiffin it goes in: it is made next. */ make?: { brief: string; into?: string }; error?: undefined } | { error: string; text?: undefined; offers?: undefined; unsure?: undefined; store?: undefined; make?: undefined };
/** What the making does, as it does it. */
export type MakingStep = { step: 'tiffin'; name: string; fresh: boolean } | { step: 'search'; query: string } | { step: 'read'; title: string; url: string } | { step: 'write'; chars: number } | { step: 'check' };
/** A page made from the talk, the tiffin it went in and its link; or why not. */
export type MadePage = { page: { id: string; title: string; color: string }; tiffin: { id: string; name: string; fresh: boolean }; link: string; error?: undefined } | { error: string; page?: undefined };

/** A product that could lead the tiffin: its first photo is what the person picks by. */
export interface Lead { name: string; image: string }
export type Made = { tiffin: { id: string; name: string }; leads: Lead[]; yours: boolean; error?: undefined } | { error: string; tiffin?: undefined };
export type Published = { tiffin: { id: string; name: string }; pages: number; error?: undefined } | { error: string; tiffin?: undefined };

export const api = {
  /** Makes the page a brief names into a tiffin; `step` hears each step as it happens, the outcome comes last. */
  page: async (brief: string, into: string | undefined, said: Said[], step: (s: MakingStep) => void): Promise<MadePage> => {
    const r = await fetch('/api/page', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson', 'x-tiffin': '1' }, body: JSON.stringify({ brief, into, said }) }).catch(() => null);
    if (!r) return { error: 'OFFLINE' };
    if (!r.body || !/ndjson/.test(r.headers.get('content-type') ?? '')) return (await r.json().catch(() => ({ error: 'PAGE_FAILED' }))) as MadePage;
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '', out: MadePage = { error: 'PAGE_FAILED' };
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true }));
      const lines = (rest + (value ?? '')).split('\n');
      rest = done ? '' : lines.pop()!;
      for (const l of lines.filter(Boolean)) {
        const e = JSON.parse(l) as MakingStep | { step: 'beat' } | MadePage;
        if ('step' in e) { if (e.step !== 'beat') step(e); } else out = e;
      }
      if (done) return out;
    }
  },
  /** Makes a store's tiffin; `seen` hears each product's photo as the store is read. */
  make: async (url: string, seen: (image: string) => void = () => {}): Promise<Made> => {
    const r = await fetch('/api/make', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson', 'x-tiffin': '1' }, body: JSON.stringify({ url }) }).catch(() => null);
    if (!r) return { error: 'OFFLINE' };
    if (!r.body || !/ndjson/.test(r.headers.get('content-type') ?? '')) return (await r.json().catch(() => ({ error: 'STORE_UNREACHABLE' }))) as Made;
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '', out: Made = { error: 'STORE_UNREACHABLE' };
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true }));
      const lines = (rest + (value ?? '')).split('\n');
      rest = done ? '' : lines.pop()!;
      for (const l of lines.filter(Boolean)) {
        const e = JSON.parse(l) as { item?: { image: string } } & Made;
        if (e.item) seen(e.item.image);
        else if (e.tiffin || e.error) out = e;
      }
      if (done) return out;
    }
  },
  /** Publishes a made tiffin: the product that leads, and how many product pages; each one published is counted. */
  publish: (id: string, lead: string, pages: number) => post<Published>('/api/publish', { id, lead, pages }).catch((): Published => ({ error: 'NOT_PUBLISHED' })),
  me: async (): Promise<Me> => (await fetch('/api/me', { credentials: 'same-origin' })).json() as Promise<Me>,
  testIn: () => post<{ ok: boolean }>('/auth/test'),
  age: (born: { year: number; month?: number; day?: number }) => post<{ ok: boolean }>('/api/age', born),
  join: (personal: boolean) => post<{ ok?: boolean; error?: string; then?: string }>('/api/join', { personal }),
  about: (topics: string[]) => post<{ ok: boolean; topics: string[] }>('/api/about', { topics }),
  out: () => post<{ ok: boolean }>('/auth/logout'),
  rail: async (): Promise<Rail | null> => { const r = await fetch('/api/rail', { credentials: 'same-origin' }); return r.ok ? r.json() as Promise<Rail> : null; },
  plan: (b: { use?: boolean; off?: boolean }) => post<{ chatgpt: PlanView | null }>('/api/plan', b),
  talk: async (said: Said[], files: Attachment[] = []): Promise<Talked> => {
    const body = JSON.stringify({ said, ...(files.length ? { files: files.map(({ name, type, data }) => ({ name, type, data })) } : {}) });
    const r = await fetch('/api/talk', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body }).catch(() => null);
    if (!r) return { error: 'OFFLINE' };
    return (await r.json().catch(() => ({ error: 'MODEL_FAILED' }))) as Talked;
  },
};
