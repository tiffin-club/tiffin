/*
 * The face a page was turned to, kept for this tab across a reload (QA 12-13): by the page's id, in sessionStorage, as the
 * bridge's 'face' says it. One page at a time: the one the person last left on its back.
 */
export const BACK = 'tiffin.back';

/** What is kept once a page says its face: its id on its back; nothing once it is on its front again; another page's left alone. */
export function keptBack(kept: string | null, id: string, back: boolean): string | null {
  return back ? id : kept === id ? null : kept;
}

/** Whether a page that just said its face is turned to its back: on its first word after it comes on stage, on its front, kept on its back. */
export function turnBack(kept: string | null, id: string, back: boolean, first: boolean): boolean {
  return first && !back && kept === id;
}
