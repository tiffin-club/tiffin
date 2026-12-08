/** What the app asks the worker for. */
export interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number }

export async function feed(): Promise<PageInfo[]> {
  const r = await fetch('/api/feed', { credentials: 'same-origin' });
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

export const api = {
  me: async (): Promise<Me> => (await fetch('/api/me', { credentials: 'same-origin' })).json() as Promise<Me>,
  testIn: () => post<{ ok: boolean }>('/auth/test'),
  age: (born: { year: number; month?: number; day?: number }) => post<{ ok: boolean }>('/api/age', born),
  join: (personal: boolean) => post<{ ok?: boolean; error?: string }>('/api/join', { personal }),
  about: (topics: string[]) => post<{ ok: boolean; topics: string[] }>('/api/about', { topics }),
  out: () => post<{ ok: boolean }>('/auth/logout'),
};
