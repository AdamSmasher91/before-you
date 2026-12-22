#!/usr/bin/env bash
# Provisions the free demo site (or finds the existing one) and installs or upgrades the app on Confluence.
set -uo pipefail
site=""
for i in 1 2 3 4 5 6; do
  out=$(forge site provision --non-interactive 2>&1); echo "$out"
  site=$(printf '%s' "$out" | grep -oE '[a-z0-9-]+\.atlassian\.net' | head -1)
  [ -n "$site" ] && break
  echo "no site yet, waiting ($i)"; sleep 30
done
[ -n "$site" ] || { echo "no demo site"; exit 1; }
echo "SITE=https://$site/wiki"
echo "Demo site: https://$site/wiki" >> "$GITHUB_STEP_SUMMARY"
if forge install --site "$site" -p Confluence -e production --confirm-scopes --non-interactive 2>&1 | tee /tmp/install.log; then
  grep -qi 'already installed' /tmp/install.log || exit 0
fi
if grep -qiE 'already installed|upgrade' /tmp/install.log; then
  forge install --upgrade --site "$site" -p Confluence -e production --confirm-scopes --non-interactive
else
  exit 1
fi
