# tiffin plugin

Claude Code (and Cowork) plugin: the tiffin MCP server, a `keep-track` skill (hand tiffin what you keep coming back
to), a `make-page` skill (publish a page into your tiffin) and a `make-tiffin` skill (a store as a tiffin, the add-on).

Install from this repository:

```
/plugin marketplace add tiffin-club/tiffin
/plugin install tiffin@tiffin
```

The first tool call opens tiffin's sign-in (Google) in the browser; tiffins made after that are in that person's Mine.
The server is staging (`https://staging.tiffin.club/mcp`) until production is promoted; then change `.mcp.json`.
