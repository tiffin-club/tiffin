# MCP eval

The same agent tasks, run against tiffin's connector on a twin, so its quality is measured commit by commit. No model runs and nothing is spent: each step is the call a careful uploading agent makes (`scenarios.mjs`), judged by what the connector answered.

| Scenario | What it holds |
|---|---|
| `upload-clean` | a page that plays on every screen goes up; the answer has its link (also in `structuredContent`) and `devices` |
| `resend-same` | the same upload sent again makes no second page |
| `upload-screens` | a page that spills off a tablet and keeps to a phone column on the web is kept, and `devices` names both |
| `fix-from-advice` | the page fixed as the advice said, sent with `update_page`: the tablet and web advice goes away |
| `preview` | `preview_page` shows frames before anything is published, with `devices` |
| `update-keeps-link` | a change keeps the page's link |
| `large-bundle` | a built app of several files, 3 MB, goes up as one zip through `start_page_upload` and its `put_url` |
| `refuse-reach` | a page that reaches a server is refused, and the answer names what it reached |
| `refuse-throws` | a page that throws at its first line is refused, with where |
| `refuse-nothing` | a call with no page is told plainly what to send |

## Run

```bash
# a new test person on staging (the twin's TEST_KEY)
TIFFIN_TEST_KEY=... node tools/mcp-eval/run.mjs --base https://staging.tiffin.club --out result.json
# or as the person a connector token stands for
TIFFIN_MCP_TOKEN=... node tools/mcp-eval/run.mjs --base https://staging.tiffin.club
```

`--only id,id` runs some, `--record <file>` appends one line per run (the history), `--keep` leaves the pages it made (otherwise they go to the Trash). Exit 0 all passed, 1 one failed, 2 could not connect.

CI: `.github/workflows/mcp-eval.yml` runs it after each staging release and daily, when the repository secret `TIFFIN_TEST_KEY` is set, and keeps each run's result as the `mcp-eval` artifact. `app-shell/tests/mcp-eval.test.ts` runs the same scenarios against the connector's own code on every PR.

Compare runs with `--record`: one JSON line per run, its release, and each scenario's pass, time and metrics.
