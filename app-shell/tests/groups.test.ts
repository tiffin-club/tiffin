import { describe, expect, it } from 'vitest';
import { groupsIn, GROUPS_MAX, GROUP_NAME_MAX } from '../src/page/groups.js';
import { mineTiffins } from '../src/page/chapters.js';
import { floorPage } from './floor.js';
import { twinWorld } from './twin-world.js';

/*
 * Mine sorted by nobody's hand (owner 12-25): the person asks their agent to group what they have, and Mine opens on the
 * groups it made. The agent decides; tiffin keeps one group a tiffin, in the order sent.
 */
const world = async () => {
  const w = await twinWorld(), id: Record<string, string> = {};
  for (const s of ['Koi', 'Golf', 'Tides', 'Bread']) id[s] = (await w.page('staging', s, `${s} 1`)).tiffin;
  const groups = async () => Object.fromEntries((await mineTiffins(w.db, (w.raw.prepare('SELECT person_id FROM tracks WHERE id = ?').get(id.Koi!) as { person_id: string }).person_id, '')).map((c) => [c.subject, c.group ? `${c.group.at} ${c.group.name}` : null]));
  return { ...w, id, groups, put: (args: Record<string, unknown>) => w.tool('staging', 'group_tiffins', args) };
};

describe('group_tiffins', () => {
  it('stands each tiffin in the group the agent gave it, the groups in the order sent', async () => {
    const w = await world();
    const r = await w.put({ groups: [{ name: 'Nature', tiffins: [w.id.Tides, w.id.Koi] }, { name: 'Play', tiffins: [w.id.Golf] }] });
    expect(r.error).toBe(false);
    expect(r.text).toContain('Nature: 2\nPlay: 1');
    expect(r.text).toContain('1 in no group yet');
    expect(await w.groups()).toEqual({ Koi: '0 Nature', Tides: '0 Nature', Golf: '1 Play', Bread: null });
    expect((await w.tool('staging', 'my_tiffins', {})).text).toMatch(/Golf \(tr_\w+\): 1 page, in "Play"[\s\S]*|Bread \(tr_\w+\): 1 page, in no group/);
  });
  it('places a new one by its group alone, moves one that stood elsewhere, and a group left empty is gone', async () => {
    const w = await world();
    await w.put({ groups: [{ name: 'Nature', tiffins: [w.id.Tides, w.id.Koi] }, { name: 'Play', tiffins: [w.id.Golf] }] });
    await w.put({ groups: [{ name: 'nature', tiffins: [w.id.Golf, w.id.Bread] }] });
    expect(await w.groups()).toEqual({ Koi: '0 nature', Tides: '0 nature', Golf: '0 nature', Bread: '0 nature' });
  });
  it('starts over only when told to, and never on ids that are none of theirs', async () => {
    const w = await world();
    await w.put({ groups: [{ name: 'Nature', tiffins: [w.id.Tides] }] });
    const bad = await w.put({ groups: [{ name: 'X', tiffins: ['tr_nobody'] }], start_over: true });
    expect(bad.error).toBe(true);
    expect((await w.groups()).Tides).toBe('0 Nature');
    await w.put({ groups: [{ name: 'Food', tiffins: [w.id.Bread, 'tr_nobody'] }], start_over: true });
    expect(await w.groups()).toEqual({ Koi: null, Tides: null, Golf: null, Bread: '0 Food' });
  });
  it('is kept to the place it was made in: a tiffin of the other one is an id that never was', async () => {
    const w = await world();
    expect((await w.tool('hermes', 'group_tiffins', { groups: [{ name: 'X', tiffins: [w.id.Koi] }] })).error).toBe(true);
    expect((await w.groups()).Koi).toBeNull();
  });
  it('tells the agent that puts up a new tiffin in a grouped Mine that it stands in none', async () => {
    const w = await world(), up = (subject: string) => w.tool('staging', 'publish_page', { subject, title: subject, html: floorPage(`<p>${subject}</p>`) });
    expect((await up('Before')).text).not.toContain('Their Mine is grouped');
    await w.put({ groups: [{ name: 'Nature', tiffins: [w.id.Tides] }] });
    expect((await up('After')).text).toContain('Their Mine is grouped (Nature) and this tiffin is in no group');
  });
});

describe('the groups an agent sends', () => {
  it('are refused whole, in words it can act on', () => {
    const g = (name: string, ...tiffins: string[]) => ({ name, tiffins });
    expect(groupsIn([])).toMatch(/Give groups/);
    expect(groupsIn([g('', 'tr_a')])).toMatch(/needs a name/);
    expect(groupsIn([g('x'.repeat(GROUP_NAME_MAX + 1), 'tr_a')])).toMatch(/needs a name/);
    expect(groupsIn([g('A', 'tr_a'), g('a', 'tr_b')])).toMatch(/Two groups/);
    expect(groupsIn([g('A', 'tr_a'), g('B', 'tr_a')])).toMatch(/in both "A" and "B"/);
    expect(groupsIn(Array.from({ length: GROUPS_MAX + 1 }, (_, i) => g(`G${i}`, `tr_${i}`)))).toMatch(/At most/);
    expect(groupsIn([g('Films\n<b>', 'tr_a', 'tr_a')])).toEqual([{ name: expect.not.stringContaining('\n'), tiffins: ['tr_a'] }]);
  });
});
