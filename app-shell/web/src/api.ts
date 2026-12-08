/** What the app asks the worker for. */
export interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number }

export async function feed(): Promise<PageInfo[]> {
  const r = await fetch('/api/feed', { credentials: 'same-origin' });
  if (!r.ok) throw new Error('feed ' + r.status);
  return ((await r.json()) as { pages: PageInfo[] }).pages;
}
