/** What a window offers for sharing: the share sheet where it has one, the clipboard where it may. */
export interface Sharer { share?: (data: { title: string; url: string }) => Promise<void>; clipboard?: { writeText: (text: string) => Promise<void> } }

/**
 * Shares a page's link: the share sheet first; a closed sheet is the person's own answer and is silent, while a refused or
 * missing one falls to the clipboard. 'failed' is for when nothing could be done, and is said.
 */
export async function shareLink(nav: Sharer, link: { title: string; url: string }): Promise<'shared' | 'cancelled' | 'copied' | 'failed'> {
  if (nav.share) {
    try { await nav.share(link); return 'shared'; }
    catch (e) { if ((e as { name?: string } | null)?.name === 'AbortError') return 'cancelled'; }
  }
  try { await nav.clipboard!.writeText(link.url); return 'copied'; } catch { return 'failed'; }
}
