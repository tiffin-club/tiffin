import { useEffect, useState } from 'react';
import { api, type Cover, type LineNode } from './api.js';
import { BENCH } from './bench.js';

/** What was asked for already, by the work and when it changed last. */
const lines = new Map<string, LineNode[]>();
/** The versions of a work of theirs, the newest first: asked for once it has lain there a moment. */
export function useVersions(c: Cover | undefined): LineNode[] | undefined {
  const id = c?.id ?? '', key = `${id}@${c?.latest}`, asks = Boolean(c?.own && !(c.count > 1 && !c.lined)), [, came] = useState(0);
  useEffect(() => {
    if (!asks || lines.has(key)) return;
    let is = true;
    const t = window.setTimeout(() => void api.line(id, null).then((l) => { if (!l) return; lines.set(key, l.nodes.filter((n) => n.page_id === id && n.version !== null).sort((a, b) => b.version! - a.version!)); if (is) came((n) => n + 1); }, () => undefined), BENCH.rest);
    return () => { is = false; clearTimeout(t); };
  }, [key, asks]);
  return asks ? lines.get(key) : undefined;
}
