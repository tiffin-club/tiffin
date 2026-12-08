/*
 * The app page is built from web/ (Vite) into dist/ and served as a static file. Its policy: only its own scripts,
 * styles and pictures; it frames only the pages this origin plays, which are sandboxed with no origin of their own.
 * Inline styles stay allowed for the positions React sets on elements.
 */
export const SHELL_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-src 'self'; img-src 'self' data: https://lh3.googleusercontent.com; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
