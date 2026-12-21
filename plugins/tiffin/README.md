# tiffin plugin

Claude Code (and Cowork) plugin: the tiffin MCP server and a `make-page` skill (upload a web app you made to tiffin,
where one link plays it for anyone).

Install from this repository:

```
/plugin marketplace add tiffin-club/tiffin
/plugin install tiffin@tiffin
```

The first tool call opens tiffin's sign-in (Google) in the browser; tiffins made after that are in that person's Mine.
The server is staging (`https://staging.tiffin.club/mcp`) until production is promoted; then change `.mcp.json`.
