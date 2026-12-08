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
export interface Said { who: 'me' | 'agent'; text: string; att?: number }
/** A photo or document ready to go: its bytes in base64, and an address of its own for the thumbnail. */
export interface Attachment { name: string; type: string; data: string; url: string }
export type Talked = { text: string; rail: 'plan' | 'house'; error?: undefined } | { error: string; text?: undefined };

export type Made = { tiffin: { id: string; name: string; pages: number }; error?: undefined } | { error: string; tiffin?: undefined };

export const api = {
  make: async (url: string): Promise<Made> => {
    const r = await fetch('/api/make', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ url }) }).catch(() => null);
    if (!r) return { error: 'OFFLINE' };
    return (await r.json().catch(() => ({ error: 'STORE_UNREACHABLE' }))) as Made;
  },
  me: async (): Promise<Me> => (await fetch('/api/me', { credentials: 'same-origin' })).json() as Promise<Me>,
  testIn: () => post<{ ok: boolean }>('/auth/test'),
  age: (born: { year: number; month?: number; day?: number }) => post<{ ok: boolean }>('/api/age', born),
  join: (personal: boolean) => post<{ ok?: boolean; error?: string }>('/api/join', { personal }),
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
