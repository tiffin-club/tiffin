export const FIND_JS: string;
export const SCROLL_JS: string;
export interface Found { src: string; alt: string; w: number; h: number; best?: string[]; bw?: number }
export interface Held { type: string; bytes: Uint8Array }
export interface Picked { src: string; alt: string; w: number; h: number; type: string; b64: string }
export function pickPictures(found: Found[], have: (url: string) => Held | undefined | null, get: (url: string) => Promise<Held | null | undefined>, o?: { max?: number; maxBytes?: number; minBytes?: number; minW?: number; minH?: number; kind?: 'logo' | 'portrait'; about?: string }): Promise<Picked[]>;
export function sizeOf(bytes: Uint8Array): { type: string; w: number; h: number } | null;
