
/*
 * Google Workspace through its MCP servers, ported from Campsite (worker/workspaceMcp.ts). From February 1, 2027,
 * "External AI agents or similar access tools accessing Google Workspace data must use Google Workspace MCP servers or
 * the Google Workspace command-line interface" (developers.google.com/workspace/guides/quota-usage-tiers). tiffin
 * reads with the same per-person OAuth token it already holds; only the path changes. One endpoint per product, the
 * /mcp/v1self variant (for hosts without form elicitation: tiffin's reads run on its server, never in front of the
 * person).
 *
 * The wire is what Google's servers answer (asked 12-04, and guides/mcp-elicitation): stateless Streamable HTTP,
 * protocol 2026-07-28. One POST is one tool call. There is no session to open: the servers name themselves
 * "StatelessServer" and an initialize before each call was two round trips that bought nothing. A request names its
 * method and tool in headers (Mcp-Method, Mcp-Name) that must match the body, or it is refused as "Header mismatch";
 * the protocol version, the client and its capabilities travel in params._meta. A reply is JSON or an event stream.
 * Standard tier: 5,000 requests a day for each product, for the whole Cloud project.
 *
 * The tools and their fields are Google's (tools/list, 12-04): gmail search_threads {query, view, pageSize}, calendar
 * list_events {startTime, endTime, timeZone, orderBy, pageSize}. Drive is not here: its tool fields are unread (see workspace.ts).
 */
export interface McpEnv { GOOGLE_MCP_BASE?: string; RELEASE?: string }
export type McpProduct = 'gmail' | 'calendar';
const PROTOCOL = '2026-07-28';
const endpoint = (env: McpEnv, p: McpProduct): string => (env.GOOGLE_MCP_BASE ? `${env.GOOGLE_MCP_BASE}/${p}` : `https://${p}mcp.googleapis.com/mcp/v1self`);

/*
 * Why a call did not give its items, by who can do something about it:
 *   WORKSPACE_RECONNECT     Google no longer takes this token (401). The caller tries a fresh one before believing it.
 *   WORKSPACE_SCOPE         the person's grant lacks the scope this tool needs.
 *   WORKSPACE_MCP_REFUSED   Google refuses this app, not this person: the OAuth client is not marked "AI-powered
 *                           agent", or the MCP service is not enabled in the Cloud project (403, or 401 on a fresh token).
 *   WORKSPACE_MCP_APPROVAL  the call needs the person's approval in a form this server-side reader cannot show.
 *   WORKSPACE_MCP_BLOCKED   their organization's administrator blocks agents from this.
 *   WORKSPACE_MCP_BUSY      a quota or rate limit (429), after one more try.
 *   WORKSPACE_MCP_FAILED    the server failed or did not answer, after one more try.
 *   WORKSPACE_MCP_TOOL / _SHAPE   the tool answered with an error of its own, or not with what its schema promises.
 */
export class McpError extends Error {
  constructor(readonly status: number, readonly code: string, /** Google's own word for it, for the log: never shown to a person. */ readonly reason = '') { super(code); }
}

/** The JSON-RPC answer to `id` in a reply that is either JSON or an SSE stream of `data:` lines. */
export function answerIn(body: string, type: string, id: number): Record<string, unknown> | null {
  const parse = (s: string): Record<string, unknown> | null => { try { return JSON.parse(s) as Record<string, unknown>; } catch { return null; } };
  if (!/event-stream/.test(type)) { const j = parse(body); return j && (j.id === id || j.id === undefined) ? j : null; }
  for (const block of body.split(/\r?\n\r?\n/)) {
    const data = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
    const j = data ? parse(data) : null;
    if (j && j.id === id) return j;
  }
  return null;
}

interface ToolResult { structuredContent?: unknown; content?: { type?: string; text?: string }[]; isError?: boolean; resultType?: string; _meta?: Record<string, unknown> }
/** Google's reason for a refusal: the ErrorInfo it attaches when it does (result._meta["google.com/error"]), else its sentence. */
function reasonOf(r: ToolResult | undefined, error?: { message?: unknown }): string {
  const g = r?._meta?.['google.com/error'] as { status?: string; details?: { reason?: string }[] } | undefined;
  const text = (r?.content ?? []).find((c) => c.type === 'text')?.text ?? (typeof error?.message === 'string' ? error.message : '');
  return (g?.details?.find((d) => d.reason)?.reason ?? g?.status ?? text).replace(/\s+/g, ' ').slice(0, 160);
}

/** A tool's result: its structured content when the server gives it, else the JSON in its first text block. */
export function resultOf(result: unknown): Record<string, unknown> {
  const r = (result ?? {}) as ToolResult;
  if (r.resultType === 'input_required') throw new McpError(409, 'WORKSPACE_MCP_APPROVAL', 'input_required');
  if (r.isError) {
    const why = reasonOf(r);
    throw /AdminPolicyBlock|administrator has blocked/i.test(why) ? new McpError(403, 'WORKSPACE_MCP_BLOCKED', why) : new McpError(502, 'WORKSPACE_MCP_TOOL', why);
  }
  if (r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent as Record<string, unknown>;
  const text = (r.content ?? []).find((c) => c.type === 'text')?.text ?? '';
  // "An empty JSON object represents zero matching items, not an error" (search_threads): so does no text at all.
  if (!text.trim()) return {};
  try { return JSON.parse(text) as Record<string, unknown>; } catch { throw new McpError(502, 'WORKSPACE_MCP_SHAPE'); }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Seconds Google asks to wait (Retry-After), kept short: a read someone is waiting on never sleeps long. */
const pause = (r: Response | null, base: number): number => Math.min(2000, Math.max(base, (Number(r?.headers.get('retry-after')) || 0) * 1000));

/**
 * One tool call on one product's server with the person's access token: one request. A rate limit, a server failure or
 * no answer in time is tried once more; everything else is told apart above, so a refusal of the app is never read as
 * the person's token having gone bad.
 */
export async function callTool(env: McpEnv, token: string, product: McpProduct, tool: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = 1, backoff = 300;
  const body = JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: tool, arguments: args, _meta: {
    'io.modelcontextprotocol/protocolVersion': PROTOCOL,
    'io.modelcontextprotocol/clientInfo': { name: 'tiffin', version: env.RELEASE ?? 'dev' },
    // No elicitation: nobody is in front of this call to answer an approval form.
    'io.modelcontextprotocol/clientCapabilities': {},
  } } });
  const headers = {
    authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream',
    'mcp-protocol-version': PROTOCOL, 'mcp-method': 'tools/call', 'mcp-name': tool,
  };
  for (let attempt = 0; ; attempt++) {
    const last = attempt > 0;
    let r: Response;
    try { r = await fetch(endpoint(env, product), { method: 'POST', signal: AbortSignal.timeout(15_000), headers, body }); }
    catch { if (last) throw new McpError(502, 'WORKSPACE_MCP_FAILED', 'no answer'); await wait(backoff); continue; }
    if (r.status === 429 || r.status >= 500) {
      if (!last) { const ms = pause(r, backoff); await r.body?.cancel(); await wait(ms); continue; }
      await r.body?.cancel();
      throw new McpError(r.status === 429 ? 429 : 502, r.status === 429 ? 'WORKSPACE_MCP_BUSY' : 'WORKSPACE_MCP_FAILED', 'http ' + r.status);
    }
    // A refusal comes as an HTTP status with a JSON-RPC body that says why (an error, or a result marked isError).
    const j = answerIn(await r.text(), r.headers.get('content-type') ?? '', id);
    const error = j?.error as { code?: number; message?: string } | undefined;
    const why = reasonOf(j?.result as ToolResult | undefined, error);
    if (r.status === 401) throw new McpError(401, 'WORKSPACE_RECONNECT', why);
    if (r.status === 403) throw /insufficient.*scope|SCOPE_INSUFFICIENT/i.test(why) ? new McpError(403, 'WORKSPACE_SCOPE', why) : /AdminPolicyBlock|administrator has blocked/i.test(why) ? new McpError(403, 'WORKSPACE_MCP_BLOCKED', why) : new McpError(403, 'WORKSPACE_MCP_REFUSED', why);
    // -32021 MissingRequiredClientCapability: the call needs an approval form (elicitation) this reader does not show.
    if (error?.code === -32021) throw new McpError(409, 'WORKSPACE_MCP_APPROVAL', why);
    if (!r.ok || !j || error) throw new McpError(502, 'WORKSPACE_MCP_FAILED', why || 'http ' + r.status);
    return resultOf(j.result);
  }
}
