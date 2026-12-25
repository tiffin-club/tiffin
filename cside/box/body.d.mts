import type { OwnFile } from './page.mjs';
export const RAW: string;
export const MAX_JSON: number;
export const MAX_RAW: number;
export const isRaw: (type: unknown) => boolean;
export const maxOf: (type: unknown) => number;
export const readBody: (type: unknown, buf: Buffer) => { body: { page?: string; loads?: unknown[]; ids?: unknown[] }; files: Map<string, OwnFile> };
