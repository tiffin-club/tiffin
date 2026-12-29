import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { transformSync } from 'esbuild';

/*
 * Who may import whom, read from the code as it runs: a type is gone by then, so only what one file needs of another to run counts.
 * The two counts below are what the code had when they were written. They may go down, and then they are written down here;
 * a change that would raise one moves what both files need into a file of its own.
 */
const ROOT = new URL('../', import.meta.url).pathname;
const SRC = join(ROOT, 'src/');
const WEB = join(ROOT, 'web/src/');
const LARGEST_CYCLE = 39;
const PAIRS = [
  'ask/asks <-> page/bundle', 'ask/asks <-> page/line', 'ask/notice <-> page/bundle',
  'connector/doctor <-> connector/oauth', 'connector/knock <-> connector/oauth', 'connector/mcp <-> connector/misses',
  'make/hygiene <-> make/private',
  'page/audit <-> page/bundle', 'page/bundle <-> page/checks', 'page/bundle <-> page/confirm', 'page/bundle <-> page/datasets',
  'page/bundle <-> page/line', 'page/bundle <-> page/pipe', 'page/bundle <-> page/remix', 'page/bundle <-> page/source',
  'page/bundle <-> page/trash', 'page/bundle <-> tongue/keep', 'page/covers <-> page/shots', 'page/line <-> page/remix',
];
/** What the screens share with the server: plain functions and tables that reach no binding. */
const SHARED = [
  'ask/proposed', 'connector/marks', 'page/kinds', 'page/repo', 'play/painter.gen',
  'sound/bridge', 'sound/catalog', 'sound/synth', 'tongue/key', 'tongue/which',
];

type Graph = Map<string, Set<string>>;

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !f.endsWith('.d.ts') ? [p] : [];
});

/** The files of this app that a file needs to run, without their endings. */
function needs(path: string): string[] {
  const { code } = transformSync(readFileSync(path, 'utf8'), { loader: path.endsWith('x') ? 'tsx' : 'ts', minifyWhitespace: true, legalComments: 'none' });
  return [...code.matchAll(/(?:from|import)\(?["'](\.[^"']+)["']/g)].map((m) => resolve(dirname(path), m[1]!).replace(/\.(?:js|tsx?)$/, ''));
}

/** The server's files, each with the server's files it needs. */
function graphOf(dir: string): Graph {
  const all = files(dir);
  const name = (p: string): string => p.slice(dir.length).replace(/\.tsx?$/, '');
  const known = new Set(all.map(name));
  return new Map(all.map((p) => [name(p), new Set(needs(p).map(name).filter((n) => known.has(n) && n !== name(p)))]));
}

/** Every group of files that need one another, the largest first (Tarjan). */
function cycles(graph: Graph): string[][] {
  const order = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [], out: string[][] = [];
  const visit = (n: string): void => {
    order.set(n, order.size); low.set(n, order.get(n)!); stack.push(n);
    for (const m of graph.get(n) ?? []) {
      if (!order.has(m)) { visit(m); low.set(n, Math.min(low.get(n)!, low.get(m)!)); }
      else if (stack.includes(m)) low.set(n, Math.min(low.get(n)!, order.get(m)!));
    }
    if (low.get(n) === order.get(n)) out.push(stack.splice(stack.indexOf(n)).sort());
  };
  for (const n of graph.keys()) if (!order.has(n)) visit(n);
  return out.filter((c) => c.length > 1).sort((a, b) => b.length - a.length);
}

const pairs = (graph: Graph): string[] => [...graph].flatMap(([a, to]) => [...to].filter((b) => a < b && graph.get(b)?.has(a)).map((b) => `${a} <-> ${b}`)).sort();

const server = graphOf(SRC);

describe('the server\'s files do not grow into one', () => {
  it('no more files need one another than did', () => {
    const [largest = []] = cycles(server);
    expect(largest.length, `these files need one another:\n${largest.join('\n')}\n`).toBeLessThanOrEqual(LARGEST_CYCLE);
  });
  it('no two more files need each other', () => {
    expect(pairs(server).filter((p) => !PAIRS.includes(p))).toEqual([]);
  });
  it('a pair that came apart is taken off the list', () => {
    const now = pairs(server);
    expect(PAIRS.filter((p) => !now.includes(p))).toEqual([]);
  });
  it('what makes a page reaches what keeps one at a single place', () => {
    expect([...server].filter(([n, to]) => n.startsWith('make/') && to.has('page/bundle')).map(([n]) => n)).toEqual(['make/maker']);
  });
});

describe('the screens and the server share little, and by name', () => {
  it('the screens run only the shared files of the server', () => {
    const reached = new Set(files(WEB).flatMap(needs).filter((p) => p.startsWith(SRC)).map((p) => p.slice(SRC.length)));
    expect([...reached].filter((n) => !SHARED.includes(n))).toEqual([]);
  });
});

describe('the reading itself', () => {
  it('finds the files that need one another, whichever way round they are met', () => {
    const graph: Graph = new Map(Object.entries({ a: ['b'], b: ['c'], c: ['a'], d: ['a', 'e'], e: ['d'], f: ['a'] }).map(([n, to]) => [n, new Set(to)]));
    expect(cycles(graph)).toEqual([['a', 'b', 'c'], ['d', 'e']]);
    expect(pairs(graph)).toEqual(['d <-> e']);
  });
  it('reads every file of the server', () => {
    expect(server.size).toBeGreaterThan(250);
    expect(server.get('make/maker')).toContain('page/bundle');
  });
});
