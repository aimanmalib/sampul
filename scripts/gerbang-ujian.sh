#!/usr/bin/env bash
# Heavy repository gate (runs on Depot CI, see .depot/workflows/gerbang.yml). Offline: no RPC or other network calls from tests.
# Order: lint, typecheck, unit tests (api + repo config/i18n/public text/web signing), web build, browser e2e, Foundry
# (build, test, line coverage of contracts/src against config/app.json gate.contractLineCoverageMinPct), then the server's
# relay/stats tests on a local anvil against the compiled contract.
# Each test runner fails on zero collected tests (vitest default; forge must report at least one passing test).
set -euo pipefail

# Git hooks export GIT_DIR and friends; tests that run git in temp folders must never see them.
while IFS= read -r v; do unset "$v"; done < <(env | sed -n 's/^\(GIT_[A-Z_]*\)=.*/\1/p')

cd "$(dirname "$0")/.."
export SAMPUL_OFFLINE=1
step() { printf '\n== %s\n' "$*"; }

step lint;         pnpm lint
step typecheck;    pnpm typecheck
step "unit (api)"; pnpm --filter api test
step "unit (repo)"; pnpm test

step "web build"; pnpm --filter web build

# Browser tests of the built app (WebKit iPhone 13, WebKit 320 px, Chromium 1440) against a fake API that checks every
# signature; playwright exits non-zero when it collects no tests.
step "web e2e"; pnpm exec playwright test --reporter=line

step foundry
command -v forge >/dev/null || { echo "forge not found" >&2; exit 1; }
(
  cd contracts
  forge build
  out=$(forge test 2>&1) || { printf '%s\n' "$out"; exit 1; }
  printf '%s\n' "$out" | tail -n 15
  passed=$(printf '%s\n' "$out" | grep -E '^Ran [0-9]+ test suites? ' | grep -oE '[0-9]+ tests? passed' | grep -oE '^[0-9]+' | tail -n 1)
  [ "${passed:-0}" -gt 0 ] || { echo "forge collected 0 tests" >&2; exit 1; }
  if [ -n "$(find src -name '*.sol' -print -quit)" ]; then
    min=$(node -e 'console.log(require("../config/app.json").gate.contractLineCoverageMinPct)')
    forge coverage --report lcov --report-file lcov.info --no-match-coverage '(test|script)/' >/dev/null
    pct=$(awk -F: '/^SF:/{src=($2 ~ /^src\//)} src&&/^LF:/{lf+=$2} src&&/^LH:/{lh+=$2} END{if(lf==0)print 0; else printf "%.2f", 100*lh/lf}' lcov.info)
    echo "contracts/src line coverage: ${pct}% (min ${min}%)"
    awk -v p="$pct" -v m="$min" 'BEGIN{exit !(p+0 >= m+0)}' || { echo "coverage below ${min}%" >&2; exit 1; }
  else
    echo "no contracts in src/ yet: coverage check skipped"
  fi
)

# Relay, stats and art against the compiled contract on a local anvil (needs the forge build above).
step "chain (api on anvil)"
command -v anvil >/dev/null || { echo "anvil not found" >&2; exit 1; }
pnpm --filter api test:anvil

echo; echo "gerbang-ujian: PASS"
