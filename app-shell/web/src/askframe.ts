/*
 * A page's frame in the stage (Pages.tsx), and the name its bridge gave itself as it loaded (src/play/bridge.client.js:
 * {tiffin:'bridge', nonce}). React 19 calls an inline ref callback with null and then the element again on every render,
 * because the callback is a new one each time; a ref that forgot the bridge's name whenever it saw the frame forgot it a
 * moment after the bridge gave it, and the person's taps were refused NO_GESTURE (12-28). The ref of a page is made once
 * for its id, and its name is forgotten only when its frame is gone or another one took its place.
 */
export function askFrames(
  frames: { current: Record<string, unknown> },
  names: { current: Map<string, string> },
  gone: (id: string) => void,
): (id: string) => (el: unknown) => void {
  const refs = new Map<string, (el: unknown) => void>();
  return (id) => {
    let ref = refs.get(id);
    if (!ref) {
      ref = (el) => {
        if (el) {
          // A frame made anew (a turn of the stage, a newer version of the page): its bridge says its name again.
          if (frames.current[id] !== el) names.current.delete(id);
          frames.current[id] = el;
        } else if (frames.current[id]) {
          delete frames.current[id]; names.current.delete(id);
          // A frame React let go is gone once the commit is done: one put back in its place (another key, the same page) stays.
          setTimeout(() => { if (!frames.current[id]) gone(id); }, 0);
        }
      };
      refs.set(id, ref);
    }
    return ref;
  };
}
