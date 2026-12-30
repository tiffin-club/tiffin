import type { Browser } from 'playwright-core';
import type { OwnFile } from './page.mjs';
export const MAX_LOADS: number;
/** Files by path: a Map as the box reads them from a request, or anything that finds one by its path. */
export interface Files { get(name: string): OwnFile | undefined }
export function load(sent: { body: unknown; files: Files }, getBrowser: () => Promise<Browser>): Promise<{ outs: Record<string, unknown>[]; launchMs: number; ms: number }>;
