#!/bin/sh
# tiffin for Claude Code: the tiffin MCP server and its make-page skill, as a plugin.
#
#   curl -fsSL __TIFFIN_ORIGIN__/claude/install.sh | sh
#
# It puts the plugin's files in ~/.tiffin/claude (a marketplace of one plugin, from this host), adds that marketplace to
# Claude Code and installs the plugin for this user. Run it again to update. The first tiffin tool call signs you in.
set -eu

ORIGIN="__TIFFIN_ORIGIN__"
command -v curl >/dev/null || { echo "curl is needed" >&2; exit 2; }
command -v claude >/dev/null || { echo "Claude Code is needed: https://claude.com/claude-code" >&2; exit 2; }
DIR="${TIFFIN_HOME:-$HOME/.tiffin}/claude"

for f in .claude-plugin/marketplace.json tiffin/.claude-plugin/plugin.json tiffin/.mcp.json tiffin/skills/make-page/SKILL.md tiffin/skills/see-it-play/SKILL.md tiffin/skills/see-it-play/scripts/frames.mjs tiffin/skills/direct-3d/SKILL.md tiffin/skills/direct-3d/scripts/shots.js tiffin/skills/direct-3d/scripts/looks.mjs; do
  mkdir -p "$DIR/$(dirname "$f")"
  curl -fsSL "$ORIGIN/claude/$f" -o "$DIR/$f"
done

claude plugin marketplace add "$DIR" >/dev/null 2>&1 || claude plugin marketplace update tiffin-hermes >/dev/null
claude plugin install tiffin@tiffin-hermes
