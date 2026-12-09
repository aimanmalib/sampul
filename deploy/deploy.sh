#!/usr/bin/env bash
# Deploy Sampul: one container (sampul-app) from one image.
#   deploy/deploy.sh             build HEAD from a clean `git archive`, run it, install the route, verify inside and in public
#   deploy/deploy.sh --rollback  run the previous image again (held by the stopped `sampul-undur` container)
#   deploy/deploy.sh --status    container, tags, rollback image, internal and public health
#
# The public host name is read from config/app.json `url`. Host values live in deploy/hos.env (not tracked):
#   SAMPUL_NETWORK (shared proxy network) PROXY_CONTAINER PROXY_DYNAMIC_DIR CERT_RESOLVER
#   optional: BUILD_CMD (an image builder taking `docker build` arguments) MIN_FREE_GB ALIAS_CHECK
#   SAMPUL_RELAYER_KEY_FILE (0600 key file outside the repo, mounted read-only; unset = relay off). Never printed.
set -euo pipefail
cd "$(dirname "$0")"
[ -r hos.env ] || { echo "deploy/hos.env missing"; exit 1; }
# shellcheck disable=SC1091
. ./hos.env
: "${SAMPUL_NETWORK:?}" "${PROXY_CONTAINER:?}" "${PROXY_DYNAMIC_DIR:?}" "${CERT_RESOLVER:?}"
BUILD_CMD=${BUILD_CMD:-docker build}
MIN_FREE_GB=${MIN_FREE_GB:-8}
DOMAIN=$(python3 -c 'import json,sys,urllib.parse; print(urllib.parse.urlsplit(json.load(open(sys.argv[1]))["url"]).hostname)' ../config/app.json)
export SAMPUL_NETWORK
DC="docker compose -f compose.yaml"
URL="https://$DOMAIN"
APP=sampul-app
HOLDER=sampul-undur
ROUTE_FILE=sampul.yaml

inner_health() { docker exec "$APP" wget -qO- -T 10 http://127.0.0.1:8080/api/health 2>/dev/null | grep -q '"ok":true'; }
public_code() { curl -s -m 20 -o /dev/null -w '%{http_code}' "$URL${1:-/api/health}" || true; }
# Certificates use the HTTP-01 challenge: a name that does not resolve fails it for every name on the router.
dns_ok() { getent ahosts "$DOMAIN" >/dev/null; }

hold_previous() {  # $1 = image ID the replaced container ran: keep it by ID in a stopped container
  local prev id=${1:-}
  prev=$(cat PREVIOUS_TAG 2>/dev/null) || { echo "note: first deploy, no rollback image yet"; return 0; }
  [ -n "$id" ] || id=$(docker image inspect -f '{{.Id}}' "sampul:$prev" 2>/dev/null) || id=""
  [ -n "$id" ] || { echo "WARNING: rollback image sampul:$prev not found; --rollback will fail" >&2; return 1; }
  docker rm -f "$HOLDER" >/dev/null 2>&1 || true
  docker tag "$id" "sampul:$prev"
  docker create --name "$HOLDER" --network none --restart no --label "sampul.tag=$prev" "sampul:$prev" >/dev/null
  echo "rollback image held: sampul:$prev (${id:7:12})"
}

case "${1:-}" in
  --status)
    $DC ps
    echo "current $(cat CURRENT_TAG 2>/dev/null || echo -) · previous $(cat PREVIOUS_TAG 2>/dev/null || echo -)"
    docker inspect -f 'rollback holder: {{index .Config.Labels "sampul.tag"}}' "$HOLDER" 2>/dev/null || echo "rollback holder: none"
    if inner_health; then echo "internal /api/health ok"; else echo "internal /api/health FAILED"; fi
    echo "public $URL/api/health $(public_code)"
    exit 0 ;;
  --rollback)
    TAG=$(cat PREVIOUS_TAG 2>/dev/null) || { echo "no PREVIOUS_TAG"; exit 1; }
    if ! docker image inspect "sampul:$TAG" >/dev/null 2>&1; then
      id=$(docker inspect -f '{{.Image}}' "$HOLDER" 2>/dev/null) || { echo "image sampul:$TAG is gone"; exit 1; }
      docker tag "$id" "sampul:$TAG"
    fi
    [ -r CURRENT_TAG ] && cp CURRENT_TAG PREVIOUS_TAG ;;
  "")
    [ -z "$(git -C .. status --porcelain)" ] || { echo "working tree not clean: commit first (the image is built from HEAD)"; exit 1; }
    free=$(df -BG --output=avail / | tail -1 | tr -dc 0-9)
    [ "$free" -ge "$MIN_FREE_GB" ] || { echo "less than ${MIN_FREE_GB} GB free on /, stopping"; exit 1; }
    TAG=$(git -C .. rev-parse --short HEAD)-$(date -u +%Y%m%d%H%M)
    ctx=$(mktemp -d); trap 'rm -rf "$ctx"' EXIT
    git -C .. archive HEAD | tar -x -C "$ctx"   # clean tree: untracked and ignored files never reach the image
    $BUILD_CMD -t "sampul:$TAG" "$ctx"
    [ -r CURRENT_TAG ] && cp CURRENT_TAG PREVIOUS_TAG ;;
  *) echo "usage: deploy.sh [--rollback|--status]"; exit 2 ;;
esac

if [ -n "${ALIAS_CHECK:-}" ]; then $ALIAS_CHECK || { echo "network alias check failed, nothing was started"; exit 1; }; fi
old_id=$(docker inspect -f '{{.Image}}' "$APP" 2>/dev/null || true)

# The key file is mounted, never copied or printed; without one the relay stays off and the site still runs.
if [ -n "${SAMPUL_RELAYER_KEY_FILE:-}" ] && [ -r "$SAMPUL_RELAYER_KEY_FILE" ]; then
  export SAMPUL_RELAYER_KEY_FILE SAMPUL_KEY_IN_CONTAINER=/run/sampul/relayer.json
else
  echo "note: SAMPUL_RELAYER_KEY_FILE unset or unreadable, relay stays off"
  export SAMPUL_RELAYER_KEY_FILE=/dev/null SAMPUL_KEY_IN_CONTAINER=
fi
SAMPUL_TAG=$TAG $DC up -d --force-recreate "$APP"
echo "$TAG" > CURRENT_TAG

dns_ok || { echo "$DOMAIN does not resolve: route not installed"; exit 1; }
route=$(mktemp)
sed -e "s|@DOMAIN@|$DOMAIN|g" -e "s|@CERT_RESOLVER@|$CERT_RESOLVER|g" traefik.yaml.tmpl > "$route"
docker cp "$route" "$PROXY_CONTAINER:$PROXY_DYNAMIC_DIR/$ROUTE_FILE"; rm -f "$route"

for _ in $(seq 40); do [ "$(docker inspect -f '{{.State.Health.Status}}' "$APP" 2>/dev/null)" = healthy ] && break; sleep 3; done
no_rollback=0; hold_previous "$old_id" || no_rollback=1

# Keep only the current and previous images of this project; the host disk is shared with other projects.
docker images sampul --format '{{.Tag}}' | grep -vxF -e "$TAG" -e "$(cat PREVIOUS_TAG 2>/dev/null || echo -)" \
  | sed 's/^/sampul:/' | xargs -r docker rmi >/dev/null 2>&1 || true

ok=0
for _ in $(seq 6); do inner_health && { ok=1; break; }; sleep 10; done
[ "$ok" = 1 ] || { echo "tag $TAG · internal /api/health failed; undo with deploy/deploy.sh --rollback"; exit 1; }
# A new route or certificate can take a little while: wait and retry before calling it a failure.
code=000
for _ in $(seq 6); do code=$(public_code); [ "$code" = 200 ] && break; sleep 10; done
echo "tag $TAG · public /api/health $code"
[ "$code" = 200 ] || { echo "public health is not 200 yet: check the certificate and route; undo with deploy/deploy.sh --rollback"; exit 1; }
[ "$no_rollback" = 0 ] || { echo "live, but no rollback image is held (warning above)"; exit 1; }
