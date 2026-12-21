import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script the plugin carries, with no types
import { aim, film } from '../../plugins/tiffin/skills/direct-3d/scripts/shots.js';
// @ts-expect-error the three.js pages are served, as it is served, with no types
import { PerspectiveCamera, Vector3 } from '../web/public/assets/three/0.170.0/three.module.min.js';

/*
 * direct-3d (2026-12-21): shots, lenses and cuts for a 3D page, after cpp-motion-guide's way of directing a film in code.
 * The film is a pure function of the second, so any second can be sought, held and looked at.
 */
const still = () => ({ from: [0, 1, 7], look: [0, 1, 0], mm: 35 });
const cut = film({ fps: 24, shots: [{ name: 'Wide', frames: 48, camera: still }, { name: 'Track', frames: 24, camera: still }] });

describe('the direct-3d skill\'s shots', () => {
  it('cuts on a whole frame, and says where in the shot a second falls', () => {
    expect(cut.dur).toBe(3);
    expect(cut.at(0)).toMatchObject({ index: 0, name: 'Wide', frame: 0, local: 0, u: 0 });
    expect(cut.at(47 / 24)).toMatchObject({ index: 0, local: 47, u: 1 });
    expect(cut.at(2)).toMatchObject({ index: 1, name: 'Track', frame: 48, local: 0, u: 0 });
    expect(cut.at(99)).toMatchObject({ index: 1, frame: 71, u: 1 });
  });
  it('is the same at the same second, whatever was asked before', () => {
    const first = cut.at(1.3); cut.at(2.9); cut.at(0);
    expect(cut.at(1.3)).toEqual(first);
  });
  it('names the seconds worth looking at: each shot\'s first, middle and last frame, so both sides of every cut', () => {
    const frames = cut.checks().map((t: number) => cut.at(t).frame);
    expect(frames).toEqual([0, 24, 47, 48, 60, 71]);
  });
  it('refuses a shot with no whole number of frames', () => {
    expect(() => film({ fps: 24, shots: [{ name: 'x', frames: 1.5, camera: still }] })).toThrow(/whole/);
    expect(() => film({ fps: 24, shots: [] })).toThrow(/shot/);
  });
});

describe('the direct-3d skill\'s lens', () => {
  const across = (c: { fov: number; aspect: number }, d: number) => 2 * d * Math.tan(c.fov * Math.PI / 360) * c.aspect;
  it('is a full-frame lens: 35 mm on a 16:9 screen sees 36 mm of gate across', () => {
    const c = new PerspectiveCamera(50, 16 / 9);
    aim(c, still());
    expect(across(c, 7)).toBeCloseTo(7 * 36 / 35, 5);
  });
  it('on an upright phone widens until what the shot must hold fits, and leaves a lens that already holds it', () => {
    const c = new PerspectiveCamera(50, 390 / 844);
    aim(c, still());
    expect(across(c, 7)).toBeLessThan(4);
    aim(c, { ...still(), fit: 5 });
    expect(across(c, 7)).toBeCloseTo(5, 5);
    aim(c, { ...still(), fit: 1 });
    expect(across(c, 7)).toBeGreaterThan(3);
  });
  it('looks where it is told, rolls, and lets a hand swing it round the same point at the same distance', () => {
    const c = new PerspectiveCamera(50, 1);
    aim(c, still(), [Math.PI / 2, 0]);
    expect(c.position.distanceTo(new Vector3(0, 1, 0))).toBeCloseTo(7, 5);
    expect(Math.abs(c.position.x)).toBeCloseTo(7, 5);
    expect(c.getWorldDirection(new Vector3()).dot(new Vector3(0, 1, 0).sub(c.position).normalize())).toBeCloseTo(1, 5);
    aim(c, { ...still(), roll: 0.2 });
    expect(new Vector3(1, 0, 0).applyQuaternion(c.quaternion).y).toBeCloseTo(Math.sin(0.2), 5);
  });
});

describe('the direct-3d skill\'s looks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'looks-'));
  const look = (number: number, style: string, tags: string[], signature: string) => writeFileSync(join(dir, `${number}.json`), JSON.stringify({ number, style, recipe: { family: 'F', light: 'Night', camera: 'Locked', tags, signature, form: 'f', surface: 's', optics: 'a second lens', timing: 't', check: 'c', bypass: 'Dry tarmac' } }));
  look(7, 'Wet streets', ['reflection', 'night'], 'Gold on black asphalt.');
  look(8, 'Felt theatre', ['wool'], 'A reflection crosses the felt.');
  look(9, 'Night fog', ['night'], 'A cone of light.');
  const run = (...a: string[]) => spawnSync(process.execPath, [fileURLToPath(new URL('../../plugins/tiffin/skills/direct-3d/scripts/looks.mjs', import.meta.url)), ...a], { encoding: 'utf8', env: { ...process.env, LOOKS_DIR: dir } });
  it('finds a look by its material and light, the nearest first', () => {
    expect(run('find', 'reflections on a wet street').stdout.trim().split('\n').map((l) => l.split(' ')[0])).toEqual(['#7', '#8']);
    expect(run('find', 'zzz').stdout).toMatch(/nothing like it/);
  });
  it('shows what makes one, and what is left without it', () => {
    expect(run('show', '7').stdout).toMatch(/Optics: a second lens[\s\S]*Without it: Dry tarmac/);
    expect(run('show', '99').status).toBe(1);
  });
});

describe('what an install carries', () => {
  it('fetches every file of every skill the plugin has', async () => {
    const { CLAUDE_FILES } = await import('../src/claude/files.js');
    const sh = readFileSync(new URL('../../plugins/claude/install.sh', import.meta.url), 'utf8');
    for (const f of Object.keys(CLAUDE_FILES).filter((n) => n.startsWith('tiffin/skills/'))) expect(sh, f).toContain(f);
  });
});
