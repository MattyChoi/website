#!/usr/bin/env bash
# Adds (or updates) the chat rate limit in the site's nginx config.
#
# Safe to run any number of times: everything it adds sits between
# "# >>> chat-rate-limit" and "# <<< chat-rate-limit" markers, and each run
# replaces those blocks instead of adding new ones. Text between the markers
# is overwritten, so change the settings below rather than editing them.
#
# Usage (on EC2):
#   sudo ./scripts/nginx-chat-ratelimit.sh [path/to/site.conf]
#
# Settings (environment variables):
#   CHAT_RATE      requests allowed per visitor IP   (default 6r/m)
#   CHAT_BURST     extra requests allowed at once    (default 3)
#   CHAT_UPSTREAM  where /api/chat is sent           (default http://127.0.0.1:8000/chat)
set -euo pipefail

CONF="${1:-/etc/nginx/conf.d/website.conf}"
CHAT_RATE="${CHAT_RATE:-6r/m}"
CHAT_BURST="${CHAT_BURST:-3}"
CHAT_UPSTREAM="${CHAT_UPSTREAM:-http://127.0.0.1:8000/chat}"
NGINX_DIR="${NGINX_DIR:-/etc/nginx}"
NGINX="${NGINX:-nginx}"
SYSTEMCTL="${SYSTEMCTL:-systemctl}"

die() { echo "error: $*" >&2; exit 1; }

[[ -f "$CONF" ]] || die "$CONF not found. Pass your site's config path as the first argument."
CONF="$(realpath "$CONF")"

# Re-run with sudo when the config isn't writable by this user
if [[ ! -w "$CONF" ]]; then
  exec sudo --preserve-env=CHAT_RATE,CHAT_BURST,CHAT_UPSTREAM,NGINX_DIR,NGINX,SYSTEMCTL "$0" "$@"
fi

export BEGIN_TAG="# >>> chat-rate-limit"
export END_TAG="# <<< chat-rate-limit"
MANAGED_NOTE="(managed by scripts/nginx-chat-ratelimit.sh; edits here are overwritten)"

export ZONE_BLOCK="$BEGIN_TAG $MANAGED_NOTE
# Chat rate limit: $CHAT_RATE per visitor IP
limit_req_zone \$binary_remote_addr zone=chat:10m rate=$CHAT_RATE;
$END_TAG"

export LOC_BLOCK="$BEGIN_TAG $MANAGED_NOTE
# Chat: rate-limited, and not buffered so replies stream word by word
location = /api/chat {
    limit_req zone=chat burst=$CHAT_BURST nodelay;
    limit_req_status 429;

    proxy_pass $CHAT_UPSTREAM;
    proxy_http_version 1.1;
    proxy_buffering off;
    proxy_read_timeout 300;

    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
}
$END_TAG"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# 1. Remove blocks from any earlier run
awk '
  index($0, ENVIRON["BEGIN_TAG"]) { skip = 1; next }
  skip && index($0, ENVIRON["END_TAG"]) { skip = 0; next }
  !skip { print }
' "$CONF" > "$work/stripped"

# 2. Refuse to run on top of a hand-added copy (two zones named "chat" break nginx)
if grep -nE 'zone=chat[:[:space:];]|location[[:space:]]*=[[:space:]]*/api/chat' "$work/stripped" >&2; then
  die "$CONF already has a hand-added chat rate limit (lines above). Remove it, then run this again."
fi
others=""
while IFS= read -r f; do
  [[ "$(realpath "$f")" == "$CONF" ]] || others+="$f "
done < <(grep -rlE 'zone=chat:' "$NGINX_DIR" --include='*.conf' 2>/dev/null || true)
[[ -z "$others" ]] || die "zone=chat is already defined in: $others. Remove it there, then run this again."

grep -qE '^[[:space:]]*location[[:space:]]+/api/[[:space:]]*\{' "$work/stripped" \
  || die "no 'location /api/ {' block found in $CONF, so there's nowhere to put the chat block."

# 3. Zone at the top of the file (http level, since conf.d is included inside http {}),
#    chat location just above every "location /api/" block and the comments
#    directly over it, with matching indentation
awk '
  NR == 1 { print ENVIRON["ZONE_BLOCK"] }
  /^[[:space:]]*#/ { held = held $0 "\n"; next }   # hold comment lines until we see what follows
  /^[[:space:]]*location[[:space:]]+\/api\/[[:space:]]*\{/ {
    match($0, /^[[:space:]]*/); ind = substr($0, 1, RLENGTH)
    n = split(ENVIRON["LOC_BLOCK"], lines, "\n")
    for (i = 1; i <= n; i++) print (lines[i] == "" ? "" : ind lines[i])
  }
  { printf "%s", held; held = ""; print }
  END { printf "%s", held }
' "$work/stripped" > "$work/new"

if cmp -s "$work/new" "$CONF"; then
  echo "Already up to date: $CONF (rate $CHAT_RATE, burst $CHAT_BURST). Nothing changed."
  exit 0
fi

# 4. Back up (name doesn't end in .conf, so nginx won't load it), write, test, reload
backup="$CONF.bak-$(date +%Y%m%d-%H%M%S)"
n=1; while [[ -e "$backup" ]]; do backup="$CONF.bak-$(date +%Y%m%d-%H%M%S).$n"; n=$((n + 1)); done
cp -p "$CONF" "$backup"
cat "$work/new" > "$CONF"   # write in place to keep owner, mode and SELinux label

if ! "$NGINX" -t; then
  cat "$backup" > "$CONF"
  die "nginx -t failed, so $CONF was restored from $backup. Nothing was reloaded."
fi
"$SYSTEMCTL" reload nginx

echo "Updated $CONF (rate $CHAT_RATE, burst $CHAT_BURST). Backup: $backup"
echo "Test: for i in \$(seq 8); do curl -s -o /dev/null -w '%{http_code} ' -X POST https://mattychoi.com/api/chat -H 'Content-Type: application/json' -d '{}'; done; echo"
