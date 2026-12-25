import { execSync } from 'node:child_process';

/** Pages sent to the Lounge wait there for tiffin's own look (src/page/checks.ts), which nothing here can play: each is passed, as a look that ends well does. `persist`: where the test keeps its database. */
export const passes = (cwd, ids, persist) => execSync(`npx wrangler d1 execute DB --local ${persist ? `--persist-to ${persist} ` : ''}--command "${ids.map((id) => `UPDATE page_checks SET state = 'passed', lounge = 0 WHERE page_id = '${id}'; UPDATE pages SET lounge_at = COALESCE(lounge_at, ${Date.now()}) WHERE id = '${id}';`).join(' ')}"`, { cwd, stdio: 'ignore' });
