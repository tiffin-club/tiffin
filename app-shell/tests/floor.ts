/*
 * A page that passes the one gate (src/make/inspect.ts): its two faces, a link on the back, an arrival staggered and eased,
 * and its calm. Tests that need a page kept by a connected app or by Hermes, and care about something else, use this one.
 */
export const FLOOR_HEAD = '<style>@keyframes up{from{opacity:0;transform:translateY(8px)}}h1{animation:up .6s cubic-bezier(.22,1,.36,1) .06s both}h2{animation:up .6s cubic-bezier(.22,1,.36,1) .12s both}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>';
export const FLOOR_FACES = '<section class="face front"><h1>Front</h1><h2>Two</h2></section><section class="face back"><a href="https://example.com/source">Source</a></section>';
/** `body` goes after the faces, inside the page. */
export const floorPage = (body = '', head = ''): string => `<!doctype html><html><head><title>Page</title>${head}${FLOOR_HEAD}</head><body>${FLOOR_FACES}${body}</body></html>`;

/** What every connected app's upload states (owner 2026-12-24), for a test that is about something else. */
export const SAID = { model: 'claude-opus-5-6', thinking: 'high' } as const;
/** A tool call's arguments as an app sends them, stating SAID where the call is an upload that did not say. */
export function stated(name: unknown, args: unknown): unknown {
  const a = args as { then?: { tool?: unknown; arguments?: object } } | undefined;
  if (name === 'publish_page' || name === 'update_page') return { ...SAID, ...a };
  if (name === 'start_page_upload' && a?.then?.arguments) return { ...a, then: { ...a.then, arguments: { ...SAID, ...a.then.arguments } } };
  return args;
}
