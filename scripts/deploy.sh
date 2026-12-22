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

# Deposits are Circle's testnet USDC. The fund is a G account, so it needs a
# trustline before any event can send it a deposit.
issuer=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5
usdc=CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA
stellar tx new change-trust --quiet --source showup-fund --line "USDC:$issuer" --network testnet >/dev/null

stellar contract build --quiet
wasm=target/wasm32v1-none/release
deploy() { stellar contract deploy --quiet --source showup-deployer --network testnet "$@"; }

# $1: seconds before the start when spots can no longer be given up
# $2: seconds after the end when guests can still be checked in
showup() {
  deploy --wasm "$wasm/showup.wasm" -- --config "{
    \"token\": \"$usdc\",
    \"funds\": [{\"name\": \"Demo Community Fund (simulated)\", \"address\": \"$fund\"}],
    \"min_deposit\": \"10000000\",
    \"max_deposit\": \"200000000\",
    \"cutoff_secs\": $1,
    \"grace_secs\": $2
  }"
}
live=$(showup 86400 86400)
fast=$(showup 30 60)

hash() { shasum -a 256 "$wasm/$1.wasm" | cut -d' ' -f1; }
cat > deployments.json <<JSON
{
  "network": "testnet",
  "usdc": {
    "issuer": "$issuer",
    "contract": "$usdc"
  },
  "showup": {
    "live": "$live",
    "fast": "$fast"
  },
  "wasm": {
    "showup": "$(hash showup)"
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
