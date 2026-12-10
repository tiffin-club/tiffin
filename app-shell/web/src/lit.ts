/*
 * When the umbrella is lit (owner 12-10: "it lit, I want to tap it, and it should go to the chat and tell me what this is").
 * Only when something waits for the person there, and a tap opens the talk on that thing: a signed-out visitor's first
 * words, the curator's question (the talk at rest turns to it), or what the person's Hermes wrote while it was closed
 * (already in the talk as its turn).
 */
export function lit(w: { signedIn: boolean; opened: boolean; asking: boolean; unread: boolean }): boolean {
  return w.unread || w.asking || (!w.signedIn && !w.opened);
}
