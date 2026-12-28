/*
 * The app page is built from web/ (Vite) into dist/ and served as a static file. Its policy: only its own scripts,
 * styles and pictures; it frames the pages this origin plays, which are sandboxed with no origin of their own, and the
 * players of YouTube, Spotify, Apple Music and SoundCloud in its player curtain (web/src/Player.tsx). It speaks to one
 * host besides its own: ElevenLabs' realtime speech-to-text, with a single-use token (src/hear/hear.ts).
 * Inline styles stay allowed for the positions React sets on elements.
 */
/**
 * Scripts come from the app's own bundle (/assets/, built by Vite) and /look.js, never from anywhere else on its origin:
 * a page's uploaded scripts live on this origin too (/play/<id>/assets/), and must never run as the app (2026-12-19).
 * A twin's app may ask the other twin's API and nothing else of it (src/page/twin-cors.ts); production is given no sibling.
 */
export const shellCsp = (origin: string, siblings: readonly string[] = []): string => SHELL_CSP.replace("script-src 'self';", `script-src ${origin}/assets/ ${origin}/look.js;`)
  .replace("connect-src 'self'", ["connect-src 'self'", ...siblings.map((s) => s + '/api/')].join(' '));
export const SHELL_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-src 'self' https://www.youtube-nocookie.com https://open.spotify.com https://embed.music.apple.com https://w.soundcloud.com; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self' wss://api.elevenlabs.io; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
/** The app itself may hear the person, for talking to the agent, ask where they are, for the weather (src/weather/weather.ts), see a QR (web/src/Scan.tsx), and do each for a page the person said yes to (web/src/phone.ts); the pages it plays may do none of it themselves (a photo is taken by the system's own camera, through the file picker). */
export const SHELL_PERMISSIONS = 'camera=(self), microphone=(self), geolocation=(self), payment=()';
