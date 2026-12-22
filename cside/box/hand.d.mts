export type Path = [number, number][];
export function pathOf(p: unknown, screen: { width: number; height: number }): Path | null;
export function walk(path: Path, n?: number): Path;
export function touch(cdp: { send(method: string, params: object): Promise<unknown> }, path: Path, ms?: number): Promise<void>;
export const COMPARE: string;
