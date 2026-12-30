import type { Fetch } from '../store/read.js';
import type { McpEnv } from './mcp/env.js';
import type { Scope } from './oauth.js';

/*
 * Tools a place adds to the connector's own (mcp.ts): the journal's, a store's. The connector knows none of them by name; the
 * Worker's entry hands them in as `env.MORE`, and a place that hands in none neither lists them, asks for their scopes nor speaks of them.
 */
export interface MoreTools {
  /** Said once, as an app connects; '' for nothing. */ says: string;
  /** Its tools. `brief`: one line on when to call it, for find_capabilities kind tools (the tool is off tools/list). */
  tools: readonly { name: string; description?: string; brief?: string }[];
  /** The scopes each of its tools needs, any one of them. */ needs: Readonly<Record<string, Scope[]>>;
  /** The answer to one of its tools; null for a tool that is not its own. */ call(env: McpEnv, person: string, name: string, args: Record<string, unknown>, origin: string, get: Fetch): Promise<unknown | null>;
}

/** What a tool needs: the connector's own list first, then what was handed in. */
export const needOf = (env: { MORE?: readonly MoreTools[] }, own: Readonly<Record<string, Scope[]>>, tool: string): Scope[] | undefined =>
  [own, ...(env.MORE ?? []).map((x) => x.needs)].find((n) => Object.hasOwn(n, tool))?.[tool];
