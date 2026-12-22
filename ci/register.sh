#!/usr/bin/env bash
# Registers the app under the CI account the first time (manifest still has the placeholder),
# then commits the new app id back to the repository.
set -euo pipefail
UUID='[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}'
if ! grep -q '__APP_ID__' manifest.yml; then
  echo "already registered: $(grep 'id: ari' manifest.yml | tr -d ' ')"
  exit 0
fi
list=$(forge developer-spaces list --non-interactive 2>&1 || true); echo "$list"
id=$(printf '%s' "$list" | grep -oE "$UUID" | head -1 || true)
if [ -z "$id" ]; then
  made=$(forge developer-spaces create "Before You" --non-interactive 2>&1 || true); echo "$made"
  id=$(printf '%s' "$made" | grep -oE "$UUID" | head -1 || true)
fi
[ -n "$id" ] || { echo "no developer space id"; exit 1; }
sed -i 's#__APP_ID__#ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000#' manifest.yml
forge register "Before You" -s "$id" --accept-terms --non-interactive
grep 'id: ari' manifest.yml
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add manifest.yml
git commit -m "Register the app id"
git push
