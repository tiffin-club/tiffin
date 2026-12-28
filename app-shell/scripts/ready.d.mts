export interface Binding { type: string; name: string; id?: string; bucket_name?: string; queue_name?: string }
export interface ReadyConfig {
  name?: string;
  d1_databases?: { binding: string; database_id?: string }[];
  r2_buckets?: { binding: string; bucket_name?: string }[];
  queues?: { producers?: { binding: string; queue: string }[] };
  services?: { binding: string; service: string }[];
}
export const SECRETS: string[];
export const TWINS: string[];
export const ADMIN: string;
export function missing(config: ReadyConfig, given: string[], io: { bindings(worker: string): Promise<Binding[] | null> }): Promise<string[]>;
