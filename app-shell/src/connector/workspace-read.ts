import { mcpCall, workspaceToken, workspaceView, type McpProduct, type WorkspaceEnv } from './workspace.js';

/*
 * What the agent reads of a person's Google once they connected it (owner 12-10). Reads only, each one a call to Google's own
 * MCP server with that person's token; what comes back is other people's words, so it goes to the model only in the fenced
 * material, trimmed to a budget, with other people's addresses taken out (a guest is a count, a sender is a name).
 * The agent never calls anything: it may write one line (⌕ gmail: …), and this code decides whether to run it.
 */
export type Reach = readonly McpProduct[];

/** The products the agent may read for this person now: connected, working, switched on and granted. */
export async function reach(env: WorkspaceEnv, person: string): Promise<Reach> {
  const v = await workspaceView(env, person);
  if (!v || !v.on || v.fix) return [];
  const r = await env.DB!.prepare('SELECT scopes FROM google_grants WHERE person_id = ?').bind(person).first<{ scopes: string }>();
  return (JSON.parse(r?.scopes ?? '[]') as McpProduct[]).filter((p) => p === 'calendar' || p === 'gmail' || p === 'drive');
}

const clip = (s: unknown, n: number): string => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : []);
const stamp = (s: string): string => s.replace('T', ' ').slice(0, 16);

/** The next seven days of events, one to a line, or '' when there are none or Google does not answer. */
export async function calendarAhead(env: WorkspaceEnv, person: string, now = Date.now()): Promise<string> {
  const at = (ms: number): string => new Date(ms).toISOString().slice(0, 19);
  const { result } = await mcpCall(env, await workspaceToken(env, person), 'calendar', 'list_events', { startTime: at(now), endTime: at(now + 7 * 86_400_000), timeZone: 'UTC', orderBy: 'startTime', pageSize: 15 });
  type Ev = { id?: string; summary?: string; status?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string }; attendees?: unknown[] };
  return arr<Ev>(result?.events).filter((e) => e.id && e.status !== 'cancelled').slice(0, 15).map((e) => {
    const guests = e.attendees?.length ?? 0;
    return `${stamp(e.start?.dateTime ?? e.start?.date ?? '')}${e.end?.dateTime ? ' to ' + stamp(e.end.dateTime).slice(11) : ''} ${clip(e.summary, 120) || '(no title)'}${guests > 1 ? ` (${guests} guests)` : ''}`;
  }).join('\n');
}

/** Mail matching a search the agent wrote: the newest message of each thread (never the whole text), eight at most. */
export async function mailFound(env: WorkspaceEnv, person: string, query: string): Promise<string> {
  const { result } = await mcpCall(env, await workspaceToken(env, person), 'gmail', 'search_threads', { query, view: 'THREAD_VIEW_SUMMARY', pageSize: 8 });
  type Msg = { subject?: string; sender?: string; date?: string; snippet?: string; addressDisplayNames?: { displayName?: string; emailAddress?: string }[] };
  const lines = arr<{ messages?: Msg[] }>(result?.threads).map((t) => arr<Msg>(t.messages).at(-1)).filter((m): m is Msg => Boolean(m)).slice(0, 8).map((m) => {
    const sender = (m.sender ?? '').toLowerCase();
    // Another person's address is never shown: the name Google shows for it, or the domain.
    const who = clip(m.addressDisplayNames?.find((n) => n.displayName && n.emailAddress?.toLowerCase() === sender)?.displayName, 60) || sender.split('@')[1] || 'someone';
    return `${stamp(m.date ?? '')} ${who}: ${clip(m.subject, 160)} — ${clip(m.snippet, 240)}`;
  });
  return lines.length ? lines.join('\n') : 'nothing found';
}

/** Documents the person changed lately, one to a line (name, kind, when), never their content; '' when there are none. */
export async function driveRecent(env: WorkspaceEnv, person: string): Promise<string> {
  const { result } = await mcpCall(env, await workspaceToken(env, person), 'drive', 'list_recent_files', { orderBy: 'lastModifiedByMe', pageSize: 10, excludeContentSnippets: true });
  type File = { title?: string; mimeType?: string; modifiedTime?: string; trashed?: boolean };
  // A photo or a video is not what the person is working on: documents, sheets, slides and files are.
  return arr<File>(result?.files).filter((f) => f.title && !f.trashed && !/^(image|video|audio)\//.test(f.mimeType ?? '')).slice(0, 6)
    .map((f) => `${stamp(f.modifiedTime ?? '')} ${clip(f.title, 120)} (${(f.mimeType ?? '').split(/[./]/).pop() || 'file'})`).join('\n');
}
