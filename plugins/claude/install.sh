#!/bin/sh
# tiffin for Claude Code: the tiffin MCP server and its skills, from https://github.com/tiffin-club/tiffin-plugin.
#
#   curl -fsSL __TIFFIN_INSTALL__ | sh
#
# It adds that repository to Claude Code as the marketplace "tiffin", installs the plugin for this user, and turns on
# auto-update for that one marketplace in your Claude Code settings, so later versions arrive by themselves (turn it off
# in /plugin, Marketplaces). An older install from ~/.tiffin is replaced. The first tiffin tool call signs you in.
set -eu

PLUGIN="__TIFFIN_PLUGIN__"
REPO="https://github.com/tiffin-club/tiffin-plugin.git"
SETTINGS="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/settings.json"
command -v claude >/dev/null || { echo "Claude Code is needed: https://claude.com/claude-code" >&2; exit 2; }

# A marketplace "tiffin" added from tiffin's private repository, before the public one: it gives its name to this one.
OLD=""
if claude plugin marketplace list | grep -Eq 'tiffin-club/tiffin(\.git)?\)'; then
  if claude plugin list | grep -Eq 'tiffin@tiffin$'; then OLD="tiffin@tiffin"; fi
  claude plugin marketplace remove tiffin
fi

claude plugin marketplace add "$REPO"
claude plugin marketplace update tiffin >/dev/null
claude plugin install "$PLUGIN@tiffin"
claude plugin update "$PLUGIN@tiffin"
if [ -n "$OLD" ] && [ "$OLD" != "$PLUGIN@tiffin" ]; then claude plugin install "$OLD"; fi

# The install before this one: a copy in ~/.tiffin/claude, which never updated by itself.
if claude plugin uninstall tiffin@tiffin-hermes >/dev/null 2>&1; then echo "Replaced the older tiffin@tiffin-hermes."; fi
claude plugin marketplace remove tiffin-hermes >/dev/null 2>&1 || true

# Claude Code has no command for auto-update, so it is set where its /plugin switch keeps it. Nothing else is changed.
ON='const fs=require("fs"),p=process.argv[1],s=JSON.parse(fs.readFileSync(p,"utf8"));s.extraKnownMarketplaces.tiffin.autoUpdate=true;fs.writeFileSync(p,JSON.stringify(s,null,2)+"\n")'
PY='import json,sys;p=sys.argv[1];s=json.load(open(p,encoding="utf-8"));s["extraKnownMarketplaces"]["tiffin"]["autoUpdate"]=True;t=json.dumps(s,indent=2,ensure_ascii=False)+"\n";open(p,"w",encoding="utf-8").write(t)'
if node -e "$ON" "$SETTINGS" 2>/dev/null || python3 -c "$PY" "$SETTINGS" 2>/dev/null; then
  echo "Auto-update is on for the tiffin marketplace: new versions arrive by themselves (/plugin, Marketplaces, to change)."
else
  echo "Turn on auto-update in Claude Code: /plugin, Marketplaces, tiffin, Enable auto-update."
fi
