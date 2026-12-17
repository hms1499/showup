# DoraHacks submission

The text to paste into the form, kept here so it can be checked against the code.

**Name:** ShowUp

**One line:** Put down a deposit to save your spot. Show up and get it back.

**Track:** Default Track

**Repository:** https://github.com/hms1499/showup

**Live demo:** https://goshowup.vercel.app (press "Try the 5-minute demo")

**Video:** none. The live demo walks through everything.

## Description

People sign up for free events and then don't come. Organizers of meetups and workshops plan food, chairs and waiting lists around guests who may never arrive.

With ShowUp, a guest puts down $1 to $20 to save a spot and gets it back the moment they are checked in. If they stay away, the deposit goes to a fund that was fixed when the contract was deployed. The organizer never holds the money, and the contract has no function that pays it to them.

**A guest needs no wallet, no crypto and no card.** An account is a passkey: one screen-lock prompt makes it, and one more confirms the deposit. We pay the network fees.

**Try it in five minutes.** The demo on the live site puts you in both roles. You save a spot, give it up, check someone in, and see where a no-show's deposit goes. It runs the same contract code as normal events, with shorter deadlines.

### Why Stellar

- The ledger checks passkey signatures itself, so a phone's screen lock can hold money with no extension and no company in between.
- Accounts are contracts, so one prompt covers both saving the spot and moving the deposit.
- Fees are low enough to pay for every guest, and deposits return in seconds.

### What you can check

`pnpm verify` reads testnet and checks the deployed code, the rules, the balances, and one sample transaction for each way a deposit can leave the contract. `pnpm demo:headless` runs a whole event on testnet.

| Contract (testnet) | ID |
|---|---|
| ShowUp, normal events | `CDAA5UEDS24HSHA3IAXQ24SKBJ4YKG7KD4Q3H5NABY6HZZZTMWNJZMJ6` |
| ShowUp, demo with short deadlines | `CAIEFS33EZTPVSPBA5IRRUSV5JYCIJR5O4RMUMW4KM5R22MYNKTJTP7D` |
| Test dollar | `CD26RHN7TNAAYT7ZNLHMYKJ5BYKMJAR5OFKAUYPVOQ7HDYZIOQD3ZDLR` |

| What happened | Transaction |
|---|---|
| Gave up the spot in time, deposit returned | [0f6fecc9](https://stellar.expert/explorer/testnet/tx/0f6fecc9e4bfa15d3270a755a5a82cf1da8575387d6889ccc306d10b554a1c2d) |
| Checked in, deposit returned at the door | [5126e3d2](https://stellar.expert/explorer/testnet/tx/5126e3d24f579bb508baef8c394f560912cde81221f97c6c85fdc4fa2b902944) |
| Organizer cancelled, deposit returned | [bc778f66](https://stellar.expert/explorer/testnet/tx/bc778f661d27bb917f5d20409fa7aa58ed0f68c08e7772aba059d7f21b157b5f) |
| Nobody was checked in, deposit returned | [ca31d49b](https://stellar.expert/explorer/testnet/tx/ca31d49b10aa368505b143803a06935adee692b6d19e57d2d5142921cf7e1c7c) |
| Stayed away, deposit went to the fund | [4b2e821f](https://stellar.expert/explorer/testnet/tx/4b2e821f333c15761abbf7a41e148c716a13185860c790299f6139f2ca89e33f) |

### Real and simulated

The contracts, passkey accounts, deposits and refunds are real and run on testnet. The money, the fund that receives no-show deposits, and the two pretend guests in the demo are simulated, and the app labels them.

### Known limits

- An organizer can skip someone who came. The organizer gains nothing, but the guest loses the deposit, and there is no dispute process.
- Signing in on a new device relies on a public passkey directory that was unreliable on testnet in December 2026. The app's "Open on my phone" link works without it.
- Nothing is audited, neither our contracts nor the passkey SDK.

The README has the full list, and compares ShowUp with earlier projects such as Kickback and Unlock.

## Before submitting

- [ ] Read the rules on the DoraHacks page itself. Our notes come from a copy read on 13 December 2026.
- [ ] Confirm the deadline on the DoraHacks countdown. It should be 29 December 2026, 20:00 UTC.
- [ ] Clone from GitHub into an empty folder, follow the README, and run `pnpm verify`.
