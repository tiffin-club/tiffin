import type { Cover } from './api.js';

/* A work in Mine as a hand of cards: itself in front, its versions fanned behind it. */
/** How far each card behind is turned, by how many are in the hand. */
export const lean = (n: number): number => [0, 0, 9, 7, 5.6][n] ?? 4.6;
/** Cards in one hand: the work and the latest four behind it. */
const HAND = 5;
/** The pictures behind a work, the nearest first. Behind a picture, one that was kept with none is left out: it would be a blank card. */
export const behind = (c: Cover): { cover?: string; color: string }[] => (c.lined ? [...(c.pile?.of ?? []), ...(c.was ?? [])] : c.faces.filter((f) => f.id !== c.id)).filter((f) => f.cover || !c.cover).slice(0, HAND - 1);
