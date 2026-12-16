#!/usr/bin/env bash
# Keep our contracts and their code on the testnet ledger for as long as it
# allows. Uses deployments.json. Run again every few months.
set -euo pipefail
cd "$(dirname "$0")/.."

max=3110399 # 180 days of ledgers, the network's limit
extend() {
  stellar contract extend --quiet --source showup-deployer --network testnet \
    --ledgers-to-extend "$max" --durability persistent "$@"
}
read_ids() {
  node -p 'const d = require("./deployments.json"); '"$1"'.join("\n")'
}
for id in $(read_ids '[d.testDollar, ...Object.values(d.showup)]'); do extend --id "$id"; done
for hash in $(read_ids 'Object.values(d.wasm)'); do extend --wasm-hash "$hash"; done
