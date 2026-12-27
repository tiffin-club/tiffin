export const TOL: { px: number; channel: number; mean: number; big: number; bigBy: number };
export function rgba(css: string): [number, number, number, number] | null;
export function sameColor(a: string, b: string): boolean;
export interface Part { x: number; y: number; w: number; h: number; family: string; size: string; weight: string; line: string; spacing: string; color: string; ground: string; radius: number }
export function judge(mock: Part | null, app: Part | null, only?: string[]): string[];
export function pixels(a: Uint8Array | Uint8ClampedArray, b: Uint8Array | Uint8ClampedArray): { mean: number; big: number } | null;
