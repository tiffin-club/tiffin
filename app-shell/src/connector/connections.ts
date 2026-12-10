import { chatgptView, useChatgpt, type PlanEnv } from '../model/chatgpt.js';
import { connected } from './oauth.js';
import { useWorkspace, workspaceView, type WorkspaceEnv } from './workspace.js';

/*
 * What a person has connected, in one list with a switch on each (owner 12-10, as Claude's connectors list): the AI apps
 * that make tiffins through tiffin's MCP address, the ChatGPT plan the agent can run on, and Google Workspace. Switching off keeps the
 * connection and stops its use: an app's calls are refused (oauth.ts bearer), the plan's turn goes back to the house key, Google's reads stop.
 * An id is "app:<name>" (an app that registered again is the same app, so one switch) or "plan"; a person only ever sees and changes their own.
 */
/** `fix`: one tap on the row's mark sets it right (connect it, or reconnect what Google ended or refused); it has no switch then. */
export interface Connection { id: string; name: string; on: boolean; fix?: 'connect' | 'reconnect' }
export type ConnectionsEnv = PlanEnv & WorkspaceEnv & { DB?: D1Database };

export async function listConnections(env: ConnectionsEnv, person: string): Promise<Connection[]> {
  const apps = (await connected(env.DB!, person)).map((a) => ({ id: 'app:' + a.name, name: a.name, on: a.on }));
  const plan = await chatgptView(env, person);
  const google = await workspaceView(env, person);
  return [...apps, ...(plan?.connected ? [{ id: 'plan', name: 'ChatGPT plan', on: plan.active === true }] : []), ...(google ? [{ id: 'google', name: 'Google', ...google }] : [])];
}

export async function setConnection(env: ConnectionsEnv, person: string, id: string, on: boolean): Promise<void> {
  if (id === 'plan') { await useChatgpt(env, person, on); return; }
  if (id === 'google') { await useWorkspace(env, person, on); return; }
  const name = /^app:(.{1,60})$/.exec(id)?.[1];
  if (!name) return;
  // Only the apps of that name this person connected; anything else is ignored.
  const mine = (await env.DB!.prepare('SELECT DISTINCT a.id AS id FROM app_tokens t JOIN apps a ON a.id = t.app_id WHERE t.person_id = ? AND a.name = ?').bind(person, name).all<{ id: string }>()).results;
  for (const { id: app } of mine) await env.DB!.prepare(on ? 'DELETE FROM app_paused WHERE person_id = ? AND app_id = ?' : 'INSERT OR IGNORE INTO app_paused (person_id, app_id) VALUES (?, ?)').bind(person, app).run();
}
