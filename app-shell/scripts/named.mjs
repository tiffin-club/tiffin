// The commit a production release ships: named in full by whoever starts it, on main, and passed whole on staging.
//   COMMIT=<40 hex> node scripts/named.mjs      exits 1 with the reason, or prints the commit
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Why this commit cannot go to production, or null. `io.onMain(sha)`: is it in main's history; `io.runs(sha)`: this workflow's runs of it. */
export async function refused(commit, io) {
  if (!commit) return 'no commit was named: give the full number of the one to ship';
  if (!/^[0-9a-f]{40}$/.test(commit)) return `'${commit.slice(0, 60)}' is not a full commit number (40 letters and digits)`;
  if (!io.onMain(commit)) return `${commit} is not on main`;
  const runs = (await io.runs(commit)).filter((r) => r.head_sha === commit && r.head_branch === 'main' && r.display_title === 'Release staging');
  if (runs.some((r) => r.conclusion === 'success')) return null;
  return runs.length ? `${commit} did not pass on staging (${runs.map((r) => r.conclusion ?? r.status).join(', ')})` : `${commit} was never released to staging`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { COMMIT = '', GITHUB_REPOSITORY: repo, GITHUB_TOKEN: token, GITHUB_API_URL: api = 'https://api.github.com' } = process.env;
  const why = await refused(COMMIT, {
    onMain: (sha) => { try { execFileSync('git', ['merge-base', '--is-ancestor', sha, 'origin/main'], { stdio: 'ignore' }); return true; } catch { return false; } },
    runs: async (sha) => {
      const r = await fetch(`${api}/repos/${repo}/actions/workflows/release.yml/runs?head_sha=${sha}&per_page=50`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'tiffin-release' } });
      if (!r.ok) throw new Error(`GitHub answered ${r.status} for the runs of ${sha}`);
      return (await r.json()).workflow_runs;
    },
  }).catch((e) => String(e.message));
  if (why) { console.error(`::error::not promoted: ${why}`); process.exit(1); }
  console.log(COMMIT);
}
