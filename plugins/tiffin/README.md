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
