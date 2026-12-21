/** A starter with no picture yet shows its title's first letter on its colour (P1-18, audit 12-21: two plain black squares). DOM-free. */
export const initialOf = (title: string): string => (title.trim().match(/\p{L}|\p{N}/u)?.[0] ?? '·').toUpperCase();
