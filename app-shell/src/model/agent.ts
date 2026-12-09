import type { Rail } from './ask.js';
import { agentBase, agentModels, agentRail } from './rails/agent.js';
import { open, seal, vaultOn, type Sealed, type VaultEnv } from './vault.js';

/*
 * The person's own agent as a connection (owner 12-09: connected straight from where ChatGPT is): its address and key,
 * checked against the agent before anything is kept, the key sealed for this person alone. It goes before the plan and
 * tiffin's key (src/model/ask.ts).
 */
export interface AgentEnv extends VaultEnv { DB?: D1Database }
interface Row { person_id: string; base: string; key_enc: string; model: string; use: number; connected_at: number }

/** What the app sees: where it is and whether it runs. No key, ever. */
export interface AgentView { connected: boolean; host?: string; model?: string; active?: boolean }

const KEY = 'agent:key';
export const agentOn = (env: AgentEnv): boolean => Boolean(env.DB && vaultOn(env));
const read = (env: AgentEnv, person: string): Promise<Row | null> => env.DB!.prepare('SELECT * FROM agents WHERE person_id = ?').bind(person).first<Row>();

export async function agentView(env: AgentEnv, person: string): Promise<AgentView | null> {
  if (!agentOn(env)) return null;
  const r = await read(env, person);
  return r ? { connected: true, host: new URL(r.base).host, model: r.model, active: r.use === 1 } : { connected: false };
}

/** Keeps the agent at `url` when it answers there with `key`; otherwise keeps nothing and says why. */
export async function connectAgent(env: AgentEnv, person: string, url: string, key: string): Promise<'OK' | 'AGENT_ADDRESS' | 'AGENT_UNREACHABLE'> {
  const base = agentBase(url);
  if (!base || !key || key.length > 512) return 'AGENT_ADDRESS';
  const models = await agentModels(base, key);
  if (!models?.length) return 'AGENT_UNREACHABLE';
  const sealed = JSON.stringify(await seal(env, person, KEY, key));
  await env.DB!.prepare('INSERT INTO agents (person_id, base, key_enc, model, use, connected_at) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT(person_id) DO UPDATE SET base = excluded.base, key_enc = excluded.key_enc, model = excluded.model, use = 1, connected_at = excluded.connected_at')
    .bind(person, base, sealed, models[0]!, Date.now()).run();
  return 'OK';
}

export const useAgent = (env: AgentEnv, person: string, use: boolean): Promise<unknown> => env.DB!.prepare('UPDATE agents SET use = ? WHERE person_id = ?').bind(use ? 1 : 0, person).run();
export const forgetAgent = (env: AgentEnv, person: string): Promise<unknown> => env.DB!.prepare('DELETE FROM agents WHERE person_id = ?').bind(person).run();

/** The person's agent as a rail, when it is connected, on, and its key still opens. */
export async function agentRailOf(env: AgentEnv, person: string): Promise<Rail | undefined> {
  if (!agentOn(env)) return undefined;
  const r = await read(env, person);
  if (!r || r.use !== 1) return undefined;
  const key = await open(env, person, KEY, JSON.parse(r.key_enc) as Sealed);
  return key ? agentRail({ base: r.base, key, model: r.model }) : undefined;
}
