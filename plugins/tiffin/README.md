# tiffin plugin (source)

The source of the Claude Code plugin people install from the public repository
[tiffin-club/tiffin-plugin](https://github.com/tiffin-club/tiffin-plugin). Change it here, never there:

1. Edit `plugins/tiffin/` (the skills) or `plugins/claude/` (the installer, the public README), raise `version` in
   `.claude-plugin/plugin.json`, and run `npm run claude` in `app-shell`.
2. The merge releases it: hermes.tiffin.club serves the whole public repository as `/claude/tree.json`.
3. The public repository's workflow copies it within the hour and commits what changed. Each commit is a new version, so
   an install with auto-update takes it by itself, and its person is told nothing. Only an install from before 0.13.0,
   which cannot, is told by `pluginNotice` (`app-shell/src/claude/serve.ts`), at connect and in a tool's answer.

What tiffin asks of a page, its tools and its limits are never written in a skill: they are on the MCP server
(`app-shell/src/connector/frame.ts`), read live, so an install cannot be behind on them.

The craft skills (`tiffin-craft-catalog`, `tiffin-sound-gemjam`, `tiffin-vfx-motion`, `tiffin-design-refs`) say the way to
`find_capabilities` with kind `craft`. Their `references/catalog.json` and `NOTICE.md` are put in as the plugin is built, from
`app-shell/craft`, so there is one copy to change. Every path in a skill is relative: the same folders load from a Claude Code
plugin and from `.agents/skills/` (Antigravity).

see-it-play's `scripts/check.mjs` is built, not written: `check/check.mjs` here with the code tiffin plays, measures and judges a
page by (`cside/box/play.mjs`, `app-shell/src/make/`), as one file. A change to that code changes it: run `npm run claude`.
