<p align="center">
  <img src="src/app/icon.svg" alt="" width="88">
</p>

<h1 align="center">ShowUp</h1>

<p align="center">
  <b>Put down a deposit to save your spot. Show up and get it back.</b><br>
  Refundable deposits for free events, held by a Stellar contract that can never pay the organizer.
</p>

<p align="center">
  <a href="https://goshowup.vercel.app">Live app</a> ·
  <a href="https://goshowup.vercel.app/demo">Try the demo</a> ·
  <a href="https://www.youtube.com/watch?v=44u4F6AN6eI">Watch the video</a> ·
  <a href="https://stellar.expert/explorer/testnet/contract/CC2DALQS3EE7DBJGBFPYZ3JFIW3SWY3SYQ5BZHSSCPWM67R2B3WNH6WE">Contract</a> ·
  <a href="#where-a-deposit-can-go">Deposit rules</a> ·
  <a href="#security-model">Security model</a> ·
  <a href="#quick-start">Run it yourself</a>
</p>

<p align="center">
  <a href="https://github.com/hms1499/showup/actions/workflows/ci.yml"><img src="https://github.com/hms1499/showup/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-131b2b.svg" alt="MIT license"></a>
  <a href="https://stellar.org"><img src="https://img.shields.io/badge/network-Stellar%20testnet-1e4668.svg" alt="Stellar testnet"></a>
  <a href="#get-testnet-usdc"><img src="https://img.shields.io/badge/deposits-testnet%20USDC-2775ca.svg" alt="Deposits in testnet USDC"></a>
  <a href="#how-it-works"><img src="https://img.shields.io/badge/accounts-passkeys-d9330f.svg" alt="Passkey accounts"></a>
</p>

<p align="center"><img src="docs/images/home.png" alt="The ShowUp home page: the headline above a room seen from above, where guests sit down and their deposits go back" width="880"></p>

> **Note for judges** (Stellar Hacks: Full Orbit). Start at [goshowup.vercel.app/demo](https://goshowup.vercel.app/demo): in about five minutes you save a spot, give it up, check someone in and see where a no-show's deposit goes. You need $5 of [testnet USDC](#get-testnet-usdc) first. Everything runs on Stellar testnet, and `pnpm verify` checks the claims below against the ledger. **Nothing here is audited.**

## What is ShowUp?

People sign up for free events and then don't come. The organizer still orders the food, puts out the chairs and turns away a waiting list.

With ShowUp, each guest puts down $1 to $20 to save a numbered spot, and gets it back the moment they are checked in. A Stellar contract holds the money. The organizer never does, and no function exists that would pay it to them. If a guest stays away, the deposit goes to a fund that was fixed when the contract was deployed.

It is for organizers of meetups and workshops with 10 to 200 people, whose guests already use web3 and bring their own USDC from a Stellar wallet.

## What you can do

| | |
| --- | --- |
| **Create an event** | A name, a place, times, up to 200 spots and a deposit. Nothing can be changed afterwards, so guests keep the terms they agreed to. |
| **Share one link** | Guests see the room, the free spots, the deposit and how to get it back. |
| **Save a spot** | One screen-lock prompt creates an account, and one more confirms the deposit. No seed phrase and no fees. |
| **Change your mind** | Give the spot up until 24 hours before the start, and the deposit goes back. |
| **Check people in** | Scan tickets from your phone. The queue doesn't wait for the network, and helpers can scan too. |
| **Get it back at the door** | The deposit returns by itself within seconds. There is nothing to claim. |
| **Close the event** | 24 hours after the end, anyone can close it. No-show deposits then go to the fund. |

## A look inside

<table>
  <tr>
    <td><img src="docs/images/event.png" alt="An event page: the room with its free spots, and the card that saves one for $5" width="430"></td>
    <td><img src="docs/images/ticket.png" alt="A ticket: the guest's red chair above a QR code" width="430"></td>
  </tr>
  <tr>
    <td align="center"><b>Save a spot</b>: the deposit, and how to get it back</td>
    <td align="center"><b>The ticket</b>: it opens again from the same link</td>
  </tr>
  <tr>
    <td><img src="docs/images/door.png" alt="The door: a guest has just been checked in, beside the guest list" width="430"></td>
    <td><img src="docs/images/create.png" alt="Creating an event: the form beside a preview of the room" width="430"></td>
  </tr>
  <tr>
    <td align="center"><b>The door</b>: checked in, deposit on its way back</td>
    <td align="center"><b>Create an event</b>: the room follows what you type</td>
  </tr>
</table>

## Where a deposit can go

| What happens | The deposit goes to | Who can trigger it | On testnet |
|---|---|---|---|
| The guest gives up the spot, up to 24 hours before the start | The guest | The guest | [`35945bc0`](https://stellar.expert/explorer/testnet/tx/35945bc09e6bd8fef3d4564102a030b10d40cb4806cc63c824e3bcd94f3565fd) |
| The guest is checked in | The guest, at once | Anyone with a signature from the event's door key | [`7da68b0b`](https://stellar.expert/explorer/testnet/tx/7da68b0bcd3dfbefb65e680df951f29ea08d08f83f381e13e9f0bf6f0dac4ada) |
| The organizer cancels | Every guest not yet paid back | Anyone | [`b9f5f987`](https://stellar.expert/explorer/testnet/tx/b9f5f987eaea08e3395aa99988c56629114fb0459fbace2c0fb5c8b2eeede1c0) |
| 24 hours after the end, nobody was checked in | Every guest | Anyone | [`6c32d253`](https://stellar.expert/explorer/testnet/tx/6c32d2539a3b54a85f2fb7a59b028caac64d56565d608e0481d07f4c5d118bd4) |
| 24 hours after the end, someone was checked in | No-show deposits go to the event's fund | Anyone | [`1b16786c`](https://stellar.expert/explorer/testnet/tx/1b16786c157baa05f0497a6141b9ceadd05af9fc1780ca1df81706624f633a2f) |

There are no other ways out. The contract has no admin and can't be upgraded, so these rules can't change while it holds money.

## Try it

You need a browser with passkeys, such as Chrome, Safari or Edge.

### Get testnet USDC

A deposit is $1 to $20 in Circle's testnet USDC, and the demo needs $5. It takes a few minutes, once:

1. Install a Stellar wallet such as Varial (formerly Freighter), switch it to Test Net, and fund it with Friendbot.
2. Add USDC to the wallet, issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.
3. On https://faucet.circle.com choose USDC and Stellar Testnet, and send 20 USDC to your wallet's G address. The faucet can't send to a ShowUp address directly.
4. In ShowUp, create your account ("Sign in", then "Create an account", or "Save my spot" on an event), then send USDC from your wallet to the ShowUp address it shows. The page sees it within seconds.

Your ShowUp account keeps returned deposits. **Your events** shows its address and balance, and sends USDC back to any Stellar address.

### Walk through an event

Open the [demo](https://goshowup.vercel.app/demo) to play both the guest and the person at the door. It runs the same contract code as normal events, with deadlines of 30 seconds and 1 minute instead of 24 hours. To run a real one, choose [Create event](https://goshowup.vercel.app/new) and share its link.

## Quick start

You need Node.js 22.18 or newer and pnpm.

```bash
pnpm install && pnpm dev    # http://localhost:3000
```

There is nothing to sign up for and nothing to configure. The first run fetches a free testnet key for the service that pays network fees and saves it in `.env.local`. If that service can't be reached or has used up its budget, the server pays from a free testnet account instead.

### Check our claims

```bash
pnpm verify             # reads testnet: contract code, rules, balances, sample transactions
pnpm lint && pnpm test  # app logic
cargo test              # contracts (rustup installs the right Rust version)

pnpm playwright install chromium   # once, for the two below
pnpm demo:headless      # a whole event on testnet, in about 5 minutes
pnpm test:e2e           # every browser test, on real testnet
```

To run the demo against the live site, use `E2E_URL=https://goshowup.vercel.app pnpm demo:headless`.

To compare the deployed code with this source, run `stellar contract build` with Stellar CLI 30.0.1 and match the SHA-256 of the files in `target/wasm32v1-none/release/` with `deployments.json`. Other compiler or CLI versions give other hashes.

## How it works

```mermaid
flowchart LR
  guest(["Guest · passkey"]) --> browser["Browser<br/>Next.js UI"]
  door(["Door · scans tickets"]) --> browser

  subgraph vercel["Vercel"]
    relay["/api/relay<br/>pays the fee, accepts only our own calls"]
  end

  subgraph stellar["Stellar testnet"]
    account["Guest's account<br/>passkey-controlled contract"]
    showup["ShowUp contract<br/>no admin, no upgrades"]
    usdc["USDC<br/>Circle, testnet"]
    fund["Event's fund"]
  end

  browser -- "signed by the passkey or the door key" --> relay
  relay --> showup
  browser -. "reads through Stellar RPC" .-> showup
  account -- "deposit" --> showup
  showup -- "checked in, given up or cancelled" --> account
  showup -- "stayed away" --> fund
  showup <--> usdc
```

- **No seed phrase and no fees.** An account is a passkey-controlled contract account, made with `smart-account-kit` and OpenZeppelin's account code. The relay pays fees for our own calls, and for USDC sent out of a ShowUp account, and refuses everything else.
- **No database.** Events, spots and deposits live in the contract. A guest's nickname exists only inside their QR code.
- **A queue that keeps moving.** The organizer's device holds a door key that signs check-ins. Scanning is instant and deposits go back in the background.
- **Nothing depends on us.** Anyone can close a finished event or send refunds. There is no background job that could stop.

### Contracts

| | Testnet |
| --- | --- |
| ShowUp, normal events | [`CC2DALQS3EE7DBJGBFPYZ3JFIW3SWY3SYQ5BZHSSCPWM67R2B3WNH6WE`](https://stellar.expert/explorer/testnet/contract/CC2DALQS3EE7DBJGBFPYZ3JFIW3SWY3SYQ5BZHSSCPWM67R2B3WNH6WE) |
| ShowUp, demo with short deadlines | [`CBYREC6JFAYOHOLXEGECGZMWD5QY7G66MQ6I4THNMGFIZPMAWQ6OJC2Y`](https://stellar.expert/explorer/testnet/contract/CBYREC6JFAYOHOLXEGECGZMWD5QY7G66MQ6I4THNMGFIZPMAWQ6OJC2Y) |
| USDC (Circle's asset contract) | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

Both ShowUp contracts run the same code. Its hash and every other address are in [`deployments.json`](deployments.json).

## What Stellar makes possible

- Passkey signatures are checked by the ledger itself, so Face ID can hold money without an extension or a company in between.
- Accounts are contracts, so one prompt covers saving the spot and moving the deposit.
- Fees are low enough to pay for every guest, and a deposit is back in seconds instead of the days a card refund can take.

## Security model

| Who | Can | Cannot |
|---|---|---|
| **Guest** (passkey) | Save one spot per event, give it up in time, send USDC out of their account | Take another guest's deposit |
| **Organizer** | Create and cancel an event, and share the door key | Receive a deposit, or change an event once it exists |
| **Door key** (organizer's and helpers' phones) | Check guests in, which returns their own deposits to them | Send money anywhere else |
| **Relay** (our server) | Pay fees, or refuse to | Move anyone's money: it holds no key to an account |
| **Anyone** | Close a finished event, and send refunds that are due | Choose where the money goes |

Whoever holds the door link can check guests in, including ones who aren't there, so it belongs only with helpers. What an unfair organizer can still do is under [Known limits](#known-limits).

## Real and simulated

**Real:** the contracts, the passkey accounts, the USDC (Circle's testnet USDC, worth nothing), every deposit and refund, and the transactions behind "Public record". All of them are on testnet.

**Simulated:**
- The fund that receives no-show deposits. It is an account of ours, labelled "Demo Community Fund (simulated)".
- The two pretend guests in the demo. They are throwaway accounts that buy their USDC on the testnet DEX with free test XLM, and make real testnet transactions.
- The demo's deadlines: 30 seconds and 1 minute instead of 24 hours. It is the same contract code with other settings.

## Known limits

- **An organizer can be unfair, but can't profit.** They can skip someone who came, or check in an account of their own so that the "nobody came" refund doesn't apply. The money then goes to the fund. There is no dispute process.
- **A ticket isn't proof of identity.** A friend can show an absent guest's ticket, and that guest gets the deposit back. Nobody can take another guest's deposit this way.
- **Signing in on a new device** relies on a public passkey directory that was unreliable on testnet in December 2026. It works while the directory marks its answers incomplete, but not while it is down. "Open on my phone" works without it, and so does the saved ticket image.
- **Several events created in the same second** compete for the next number. The relay tries up to four times, and then asks the person to try again.
- **Circle's faucet can't send to a ShowUp address.** A ShowUp account is a contract, and the faucet says "Tokens sent" but nothing arrives. Fund a wallet first and send it on. We checked sending to a ShowUp address with Varial (formerly Freighter) only. The faucet gives 20 USDC per address every 2 hours.
- **Nothing here is audited**, neither the contracts nor the passkey SDK. Real money would need an audit, legal advice in each country and an easy way to add funds.

## What came before

- [Kickback](https://github.com/wearekickback/app) did this on Ethereum from 2018. Guests needed a wallet and ETH, and no-show deposits were split among those who came.
- [Unlock's "I'm Going!"](https://unlock-protocol.com/guides/unlock-commitment-staking-kickback-refund/) adds a deposit to its tickets, which guests claim back after check-in.
- [Ticket Fairy's Freefund](https://www.ticketfairy.com/guides/reduce-no-shows-at-free-rsvp-events) does it with cards, through a ticketing company.

ShowUp differs in three ways. Guests need no seed phrase and pay no fees: an account is a passkey, topped up from the Stellar wallet they already have. The deposit returns by itself at the door, so there is nothing to claim. And neither the organizer nor the guests gain from a no-show, so nobody has a reason to leave someone out.

## Documentation

| | |
| --- | --- |
| [Product](PRODUCT.md) | Who it is for, the constraints, and what we don't claim |
| [Design system](DESIGN.md) | The interface rules. [/design](https://goshowup.vercel.app/design) draws every part with the app's own code |
| [Submission](docs/submission.md) | The hackathon description, with links to each sample transaction |
| [Spike notes](docs/spike-notes.md) | What we measured on testnet before building |

## Repository map

| Path | What is there |
|---|---|
| `contracts/showup/` | The deposit rules, with tests for each path and a randomized balance check |
| `src/app/` | Pages, link previews and the relay's route |
| `src/components/` | The interface |
| `src/lib/` | App logic. `client/` runs in the browser, `server/` on the server |
| `src/bindings/` | Contract clients generated by `scripts/bindings.sh` |
| `e2e/` | Playwright tests that use real testnet and virtual passkeys |
| `scripts/` | Deploying, sample transactions and `pnpm verify` |

## License

MIT, see [LICENSE](LICENSE).
