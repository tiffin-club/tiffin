/** A starter with no picture yet shows its title's first letter on its colour (P1-18, audit 12-21: two plain black squares). DOM-free. */
export const initialOf = (title: string): string => (title.trim().match(/\p{L}|\p{N}/u)?.[0] ?? '·').toUpperCase();

/** A person with no picture stands as a circle in one of these, with a white letter: the same colour for the same name. */
export const TINTS = ['#5b5b62', '#8d5a3b', '#3d6a5a', '#3c5f86', '#6d4a78', '#7a4650', '#4d6b3c', '#3f5a66', '#86612c', '#54508a'] as const;
export const tintOf = (name: string): string => TINTS[[...name].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 0) % TINTS.length]!;
