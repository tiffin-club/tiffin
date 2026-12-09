/*
 * Light or dark (owner 12-09). The phone's own setting is where it starts; a person's choice, kept here, wins over it.
 * index.html sets the same attribute before the first paint (read through the same key).
 */
export type Look = 'light' | 'dark';
export const LOOK = 'tiffin.look';

/** The choice kept, or the phone's own setting. */
export function lookOf(kept: string | null, systemLight: boolean): Look {
  return kept === 'light' || kept === 'dark' ? kept : systemLight ? 'light' : 'dark';
}

const systemLight = (): boolean => matchMedia('(prefers-color-scheme: light)').matches;

export function currentLook(): Look { return lookOf(localStorage.getItem(LOOK), systemLight()); }

/** Sets the attribute the colours key on, and the status bar's own colour. */
export function showLook(look: Look): void {
  document.documentElement.dataset.look = look;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', look === 'light' ? '#f2f2f7' : '#0f0f10');
}

export function chooseLook(look: Look): void { localStorage.setItem(LOOK, look); showLook(look); }

/** Until a choice is made, the phone changing its setting changes this too. */
export function followSystem(): void {
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (!localStorage.getItem(LOOK)) showLook(currentLook()); });
}
