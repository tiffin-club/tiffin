# Building tiffin

Start with [`CONTEXT.md`](CONTEXT.md): it defines every word tiffin uses.

| | |
|---|---|
| `app-shell/` | The app: the Lounge, Mine, the player, and the MCP connector that agents use |
| `cside/` | The browser that plays a page to check it |
| `bell/` | How a waiting agent hears that its person has spoken |
| `tv/` | The app on a TV |
| `plugins/` | Plugins that bring tiffin to an agent |
| `holding/` | The home page, privacy policy and terms |
| `docs/` | The specifications: [touch and motion](docs/INTERACTION_SPEC.md), [spin-offs](docs/SPIN-OFF-LINE.md), [data](docs/ERD.md) |

What the app draws and what a page draws never mix: [`CONTENT_BOUNDARY.md`](CONTENT_BOUNDARY.md). What refuses a page, and
every change to it: [`POLICY_CHANGELOG.md`](POLICY_CHANGELOG.md).

## Pull requests

With Node 22, a pull request has to pass these:

```bash
cd app-shell
npm ci
npm run check   # types
npm test        # unit tests
npm run build
```

Each one is a single task, titled `type(scope): why`, with its questions and decisions under `## Grill`. The full rules
are in [`CLAUDE.md`](CLAUDE.md), for people and agents alike.

## License

[Elastic License 2.0](LICENSE). You may use, change and self-host tiffin. You may not offer it to others as a hosted or
managed service.
