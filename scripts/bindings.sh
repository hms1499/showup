#!/usr/bin/env bash
# Regenerate the typed contract clients in src/bindings from the built contracts.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

for name in showup test_dollar; do
  pnpm exec stellar-js generate --wasm "target/wasm32v1-none/release/$name.wasm" \
    --contract-name "$name" --output-dir "$tmp/$name" >/dev/null
  out="src/bindings/${name//_/-}"
  rm -rf "$out" && mkdir -p "$out"
  for file in types client; do
    # The app's bundler resolves imports without the .js extension.
    sed -E "s#from '(\./[a-z]+)\.js'#from '\1'#" "$tmp/$name/src/$file.ts" > "$out/$file.ts"
  done
done
