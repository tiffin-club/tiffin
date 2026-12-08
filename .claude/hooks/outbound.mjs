#!/usr/bin/env node
/**
 * Tiffin outbound guard — secrets only.
 * Unlike Campsite's internal-mark gate, early Tiffin development stays open:
 * WebSearch / MCP / Bash are not blocked for "internal" product text.
 * Key-shaped secrets still deny.
 */
import { readFileSync, statSync } from 'node:fs';
import { secretIn } from './internal.mjs';

const say = (permissionDecision, permissionDecisionReason) => {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision,
        permissionDecisionReason,
      },
    }),
  );
  process.exit(0);
};

try {
  const call = JSON.parse(readFileSync(0, 'utf8'));
  const tool = String(call.tool_name ?? '');
  // Only inspect outward-ish tools + bash that might echo secrets
  const watch =
    tool === 'WebSearch' ||
    tool === 'WebFetch' ||
    tool.startsWith('mcp__') ||
    tool === 'Bash';
  if (!watch) process.exit(0);

  const texts = [];
  const walk = (v, where) => {
    if (typeof v === 'string') {
      texts.push([where, v]);
      if (/^\/[^\n]{1,400}$/.test(v)) {
        try {
          if (statSync(v).isFile() && statSync(v).size <= 2_000_000) {
            texts.push([`file ${v}`, readFileSync(v, 'utf8')]);
          }
        } catch {
          /* ignore */
        }
      }
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) walk(x, where ? `${where}.${k}` : k);
    }
  };
  walk(call.tool_input ?? {}, '');

  const secrets = texts.flatMap(([where, t]) =>
    secretIn(t).map((name) => `${name} (in ${where})`),
  );
  if (secrets.length) {
    say(
      'deny',
      `Refused: ${tool} would send what looks like a secret: ${[...new Set(secrets)].slice(0, 4).join('; ')}. Do not repeat the value; revoke if needed.`,
    );
  }
  process.exit(0);
} catch (error) {
  // Fail open for Tiffin early-dev (unlike Campsite ask-on-error) — only log to stderr
  console.error('[tiffin outbound]', error instanceof Error ? error.message : error);
  process.exit(0);
}
