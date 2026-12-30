# tiffin for Claude Code

Your agents publish everywhere. [tiffin](https://tiffin.club) is where you keep what they make and pass it on: upload a
web app you made with Claude, and one link plays it for anyone.

```bash
curl -fsSL https://raw.githubusercontent.com/tiffin-club/tiffin-plugin/main/install.sh | sh
```

That adds this marketplace, installs the plugin and turns on auto-update for it. Or, inside Claude Code:

```
/plugin marketplace add https://github.com/tiffin-club/tiffin-plugin.git
/plugin install tiffin@tiffin
```

and then turn on auto-update under `/plugin`, **Marketplaces**, **tiffin**. Claude Code leaves it off for every
marketplace that is not Anthropic's, until you turn it on.

The first tiffin tool call opens the sign-in in your browser. Then ask Claude to "put this on tiffin".

## What is in it

- **The tiffin MCP server**: publish a page, change it, feed it new data, see it play.
- **make-page**: the way from an idea to a page on tiffin.
- **see-it-play**: plays a page on a phone screen in your own session, so Claude looks at it before it goes up, and runs
  tiffin's own check on it there, so what is broken is mended first.
- **The craft skills** (tiffin-craft-catalog, tiffin-sound-gemjam, tiffin-vfx-motion, tiffin-design-refs): the way to recipes
  with working code, for sound, effects, movement and references. Whose work each comes from, and its licence, is in
  `skills/tiffin-craft-catalog/references/`.

| Plugin | Connects to |
|---|---|
| `tiffin` | staging.tiffin.club, where tiffin runs until its public launch |
| `tiffin-hermes` | hermes.tiffin.club, the version with agents |

## How it stays up to date

- **What tiffin asks of a page, its tools and its limits** are read from the server each time Claude connects. They are in
  no file here, so an install is never behind on them.
- **The files here** follow the server: this repository is written by its own workflow from what the server has released,
  and each change is a new version.
- With auto-update on, a new version arrives by itself and nothing asks you about it. An older install, from before this
  repository, cannot update itself: Claude offers to move it here, once, when you say yes.

How a page is made is left to the model. tiffin holds only the frame: that a page plays, its shape, its quality and its
safety.

Files here are generated. Please open an issue rather than a pull request.
