import { LATEST } from '../model/family.js';
import { isTwin, TEST_DOMAIN, type GateEnv } from '../gate.js';

/*
 * The knobs the owner turns without a deploy (#567, Admin Panel v1). Each knob is an env name the code already reads, so
 * a row in `settings` is laid over the Worker's env at the start of a request, a run or a tick (`tuned`), and every
 * place that reads the env reads the knob. A knob with no row keeps the value in code or wrangler.toml. Values are held
 * to their bounds here; nothing else is written. Deterministic state, so code (CLAUDE.md "Where the model goes").
 */
export type Knob = { key: string; env: string; group: 'model' | 'motion' | 'limits'; label: string } & (
  | { kind: 'choice'; choices: readonly string[]; dflt: string }
  | { kind: 'int'; min: number; max: number; dflt: number; twin?: true });

const MODELS = [LATEST.opus, LATEST.sonnet, LATEST.haiku] as const;
export const KNOBS: readonly Knob[] = [
  { key: 'model_top', env: 'HOUSE_MODEL_TOP', group: 'model', label: 'House model · making a page', kind: 'choice', choices: MODELS, dflt: LATEST.opus },
  { key: 'model_write', env: 'HOUSE_MODEL_WRITE', group: 'model', label: 'House model · writing', kind: 'choice', choices: MODELS, dflt: LATEST.sonnet },
  { key: 'model_data', env: 'HOUSE_MODEL_DATA', group: 'model', label: 'House model · quick answers', kind: 'choice', choices: MODELS, dflt: LATEST.haiku },
  { key: 'sight', env: 'HOUSE_SIGHT', group: 'model', label: 'The builder sees its own page before it is kept', kind: 'choice', choices: ['off', 'on'], dflt: 'off' },
  { key: 'turn_default', env: 'HOUSE_TURN', group: 'motion', label: 'Page turn for someone who never chose one', kind: 'choice', choices: ['push', 'paper', 'cube', 'fade'], dflt: 'push' },
  { key: 'makes_per_day', env: 'MAKES_PER_DAY', group: 'limits', label: 'Makes a person a day', kind: 'int', min: 1, max: 1000, dflt: 12, twin: true },
  { key: 'pages_per_day', env: 'PAGES_PER_DAY', group: 'limits', label: 'Pages a person a day', kind: 'int', min: 1, max: 1000, dflt: 40, twin: true },
  { key: 'uploads_per_day', env: 'UPLOADS_PER_DAY', group: 'limits', label: 'Own uploads a person a day', kind: 'int', min: 1, max: 1000, dflt: 20, twin: true },
  { key: 'tts_micros_per_char', env: 'TTS_MICROS_PER_CHAR', group: 'limits', label: 'Journal voice · micro dollars a character', kind: 'int', min: 1, max: 10_000, dflt: 11 },
  { key: 'tts_month_micros', env: 'TTS_MONTH_MICROS', group: 'limits', label: 'Journal voice · micro dollars a person a month', kind: 'int', min: 0, max: 1_000_000_000, dflt: 5_000_000 },
  { key: 'squirrel_items_max', env: 'SQUIRREL_ITEMS_MAX', group: 'limits', label: 'Journal · items in one issue', kind: 'int', min: 1, max: 60, dflt: 24 },
  { key: 'cside_day_seconds', env: 'CSIDE_DAY_SECONDS', group: 'limits', label: 'C-Side box seconds a day, the house', kind: 'int', min: 60, max: 86_400, dflt: 0 },
];

/** A value as the knob keeps it, or null where it is not one the knob takes. */
export function valueOf(k: Knob, v: unknown): string | null {
  if (k.kind === 'choice') return typeof v === 'string' && k.choices.includes(v) ? v : null;
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= k.min && n <= k.max ? String(n) : null;
}

export interface SettingsEnv extends GateEnv { DB?: D1Database; ADMIN_EMAILS?: string; /** 'address:role, …' (A3), a Worker secret set by hand. */ ADMIN_ROLES?: string; PLACE?: string }
/** What an operator may do (security review 12-21, A3): owner_ops turns knobs and starters, moderator works reports and appeals, support reads. */
export const ROLES = ['owner_ops', 'moderator', 'support'] as const;
export type Role = (typeof ROLES)[number];
/** Hermes and staging share one D1 (A3): each keeps its own knobs, hermes' under its name, so neither overwrites the other. */
export const knobKey = (env: { PLACE?: string }, key: string): string => (env.PLACE === 'hermes' ? 'hermes:' + key : key);
type Row = { key: string; value: string; set_by: string; set_at: number };

/** The rows, read at most every 10 s in one Worker; `forget` after a write so this Worker sees it at once. */
let cache: { at: number; rows: Row[] } | null = null;
export const forget = (): void => { cache = null; };
export async function rowsOf(db: D1Database, now = Date.now()): Promise<Row[]> {
  if (cache && now - cache.at < 10_000) return cache.rows;
  const rows = (await db.prepare('SELECT key, value, set_by, set_at FROM settings').all<Row>().catch(() => ({ results: [] as Row[] }))).results;
  cache = { at: now, rows };
  return rows;
}

/** The env with each set knob laid over it, as every request, run and tick sees it. */
export async function tuned<E extends SettingsEnv>(env: E): Promise<E> {
  if (!env.DB) return env;
  const rows = await rowsOf(env.DB);
  if (!rows.length) return env;
  const over: Record<string, string> = {};
  for (const k of KNOBS) { const r = rows.find((x) => x.key === knobKey(env, k.key)); const v = r && valueOf(k, r.value); if (v) over[k.env] = v; }
  return { ...env, ...over };
}

/**
 * What a person may do on /admin (A3): ADMIN_EMAILS, as before, every role; ADMIN_ROLES names a role an address has
 * ('address:role', comma-separated; both set on the Worker by hand and never in git, as HOUSE_UNLIMITED is); on a twin a
 * test person every role (the test sign-in already needs the twin's key), so a session can check the panel on staging.
 * Nobody else: none, and the panel answers 404 to them, as if it were not there.
 */
export function rolesOf(env: SettingsEnv, email: string | null | undefined): Role[] {
  const e = (email ?? '').trim().toLowerCase();
  if (!e) return [];
  if ((env.ADMIN_EMAILS ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).includes(e)) return [...ROLES];
  const named = (env.ADMIN_ROLES ?? '').split(',').map((x) => x.trim().toLowerCase()).map((x) => [x.slice(0, x.lastIndexOf(':')), x.slice(x.lastIndexOf(':') + 1)] as const)
    .filter(([who, role]) => who === e && (ROLES as readonly string[]).includes(role)).map(([, role]) => role as Role);
  if (named.length) return [...new Set(named)];
  return isTwin(env) && e.endsWith('@' + TEST_DOMAIN) ? [...ROLES] : [];
}
export const isAdmin = (env: SettingsEnv, email: string | null | undefined): boolean => rolesOf(env, email).length > 0;

/** Each knob as the panel shows it: its value now, where it comes from, and who set it. */
export async function knobsOf(env: SettingsEnv & Record<string, unknown>): Promise<unknown[]> {
  const rows = env.DB ? await rowsOf(env.DB) : [];
  return KNOBS.map((k) => {
    const r = rows.find((x) => x.key === knobKey(env, k.key)), set = r ? valueOf(k, r.value) : null;
    const fromEnv = typeof env[k.env] === 'string' ? valueOf(k, env[k.env]) : null;
    const value = set ?? fromEnv ?? String(k.dflt);
    return { ...k, dflt: String(k.dflt), value, from: set !== null ? 'panel' : fromEnv !== null ? 'deploy' : 'code', ...(r ? { setBy: r.set_by, setAt: r.set_at } : {}), ...(k.kind === 'int' && k.twin && !isTwin(env) ? { applies: false } : {}) };
  });
}

/** Sets a knob, or takes it back to its deploy or code value (`null`). */
export async function setKnob(db: D1Database, key: unknown, value: unknown, by: string, now = Date.now(), place = ''): Promise<{ ok: true; before: string | null; after: string | null } | { error: string }> {
  const k = KNOBS.find((x) => x.key === key);
  if (!k) return { error: 'NO_KNOB' };
  const at = knobKey({ PLACE: place }, k.key);
  const before = (await db.prepare('SELECT value FROM settings WHERE key = ?').bind(at).first<{ value: string }>())?.value ?? null;
  if (value === null) await db.prepare('DELETE FROM settings WHERE key = ?').bind(at).run();
  else {
    const v = valueOf(k, value);
    if (v === null) return { error: 'BAD_VALUE' };
    await db.prepare('INSERT INTO settings (key, value, set_by, set_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, set_by = excluded.set_by, set_at = excluded.set_at').bind(at, v, by, now).run();
  }
  forget();
  const after = value === null ? null : valueOf(k, value);
  console.log(JSON.stringify({ level: 'info', event: 'admin.set', key: k.key, value: after, by }));
  return { ok: true, before, after };
}
