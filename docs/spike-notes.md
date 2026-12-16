# Passkey spike, 16 December 2026

Question: can a passkey account place a deposit with no network fee, reliably? **Yes, on testnet with desktop Chromium and a virtual passkey.** Real iPhone and Android checks are still to do.

Setup: `smart-account-kit` 0.11.1, `@stellar/stellar-sdk` 17.5.0, OpenZeppelin Channels (testnet) through `@openzeppelin/relayer-plugin-channels` 0.21.1.

| Check | Result |
|---|---|
| 1. Create an account through our relay | Pass |
| 2. Submit a call with `auth: []` (faucet) | Pass, Channels accepts it |
| 3. Deposit with the nested token transfer | Pass, one passkey prompt |
| 4. Five deposits at the same moment | Pass: all in ledger 6273949, five different slots |
| 5. Resubmit the same `{func, auth}` after an on-chain failure | Pass, the signature is still good |
| 6. Sign in from a clean browser with the same passkey | **Fails**: the passkey directory returns incomplete answers |
| 7. Same as 6, with the saved credential record loaded first | Pass, and a deposit works afterwards |

Checks 1-3 passed 10 times out of 10.

| Step | Median | Slowest |
|---|---|---|
| Create account | 8.9 s | 13.9 s |
| Faucet | 7.5 s | 12.5 s |
| Deposit | 12.5 s | 18.3 s |

## What this means for the app

- **Waiting is the main usability problem.** Done one after another, a first-time guest waits about 29 s. `createWallet` with `autoSubmit: false` returns the address before anything is submitted, so account creation and the faucet can run together. Show progress in words throughout.
- **Simultaneous reservations work** because the roster entry never changes size.
- **The relay can safely resend once** after an on-chain failure.
- **Signing in on a new device** works without the directory if we carry the public credential record ourselves. The record holds no secret: credential ID, public key, contract ID, creation transaction and two hashes.

## Call shapes that work

- Contract client: `contract.Client.from({ contractId, rpcUrl, networkPassphrase })`.
- Signed write: `await kit.signAndSubmit(await client.put({ from: kit.contractId, ... }))`, which returns `{ success, hash }` or `{ success: false, error }`.
- Unsigned write: take `tx.built.operations[0]` and post `{ func: op.func.toXdr("base64"), auth: [] }` to the relay.
- Silent restore after a reload: `await kit.connectWallet()`.
- Moving an account to a new device: `storage.getAll()` on the old one, `storage.save(record)` on the new one, then `kit.connectWallet({ prompt: true })`. `publicKey` must be a `Uint8Array`.

## Simultaneous reservations, checked again with the real contract

`node scripts/concurrency.mjs` prepares ten reservations against the same state and sends them at once, then repeats with 50 guests and refunds all 50 in one call. It failed three times before it passed, each time for a reason unit tests could not show:

| What happened | Fix |
|---|---|
| Ordinary accounts (`G...`) take 4 bytes more than contract accounts, so the roster grew past the declared write size | Free spots hold the longest kind of address |
| Every write topped storage up by a ledger or two, so real rent drifted from the estimate | Extend rarely, with 7 days of headroom |
| The very first reservation creates the contract's token balance, which costs everyone right behind it more than estimated | `scripts/deploy.sh` opens the balance |
