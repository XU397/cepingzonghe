#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")/../.."
check_name="${1:-verify-flow}"
if [[ ! "$check_name" =~ ^(verify|preview)-[a-z0-9-]+$ || ! -f "scripts/g4-campus/$check_name.mjs" ]]; then
  printf 'Unknown Campus browser check: %s\n' "$check_name" >&2
  exit 2
fi

node -e '
  const { pathToFileURL } = require("node:url");
  const url = pathToFileURL(process.argv[1]);
  process.stdout.write(`process.chdir(${JSON.stringify(process.cwd())}); await import(${JSON.stringify(url.href)});`);
' "scripts/g4-campus/$check_name.mjs" | ego-browser nodejs
