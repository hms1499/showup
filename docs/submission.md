# DoraHacks submission

The text to paste into the form, kept here so it can be checked against the code.

**Name:** ShowUp

**One line:** Put down a deposit to save your spot. Show up and get it back.

**Repository:** https://github.com/hms1499/showup

**Live demo:** https://goshowup.vercel.app/demo

**Video:** https://www.youtube.com/watch?v=44u4F6AN6eI (76 seconds)

## Description

![The ShowUp home page](https://raw.githubusercontent.com/hms1499/showup/main/docs/images/home.png)

### The problem

People sign up for free events and then don't come. Organizers of meetups and workshops plan food, chairs and waiting lists around guests who may never arrive.

With ShowUp, a guest puts down $1 to $20 to save a spot and gets it back the moment they are checked in. If they stay away, the deposit goes to a fund that was fixed when the contract was deployed. The organizer never holds the money, and the contract has no function that pays it to them.

It is for organizers of meetups and workshops with 10 to 200 people, first of all web3 communities.

### How it works

**No seed phrase and no fees.** An account is a passkey: one screen-lock prompt makes it, and one more confirms the deposit. We pay the network fees. ShowUp is for people who already use web3: they bring their own testnet USDC from a Stellar wallet, the way they would on mainnet, and can send it back out at any time.

**Try it in five minutes.** The [demo](https://goshowup.vercel.app/demo) puts you in both roles. You save a spot, give it up, check someone in, and see where a no-show's deposit goes. It runs the same contract code as normal events, with shorter deadlines. Before you start, put $5 of Circle's testnet USDC in your ShowUp account:

1. Install a Stellar wallet such as Varial (formerly Freighter), switch it to Test Net, and fund it with Friendbot.
2. Add USDC to the wallet, issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.
3. On faucet.circle.com, choose USDC and Stellar Testnet, and send 20 USDC to your wallet's G address. The faucet can't send to a ShowUp address directly.
4. On the demo page press "Create an account", then send $5 from your wallet to the ShowUp address it shows. The page sees it within seconds.

### What is new

Kickback did this on Ethereum from 2018, and Unlock and Ticket Fairy have versions of it. ShowUp differs in three ways:

- Guests need no seed phrase and pay no fees.
- The deposit returns by itself at the door, so there is nothing to claim.
- Neither the organizer nor the other guests gain from a no-show, so nobody has a reason to leave someone out.

### Why Stellar

- The ledger checks passkey signatures itself, so a phone's screen lock can hold money with no extension and no company in between.
- Accounts are contracts, so one prompt covers both saving the spot and moving the deposit.
- Fees are low enough to pay for every guest, and deposits return in seconds.

### Tech stack

- **Contracts:** Rust and the Soroban SDK. No admin, and no upgrades.
- **Accounts:** Smart Account Kit with OpenZeppelin's smart account contracts.
- **Fees:** a relay that accepts only ShowUp's own calls, and sending USDC out of a ShowUp account.
- **App:** Next.js, React, TypeScript and Tailwind CSS. There is no database.
- **Tests:** contract tests, unit tests, and Playwright browser tests on real testnet.

### Run it

You need Node.js 22.18 or newer and pnpm. There is nothing to configure. Clone the repository, then:

```bash
pnpm install && pnpm dev    # http://localhost:3000
```

### What you can check

`pnpm verify` reads testnet and checks the deployed code, the rules, the balances, and one sample transaction for each way a deposit can leave the contract. `pnpm demo:headless` runs a whole event on testnet.

**Contracts on testnet**

- ShowUp, normal events: `CC2DALQS3EE7DBJGBFPYZ3JFIW3SWY3SYQ5BZHSSCPWM67R2B3WNH6WE`
- ShowUp, demo with short deadlines: `CBYREC6JFAYOHOLXEGECGZMWD5QY7G66MQ6I4THNMGFIZPMAWQ6OJC2Y`
- USDC (Circle, testnet asset contract): `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`

**One transaction for each way a deposit can go**

- Gave up the spot in time, deposit returned: [35945bc0](https://stellar.expert/explorer/testnet/tx/35945bc09e6bd8fef3d4564102a030b10d40cb4806cc63c824e3bcd94f3565fd)
- Checked in, deposit returned at the door: [7da68b0b](https://stellar.expert/explorer/testnet/tx/7da68b0bcd3dfbefb65e680df951f29ea08d08f83f381e13e9f0bf6f0dac4ada)
- Organizer cancelled, deposit returned: [b9f5f987](https://stellar.expert/explorer/testnet/tx/b9f5f987eaea08e3395aa99988c56629114fb0459fbace2c0fb5c8b2eeede1c0)
- Nobody was checked in, deposit returned: [6c32d253](https://stellar.expert/explorer/testnet/tx/6c32d2539a3b54a85f2fb7a59b028caac64d56565d608e0481d07f4c5d118bd4)
- Stayed away, deposit went to the fund: [1b16786c](https://stellar.expert/explorer/testnet/tx/1b16786c157baa05f0497a6141b9ceadd05af9fc1780ca1df81706624f633a2f)

### Real and simulated

The contracts, passkey accounts, deposits and refunds are real and run on testnet, in Circle's testnet USDC. The fund that receives no-show deposits and the two pretend guests in the demo are simulated, and the app labels them. The pretend guests buy their USDC on the testnet DEX with free test XLM.

### Known limits

- An organizer can skip someone who came. The organizer gains nothing, but the guest loses the deposit, and there is no dispute process.
- Signing in on a new device relies on a public passkey directory that was unreliable on testnet in December 2026. The app's "Open on my phone" link works without it.
- Circle's faucet can't send to a ShowUp address, which is a contract account. People get USDC into a wallet first and send it on. We checked sending to a ShowUp address with Varial (formerly Freighter) only.
- Circle's faucet gives 20 USDC per address every 2 hours.
- Nothing is audited, neither our contracts nor the passkey SDK.

The README has the full list, and compares ShowUp with earlier projects such as Kickback and Unlock.

## Before submitting

- [x] Read the rules on the DoraHacks page itself (24 December 2026).
- [x] Confirm the deadline on the DoraHacks countdown: 29 December 2026, 20:00 UTC.
- [x] Clone from GitHub into an empty folder, follow the README, and run `pnpm verify`.
