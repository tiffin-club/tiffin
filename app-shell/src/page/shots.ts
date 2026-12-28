import { COVER_NAME } from './covers.js';

/* The other pictures tiffin shoots of a page. Any place serves the ones that are there; only one with the experiments shoots them. */
/** The first screen as a dark phone shows it (dark.ts). */
export const DARK_NAME = 'tiffin-front-dark.jpg';
/** The moving cover (loop.ts). */
export const LOOP_FILE = '~loop.webp';
/** A picture tiffin shot of the page: never one of the maker's files. */
export const houseShot = (name: string): boolean => name === COVER_NAME || name === DARK_NAME || /^tiffin-slide-\d+\.jpg$/.test(name);
