#!/bin/sh
# tiffin gateway for Hermes Agent.
#
#   curl -fsSL __TIFFIN_ORIGIN__/hermes/install.sh | sh                 (or: sh -s -- PROFILE)
#
# It installs the plugin, then shows a QR: scan it with your phone and approve in tiffin. Nothing to type or paste.
# The approval comes back as this Hermes's token, written to the profile's .env and never printed. PROFILE (optional)
# installs into a Hermes profile of its own.
# A one-time pairing code (tp_..., 10 minutes, used once) works in place of the QR: sh -s -- CODE [PROFILE]
#
# What it changes: <hermes home>/plugins/platforms/tiffin/ (four files from this host), four TIFFIN_ lines in
# <hermes home>/.env, and the plugin's entry in plugins.enabled. Once installed, `hermes gateway setup` → tiffin connects
# it again by QR. A running gateway starts it at once; an older or stopped one needs a restart (it offers to).
set -eu

ORIGIN="__TIFFIN_ORIGIN__"
CODE=""
case "${1:-}" in tp_*) CODE="$1"; PROFILE="${2:-}" ;; *) PROFILE="${1:-}" ;; esac

if [ -n "$CODE" ] && ! printf '%s' "$CODE" | grep -Eq '^tp_[A-Za-z0-9_-]{12,40}$'; then
  echo "That is not a tiffin code (tp_...). Leave it out to connect by QR." >&2; exit 2
fi
if [ -n "$PROFILE" ] && ! printf '%s' "$PROFILE" | grep -Eq '^[a-z0-9][a-z0-9_-]{0,31}$'; then
  echo "A profile name is lowercase letters, digits, - and _" >&2; exit 2
fi
command -v curl >/dev/null || { echo "curl is needed" >&2; exit 2; }
PY="$(command -v python3 || command -v python || true)"
[ -n "$PY" ] || { echo "python3 is needed" >&2; exit 2; }

# A terminal to ask on, even under curl | sh (none in CI or a pipe without one).
TTY=""; if (: </dev/tty) 2>/dev/null; then TTY=1; fi

ROOT="${HERMES_HOME:-$HOME/.hermes}"
HOME_DIR="$ROOT"
HERMES="hermes"
if [ -n "$PROFILE" ]; then
  HOME_DIR="$ROOT/profiles/$PROFILE"
  HERMES="hermes -p $PROFILE"
  if [ ! -d "$HOME_DIR" ]; then
    if command -v hermes >/dev/null; then hermes profile create "$PROFILE" >/dev/null 2>&1 || true; fi
    mkdir -p "$HOME_DIR"
  fi
fi

DIR="$HOME_DIR/plugins/platforms/tiffin"
mkdir -p "$DIR"
for f in plugin.yaml __init__.py adapter.py link.py; do
  curl -fsSL "$ORIGIN/hermes/tiffin/$f" -o "$DIR/$f.part"
  mv "$DIR/$f.part" "$DIR/$f"
done

if [ -z "$CODE" ]; then
  # The QR (link.py, on the person's terminal even under curl | sh); approved on the phone, the token comes back here.
  if [ -n "$TTY" ]; then GOT="$("$PY" "$DIR/link.py" "$ORIGIN" </dev/tty)" || exit 1
  else GOT="$("$PY" "$DIR/link.py" "$ORIGIN")" || exit 1; fi
  TOKEN="$(printf '%s' "$GOT" | "$PY" -c 'import sys, json; print(json.load(sys.stdin)["token"])')"
  TITLE="$(printf '%s' "$GOT" | "$PY" -c 'import sys, json; print(json.load(sys.stdin).get("name", "Hermes"))')"
else
  # The code for this Hermes's token (a code works once; this machine's earlier token stops working).
  ANSWER="$(curl -fsS -X POST -H 'content-type: application/json' --data "{\"code\":\"$CODE\"}" "$ORIGIN/api/channel/pair")" || {
    echo "tiffin did not take the code: run it again without a code to connect by QR." >&2; exit 1; }
  TOKEN="$(printf '%s' "$ANSWER" | "$PY" -c 'import sys, json; print(json.load(sys.stdin)["token"])')"
  TITLE="$(printf '%s' "$ANSWER" | "$PY" -c 'import sys, json; print(json.load(sys.stdin).get("name", "Hermes"))')"
fi
printf '%s' "$TOKEN" | grep -Eq '^tf_[A-Za-z0-9_-]{20,64}$' || { echo "tiffin answered without a token" >&2; exit 1; }

ENV="$HOME_DIR/.env"
# Whoever owns the Hermes home is who runs Hermes (in a container, often not root). A file this script cannot read and
# write is that user's: say so, with the line to run it as them, before anything is half done.
OWNER="$(stat -c '%u:%g' "$HOME_DIR" 2>/dev/null || stat -f '%u:%g' "$HOME_DIR" 2>/dev/null || true)"
if [ -e "$ENV" ] && { [ ! -r "$ENV" ] || [ ! -w "$ENV" ]; }; then
  echo "$ENV belongs to another user than $(id -un). Run this line as the user Hermes runs as (in Docker: docker exec -u <user> -it <name> sh)." >&2
  exit 1
fi
umask 077
touch "$ENV"
grep -Ev '^(TIFFIN_TOKEN|TIFFIN_URL|TIFFIN_HOME_CHANNEL|TIFFIN_ALLOWED_USERS|TIFFIN_ALLOW_ALL_USERS)=' "$ENV" > "$ENV.part" || true
{
  echo "TIFFIN_TOKEN=$TOKEN"
  echo "TIFFIN_URL=$ORIGIN"
  echo "TIFFIN_HOME_CHANNEL=tiffin"
  echo "TIFFIN_ALLOWED_USERS=owner"
} >> "$ENV.part"
mv "$ENV.part" "$ENV"
chmod 600 "$ENV"
# Run as root over a Hermes that is not root: what this script wrote must stay the Hermes user's to read, or the gateway
# cannot load the token and the dashboard cannot save its own settings beside it.
if [ "$(id -u)" = 0 ] && [ -n "$OWNER" ] && [ "$OWNER" != "0:0" ]; then chown "$OWNER" "$ENV" && chown -R "$OWNER" "$DIR"; fi
printf '  \033[32m✓ tiffin connected (%s)\033[0m\n' "$TITLE"

if command -v hermes >/dev/null; then
  $HERMES plugins enable tiffin-platform >/dev/null 2>&1 || echo "Enable it yourself: $HERMES plugins enable tiffin-platform"
else
  echo "Enable it once Hermes is on PATH: $HERMES plugins enable tiffin-platform"
fi
# A running gateway takes a platform's settings live (Hermes's reconcile-platforms, as a Discord or WhatsApp
# token saved in `hermes config set` or the dashboard): setting one of the plugin's own keys nudges it, and it
# prints what the gateway did. Only a gateway that did not answer (none running, or a Hermes before live
# platforms) needs a restart.
LIVE=""
if command -v hermes >/dev/null; then
  LIVE="$($HERMES config set TIFFIN_HOME_CHANNEL tiffin 2>/dev/null | grep 'Running gateway' || true)"
fi
if [ -n "$LIVE" ]; then
  printf '%s\n' "$LIVE"
elif command -v hermes >/dev/null && [ -n "$TTY" ]; then
  printf 'Restart the gateway now? (Y/n) ' > /dev/tty; read -r yes < /dev/tty || yes=y
  case "$yes" in [Nn]*) echo "Restart it when ready: $HERMES gateway restart" ;; *) $HERMES gateway restart || echo "Restart it yourself: $HERMES gateway restart" ;; esac
else
  echo "tiffin connected ($TITLE). Restart the gateway: $HERMES gateway restart"
fi

# Connected is when the gateway has reached tiffin, not when the files are written: ask tiffin until it has (a gateway
# answers within seconds of its start), and say which of the usual causes it is when it has not.
printf '  Waiting for the gateway to reach tiffin '
i=0
while [ "$i" -lt 20 ]; do
  if curl -fsS -H "authorization: Bearer $TOKEN" "$ORIGIN/api/channel/me" 2>/dev/null | grep -Eq '"live" *: *true'; then
    printf '\n  \033[32m✓ the gateway is on tiffin\033[0m\n'; exit 0
  fi
  printf '.'; sleep 2; i=$((i + 1))
done
printf '\n  The gateway has not reached tiffin yet.\n' >&2
if [ -f /.dockerenv ]; then
  echo "  This Hermes runs in a container: a gateway there loads the plugin only when the container starts." >&2
  echo "  Restart the container from outside it (docker restart <name>), then run this line again to check." >&2
else
  echo "  Restart it: $HERMES gateway restart" >&2
  command -v hermes >/dev/null && { echo "  The plugin should be listed and enabled:" >&2; $HERMES plugins list 2>&1 | grep -i tiffin >&2 || echo "  (tiffin-platform is not listed)" >&2; }
fi
exit 1
