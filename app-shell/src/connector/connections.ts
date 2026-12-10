import { chatgptView, useChatgpt, type PlanEnv } from '../model/chatgpt.js';
import { useWorkspace, workspaceView, type WorkspaceEnv } from './workspace.js';

/*
 * What tiffin's agent reads or runs on for a person, one row each with a switch (owner 12-10, as Claude's connectors list): the ChatGPT plan it
 * can run on and Google Workspace. The AI apps that come to tiffin through its MCP address are the other direction and are not here (they have
 * the dial). Switching off keeps the connection and stops its use: the plan's turn goes back to the house key, Google's reads stop.
 * An id is "plan" or "google"; a person only ever sees and changes their own.
 */
/** `fix`: one tap on the row's mark sets it right (connect it, or reconnect what Google ended or refused); it has no switch then. */
export interface Connection { id: string; name: string; on: boolean; fix?: 'connect' | 'reconnect' }
export type ConnectionsEnv = PlanEnv & WorkspaceEnv & { DB?: D1Database };

export async function listConnections(env: ConnectionsEnv, person: string): Promise<Connection[]> {
  const plan = await chatgptView(env, person);
  const google = await workspaceView(env, person);
  return [...(plan?.connected ? [{ id: 'plan', name: 'ChatGPT plan', on: plan.active === true }] : []), ...(google ? [{ id: 'google', name: 'Google', ...google }] : [])];
}

export async function setConnection(env: ConnectionsEnv, person: string, id: string, on: boolean): Promise<void> {
  if (id === 'plan') { await useChatgpt(env, person, on); return; }
  if (id === 'google') { await useWorkspace(env, person, on); return; }
}
