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

/*
 * The front the person turned to, kept the same way (QA 12-15, #499): after a reload the front plays its story again and its
 * own end turned it to its back, minutes later, with no hand on it. A page kept on the front the person chose is told to stay.
 */
export const FRONT = 'tiffin.front';

/** What is kept once a page says its face: its id when the person's own turn brought its front; nothing once it is on its back. */
export function keptFront(kept: string | null, id: string, back: boolean, chose: boolean): string | null {
  return back ? (kept === id ? null : kept) : chose ? id : kept;
}

/** On its first word after it comes on stage, a page kept on its chosen front: told to stay ('stay'), or turned to it ('turn'). */
export function standFront(kept: string | null, id: string, back: boolean, first: boolean): 'stay' | 'turn' | null {
  return first && kept === id ? (back ? 'turn' : 'stay') : null;
}
