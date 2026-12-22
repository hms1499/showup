#!/usr/bin/env bash
# Regenerate the typed contract clients in src/bindings from the built contracts.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

pnpm exec stellar-js generate --wasm target/wasm32v1-none/release/showup.wasm \
  --contract-name showup --output-dir "$tmp/showup" >/dev/null
# The deposit money is Circle's USDC, read from its asset contract on testnet.
pnpm exec stellar-js generate --contract-id "$(node -p 'require("./deployments.json").usdc.contract')" \
  --network testnet --contract-name usdc --output-dir "$tmp/usdc" >/dev/null

for name in showup usdc; do
  out="src/bindings/$name"
  rm -rf "$out" && mkdir -p "$out"
  for file in types client; do
    # The app's bundler resolves imports without the .js extension.
    sed -E "s#from '(\./[a-z]+)\.js'#from '\1'#" "$tmp/$name/src/$file.ts" > "$out/$file.ts"
  done
done
