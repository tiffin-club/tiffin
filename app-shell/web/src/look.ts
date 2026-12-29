/*
 * Light or dark. It starts dark, whatever the phone says; only a person's own choice, kept here, makes it light or the phone's.
 * index.html sets the same attribute before the first paint (read through the same key).
 */
import { LOOK, choiceOf, lookOf, type Choice, type Look } from './lookOf.js';

export type { Choice, Look };

const device = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-color-scheme: light)');
device?.addEventListener?.('change', () => { if (currentChoice() === 'system') showLook(currentLook()); });
export const currentChoice = (): Choice => choiceOf(localStorage.getItem(LOOK));

export function currentLook(): Look { return lookOf(localStorage.getItem(LOOK), device?.matches ? 'light' : 'dark'); }

/** Sets the attribute the colours key on, and the status bar's own colour. */
export function showLook(look: Look): void {
  document.documentElement.dataset.look = look;
  // The bar takes the ground's own colour, whichever look and tone it is (--deep).
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--deep').trim());
}

export function chooseLook(choice: Choice): void { localStorage.setItem(LOOK, choice); showLook(currentLook()); }
