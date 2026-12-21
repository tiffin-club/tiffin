import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rolesOf, isAdmin } from '../src/admin/settings.js';
import { audit } from '../src/admin/audit.js';

// Security review 12-21, A3: operator roles apart, and an audit log nobody can rewrite.
const read = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const prod = { APP_ORIGIN: 'https://app.tiffin.club' };
const twin = { APP_ORIGIN: 'https://staging.tiffin.club' };

describe('operator roles', () => {
  it('gives ADMIN_EMAILS every role, ADMIN_ROLES the named ones, and nobody else any', () => {
    const env = { ...prod, ADMIN_EMAILS: 'own@x.test', ADMIN_ROLES: 'mod@x.test:moderator, help@x.test:support, bad@x.test:root' };
    expect(rolesOf(env, 'Own@x.test')).toEqual(['owner_ops', 'moderator', 'support']);
    expect(rolesOf(env, 'mod@x.test')).toEqual(['moderator']);
    expect(rolesOf(env, 'help@x.test')).toEqual(['support']);
    expect(rolesOf(env, 'bad@x.test')).toEqual([]);
    expect(rolesOf(env, 'who@x.test')).toEqual([]);
    expect(isAdmin(env, 'help@x.test')).toBe(true);
    expect(isAdmin(env, '')).toBe(false);
  });
  it('keeps a twin open to its test people, so staging is not blocked', () => {
    expect(rolesOf(twin, 'a@staging.tiffin.club')).toEqual(['owner_ops', 'moderator', 'support']);
    expect(rolesOf(prod, 'a@staging.tiffin.club')).toEqual([]);
  });
  it('lets knobs and starters only to owner_ops, review only to a moderator, and support read only', () => {
    const r = read('src/admin/routes.ts');
    expect(r).toMatch(/b\?\.act === 'decide' \|\| b\?\.act === 'appeal' \|\| b\?\.act === 'upload' \? 'moderator' : 'owner_ops'/);
    expect(r).toMatch(/if \(!roles\.includes\(need\)\) return json\(\{ error: 'ROLE', need \}, 403\)/);
    expect(r.indexOf("if (!roles.includes(need))")).toBeLessThan(r.indexOf('await decide('));
  });
});

describe('audit log', () => {
  it('writes each act with who, role, what, before and after', async () => {
    const binds: unknown[][] = [];
    const db = { prepare: (sql: string) => ({ bind: (...a: unknown[]) => { binds.push([sql, ...a]); return { run: async () => ({}) }; } }) } as unknown as D1Database;
    await audit(db, { actor: 'own@x.test', role: 'owner_ops', action: 'admin.knob', target: 'model_top', before: 'a', after: 'b', place: 'hermes' }, 5);
    expect(binds[0]?.[0]).toMatch(/^INSERT INTO audit_log/);
    expect(binds[0]?.slice(1)).toEqual([5, 'own@x.test', 'owner_ops', 'admin.knob', 'model_top', '"a"', '"b"', 'hermes']);
  });
  it('is audited on every admin act, a refresh used twice, and an account deleted', () => {
    expect(read('src/admin/routes.ts').match(/await audit\(/g)?.length).toBe(2);
    expect(read('src/connector/oauth.ts')).toMatch(/action: 'oauth\.refresh_reuse'/);
    expect(read('src/account/profile.ts')).toMatch(/action: 'account\.deleted'/);
  });
  it('is never changed or deleted by any code', () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
    const src = new URL('../src', import.meta.url).pathname;
    for (const f of walk(src).filter((x) => x.endsWith('.ts'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/(DELETE FROM|UPDATE|DROP TABLE)\s+audit_log/i);
  });
});
