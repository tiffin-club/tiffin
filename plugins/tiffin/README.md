# tiffin plugin

Claude Code (and Cowork) plugin: the tiffin MCP server plus a skill for making a store into a tiffin.

Install from this repository:

```
/plugin marketplace add tiffin-club/tiffin
/plugin install tiffin@tiffin
```

The first tool call opens tiffin's sign-in (Google) in the browser; tiffins made after that are in that person's Mine.
The server is staging (`https://staging.tiffin.club/mcp`) until production is promoted; then change `.mcp.json`.
