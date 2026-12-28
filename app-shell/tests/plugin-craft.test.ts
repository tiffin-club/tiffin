import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLUGIN_TREE } from '../src/claude/files.js';
import { RECIPES, craftFor } from '../src/connector/craft.js';

const NAMES = ['tiffin-craft-catalog', 'tiffin-sound-gemjam', 'tiffin-vfx-motion', 'tiffin-design-refs'];
const craft = (n: string) => readFileSync(new URL(`../craft/${n}`, import.meta.url), 'utf8');

describe('the craft skills, as a person installs them', () => {
  for (const plugin of ['tiffin', 'tiffin-hermes']) {
    const at = `plugins/${plugin}/skills/`, skill = (n: string) => PLUGIN_TREE[`${at}${n}/SKILL.md`]!;
    it(`${plugin}: each opens with its folder's name and what it is for, as every agent that reads skills asks`, () => {
      for (const n of NAMES) {
        const [, head] = /^---\n([\s\S]*?)\n---\n/.exec(skill(n))!;
        expect(head!.split('\n').map((l) => l.split(':')[0])).toEqual(['name', 'description']);
        expect(head).toContain(`name: ${n}\n`);
        expect(head!.split('description: ')[1]!.length).toBeLessThan(1024);
        expect(head!.split('description: ')[1]).not.toContain(': '); // a plain YAML line
      }
    });
    it(`${plugin}: carries the list and the notices from the one place they are kept, and every link in a skill is a file beside it`, () => {
      for (const f of ['catalog.json', 'NOTICE.md']) expect(PLUGIN_TREE[`${at}tiffin-craft-catalog/references/${f}`]).toBe(craft(f));
      for (const n of NAMES) for (const [, to] of skill(n).matchAll(/\]\(([^)]+)\)/g)) expect(PLUGIN_TREE, `${n} ${to}`).toHaveProperty([posix.join(`${at}${n}`, to!)]);
    });
  }
  it('names recipes the server knows, and between them every one that is code', () => {
    const ids = RECIPES.map((r) => r.id), tables = NAMES.map((n) => PLUGIN_TREE[`plugins/tiffin/skills/${n}/SKILL.md`]!);
    const named = tables.flatMap((t) => [...t.matchAll(/^\| [^|]+ \| `([a-z-]+)` \|$/gm)].map((m) => m[1]!));
    for (const id of named) expect(ids).toContain(id);
    for (const r of RECIPES) if (r.code.length) expect(named).toContain(r.id);
  });
  it('gives filters in words the server takes as filters', () => {
    const text = PLUGIN_TREE['plugins/tiffin/skills/tiffin-craft-catalog/SKILL.md']!, [, said] = /in the same words: (.+)\.$/m.exec(text)!;
    for (const [, words] of said!.matchAll(/`([^`]+)`/g)) expect(craftFor(words!), words).toHaveProperty('asked');
  });
});
