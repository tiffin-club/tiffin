/*
 * Light or dark (owner 12-09). It starts dark, whatever the phone says (owner 12-10); only a person's own choice, kept here, makes it light.
 * index.html sets the same attribute before the first paint (read through the same key).
 */
import { LOOK, lookOf, type Look } from './lookOf.js';

export type { Look };

export function currentLook(): Look { return lookOf(localStorage.getItem(LOOK)); }

/** Sets the attribute the colours key on, and the status bar's own colour. */
export function showLook(look: Look): void {
  document.documentElement.dataset.look = look;
  // The bar takes the ground's own colour, whichever look and tone it is (--deep).
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--deep').trim());
}

export function chooseLook(look: Look): void { localStorage.setItem(LOOK, look); showLook(look); }
