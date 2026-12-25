# tiffin for Antigravity

Upload the web apps your agents make to [tiffin](https://tiffin.club), where one link plays them for anyone.

| Where the agent runs | What it uses | Set up |
|---|---|---|
| This computer (App, CLI, IDE) | tiffin's MCP tools | Install this plugin, and sign in when the first tool asks |
| A remote agent | The `tiffin-upload` skill, over HTTPS | Add the skill once under Plugins > Skills, and paste one pairing line |

A remote agent is given MCP tools by Marketplace plugins alone, so an MCP server set up on this computer is not there.
Skills added to your account are, with their scripts, and `tiffin-upload` calls the same tiffin server from the remote
machine's shell.

## On this computer

```bash
agy plugin install ./plugins/antigravity
```

Where tiffin's MCP server is connected already, copy `skills/tiffin-upload` into `~/.gemini/config/skills/` in place of
the plugin: it would list the same tools twice.

## In a remote agent

1. In Antigravity: **Plugins** > **Skills** > **+**, and choose the `skills/tiffin-upload` folder.
2. In a new remote conversation: "Upload these bundles to tiffin."
3. When it asks, open tiffin > **Profile** > **AI apps**, tap **Paste to any agent**, and paste the line. It may add and
   change your pages and comment as you. It lasts 90 days from its last use, and you switch it off in the same place.

Run one remote conversation at a time with tiffin: each renewal of the connection replaces the last, and two machines
renewing the same one can end it. So can an answer lost at the moment of a renewal. Then a new pairing line starts it again.

## Check the plugin

```bash
agy plugin validate --strict ./plugins/antigravity
```
