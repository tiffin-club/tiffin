export const CANARY: number;
export const ROUNDS: number;
export const TRIES: number;
export const WAIT_MS: number;
export const PATHS: string[];
export interface Answer { status: number; json: { release?: string } | null }
export interface Io {
  wrangler(args: string[]): string;
  upload(args: string[]): string | null;
  get(url: string, headers: Record<string, string>): Promise<Answer>;
  look?(host: string, version: string | null, share: number): { ok: boolean; why?: string };
  sleep(ms: number): Promise<void>;
  log(line: string): void;
  summary(line: string): void;
}
export interface Options { env: string; worker: string; host: string; sha: string; drill?: boolean; look?: boolean; steps?: number[]; timing?: { rounds?: number; tries?: number; wait?: number } }
export function liveVersion(status: unknown): string | null;
export function uploadedVersion(ndjson: string): string | null;
export function probe(io: Io, host: string, sha: string, headers?: Record<string, string>, o?: { rounds?: number; tries?: number; wait?: number }): Promise<{ ok: boolean; why?: string }>;
export function release(o: Options, io: Io): Promise<{ outcome: 'released' | 'rolled-back' | 'drilled'; old: string | null; fresh?: string; why?: string }>;
