#!/usr/bin/env bash
# Uptime watch for Sampul (cron label SAMPUL-UPTIME, every 5 minutes; cron PATH is /usr/bin:/bin, so no node here).
# Healthy = sampul-app running, /api/health ok inside its network, and GET / + /api/health = 200 through the public URL
# (host name from config/app.json url). Two failed runs in a row = one warn; recovery = one info; each text at most once
# per UTC day. State: deploy/.uptime-state (not tracked).
# Test overrides: UPTIME_STATE, UPTIME_NOTIFY, UPTIME_NOW (epoch seconds), UPTIME_PROBE (command that exits 0 when healthy).
set -uo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
STATE=${UPTIME_STATE:-$ROOT/deploy/.uptime-state}
NOTIFY=${UPTIME_NOTIFY:-$HOME/bin/notify.sh}
NOW=${UPTIME_NOW:-$(date +%s)}
DAY=$(date -u -d "@$NOW" +%F)
URL=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["url"].rstrip("/"))' "$ROOT/config/app.json" 2>/dev/null)

probe() {  # prints what failed; empty = healthy
  local bad="" s c p
  s=$(docker inspect -f '{{.State.Status}}' sampul-app 2>/dev/null) || s=missing
  [ "$s" = running ] || bad="$bad sampul-app=$s"
  docker exec sampul-app wget -qO- -T 10 http://127.0.0.1:8080/api/health 2>/dev/null | grep -q '"ok":true' || bad="$bad health=fail"
  for p in / /api/health; do
    c=$(curl -s -o /dev/null -w '%{http_code}' -m 25 "$URL$p" || true)
    [ "${c:-000}" = 200 ] || bad="$bad public$p=${c:-000}"
  done
  printf '%s' "$bad"
}

prev=up; fails=0
if [ -f "$STATE" ]; then read -r prev fails < <(head -1 "$STATE"); fi
[[ "${fails:-}" =~ ^[0-9]+$ ]] || fails=0
sent=$(grep "^sent $DAY " "$STATE" 2>/dev/null || true)

send() {  # $1 text, $2 level; once per text per UTC day
  local h; h=$(printf '%s' "$1" | md5sum | cut -c1-16)
  grep -q " $h\$" <<< "$sent" && return 0
  sent=$(printf '%s\nsent %s %s' "$sent" "$DAY" "$h")
  NOTIFY_KOD_KELUAR=1 "$NOTIFY" "$1" "$2" >/dev/null 2>&1
  return 0
}

if [ -n "${UPTIME_PROBE:-}" ]; then
  if $UPTIME_PROBE; then bad=""; else bad=" probe=fail"; fi
else
  bad=$(probe)
fi

if [ -z "$bad" ]; then
  [ "$prev" = down ] && send "Sampul ($URL) is back up: the site and /api/health answer again." info
  prev=up; fails=0
else
  fails=$((fails + 1))
  if [ "$fails" -ge 2 ] && [ "$prev" = up ]; then
    send "Sampul ($URL) is down for two checks in a row ($bad ). Check: deploy/deploy.sh --status; undo: deploy/deploy.sh --rollback." warn
    prev=down
  fi
fi

{ echo "$prev $fails"; grep . <<< "$sent" || true; } > "$STATE.tmp" && mv "$STATE.tmp" "$STATE"
exit 0
