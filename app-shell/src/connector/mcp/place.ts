/*
 * Which tiffin this connector publishes to, and the name it goes by.
 */
/** Where this connector publishes (owner 12-21: three chats stopped, not knowing the connector named "tiffin" was staging). */
export const hostOf = (origin: string): string => { try { return new URL(origin).host; } catch { return 'tiffin'; } };
const twin = (origin: string): boolean => /^(?:staging|hermes)\./.test(hostOf(origin));
/** The name an app offers for the connector. Its words only: an app that takes the marks out of an address says it twice (Gemini, 12-25). */
export const titleOf = (origin: string): string => (twin(origin) ? `tiffin ${hostOf(origin).split('.')[0]}` : 'tiffin');
export const placeLine = (origin: string): string => twin(origin)
  ? `This connector publishes to ${hostOf(origin)}, tiffin's ${hostOf(origin).split('.')[0]} twin: a place to test, own pages and links, not the app. `
  : `This connector publishes to ${hostOf(origin)}. `;
