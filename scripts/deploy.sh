#!/usr/bin/env bash
# Build and deploy fresh contracts to testnet, then write deployments.json.
# Safe to run again, for example after a testnet reset. Old contracts are left
# alone, and the app simply points at the new ones.
set -euo pipefail
cd "$(dirname "$0")/.."

for name in showup-deployer showup-fund; do
  stellar keys address "$name" >/dev/null 2>&1 || stellar keys generate "$name"
  # Fails harmlessly if the account is already funded.
  stellar keys fund "$name" --network testnet >/dev/null 2>&1 || true
done
fund=$(stellar keys address showup-fund)

stellar contract build --quiet
wasm=target/wasm32v1-none/release
deploy() { stellar contract deploy --quiet --source showup-deployer --network testnet "$@"; }

dollar=$(deploy --wasm "$wasm/test_dollar.wasm")

# $1: seconds before the start when spots can no longer be given up
# $2: seconds after the end when guests can still be checked in
showup() {
  deploy --wasm "$wasm/showup.wasm" -- --config "{
    \"token\": \"$dollar\",
    \"funds\": [{\"name\": \"Demo Community Fund (simulated)\", \"address\": \"$fund\"}],
    \"min_deposit\": \"10000000\",
    \"max_deposit\": \"200000000\",
    \"cutoff_secs\": $1,
    \"grace_secs\": $2
  }"
}
live=$(showup 86400 86400)
fast=$(showup 30 60)

# Open each contract's balance now, with two tiny transfers. The token prolongs a
# balance from its second use on, so without this the first people to reserve in
# the same ledger would see a lower cost estimate than the real one and fail.
token() {
  stellar contract invoke --quiet --id "$dollar" --source showup-deployer --network testnet \
    --send yes -- "$@" >/dev/null
}
me=$(stellar keys address showup-deployer)
token faucet --to "$me"
for app in "$live" "$fast"; do
  token transfer --from "$me" --to "$app" --amount 1
  token transfer --from "$me" --to "$app" --amount 1
done

hash() { shasum -a 256 "$wasm/$1.wasm" | cut -d' ' -f1; }
cat > deployments.json <<JSON
{
  "network": "testnet",
  "testDollar": "$dollar",
  "showup": {
    "live": "$live",
    "fast": "$fast"
  },
  "wasm": {
    "showup": "$(hash showup)",
    "testDollar": "$(hash test_dollar)"
  },
  "accountWasmHash": "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  "webauthnVerifier": "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
  "proofs": [],
  "finishedDemo": 0
}
JSON
cat deployments.json

# Prepay storage for the contracts and their code, for as long as the network
# allows. Otherwise the first person to create an event three weeks ahead pays
# about 18 XLM for it, out of a fee budget that everyone shares.
./scripts/extend.sh
