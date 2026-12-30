/*
 * The shape of an answer: a JSON-RPC result or error, a tool's text, and the small things every answer is made with.
 */
/** The largest picture of a page's version an answer carries: tiffin's own shots are far under it, a cover its maker gave may not be. */
export const PICTURE_MOST = 700_000;
/** A tiffin's upkeep contract, who kept it last, when tiffin keeps it next and the sources agreed (a page may link only those), in a line an agent can follow. */
export const at = (ms: number): string => new Date(ms).toISOString().slice(0, 16) + 'Z';
export type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: { name?: string; arguments?: Record<string, unknown>; protocolVersion?: string; uri?: string } };
export const ok = (id: Rpc['id'], result: unknown): unknown => ({ jsonrpc: '2.0', id, result });
export const err = (id: Rpc['id'], code: number, message: string): unknown => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
export const text = (t: string, isError = false): unknown => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });
/**
 * A table's entry for a name that came from outside (a call's tool name): its own entry only. A plain object also answers
 * to constructor, toString, __proto__ and the rest, and that inherited function was read as the entry (a 500, 12-24).
 */
export const own = <T>(table: Record<string, T>, name: string): T | undefined => (Object.hasOwn(table, name) ? table[name] : undefined);
