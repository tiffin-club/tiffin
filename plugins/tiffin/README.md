# tiffin plugin

Claude Code (and Cowork) plugin: the tiffin MCP server a `make-page` skill (upload a web app you made to tiffin,
where one link plays it for anyone), a `direct-3d` skill (shots, lenses and cuts for a 3D page that plays live, and
answers the hand) and a `see-it-play` skill (play the page in your own session on a phone screen,
look at its frames beside a reference's, and make it again before it goes up).

Install from this repository:

```
/plugin marketplace add tiffin-club/tiffin
/plugin install tiffin@tiffin
```

The first tool call opens tiffin's sign-in (Google) in the browser; tiffins made after that are in that person's Mine.
The server is staging (`https://staging.tiffin.club/mcp`) until production is promoted; then change `.mcp.json`.
