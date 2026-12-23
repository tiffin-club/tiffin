export function webSettled(o: { now: number; quietSince: number; sameSince: number; size: number; words: boolean }): boolean;
export function waitedOn(pending: readonly { url: string; t: number }[], now: number): string;
