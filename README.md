# ShowUp

Put down a deposit to save your spot. Show up and get it back.

People sign up for free events and then don't come. With ShowUp, each guest puts down $1 to $20 and gets it back the moment they are checked in. A Stellar contract holds the money. The organizer never does, and no function exists that would pay it to them.

**For** organizers of meetups and workshops with 10 to 200 people, who plan food, chairs and waiting lists around guests who may not come.

**Try it:** https://goshowup.vercel.app. Press **Try the 5-minute demo**.

Everything runs on Stellar testnet with test money.

## Run it

You need Node 22.18 or newer and pnpm.

```bash
pnpm install && pnpm dev
```

Open http://localhost:3000 and press **Try the 5-minute demo**. It leads you through both roles: save a spot, give it up, check someone in, and see where a no-show's deposit goes.

There is nothing to sign up for and nothing to configure. The first run fetches a free testnet key for the service that pays network fees and saves it in `.env.local`. If that service can't be reached or has used up its budget, the server pays from a free testnet account instead.

Use Chrome, Safari or Edge, because accounts are passkeys.

## Check our claims

```bash
pnpm verify             # reads testnet: contract code, rules, balances, sample transactions
pnpm test               # app logic
cargo test              # contracts (rustup installs the right Rust version)
pnpm demo:headless      # a whole event on testnet, in about 5 minutes
```

To run that last one against the live site, use `E2E_URL=https://goshowup.vercel.app pnpm demo:headless`.

`pnpm demo:headless` needs a browser once: `pnpm playwright install chromium`. To compare the deployed code with this source, run `stellar contract build` with Stellar CLI 30.0.1 and match the SHA-256 of the files in `target/wasm32v1-none/release/` with `deployments.json`. Other compiler or CLI versions give other hashes.

## Where a deposit can go

| What happens | The deposit goes to | Who can trigger it |
|---|---|---|
| The guest gives up the spot, up to 24 hours before the start | The guest | The guest |
| The guest is checked in | The guest, at once | Anyone with a signature from the event's door key |
| The organizer cancels | Every guest not yet paid back | Anyone |
| 24 hours after the end, nobody was checked in | Every guest | Anyone |
| 24 hours after the end, someone was checked in | No-show deposits go to the event's fund | Anyone |

There are no other ways out. The contract has no admin and can't be upgraded, so these rules can't change while it holds money. `deployments.json` has a testnet transaction for each row, and the home page links to them.

## How it works

```
Browser ── passkey ──► the guest's own contract account
   ├─ reads ─────────► Stellar RPC
   └─ /api/relay ────► pays the fee ──► ShowUp contract ◄──► Test Dollar
```

- **No seed phrase and no fees.** An account is a passkey-controlled contract account, made with `smart-account-kit` and OpenZeppelin's account code. The relay pays fees for our own calls and refuses everything else.
- **No database.** Events, spots and deposits live in the contract. A guest's nickname exists only inside their QR code.
- **A queue that keeps moving.** The organizer's device holds a door key that signs check-ins. Scanning is instant and deposits go back in the background. The key can be shared with helpers, because all it can do is return deposits to guests.
- **Nothing depends on us.** Anyone can close a finished event or send refunds. There is no background job that could stop.

| Path | What is there |
|---|---|
| `contracts/showup` | The deposit rules, with tests for each path and a randomized balance check |
| `contracts/test-dollar` | Play money with a daily faucet |
| `src/lib` | App logic. `client/` runs in the browser, `server/` on the server |
| `src/components` | The interface. The rules are in [DESIGN.md](DESIGN.md), and [/design](https://goshowup.vercel.app/design) shows every part |
| `e2e` | Playwright tests that use real testnet and virtual passkeys |

## What Stellar makes possible

- Passkey signatures are checked by the ledger itself, so Face ID can hold money without an extension or a company in between.
- Accounts are contracts, so one prompt covers saving the spot and moving the deposit.
- Fees are low enough to pay for every guest, and a deposit is back in seconds instead of the days a card refund can take.

## Real and simulated

**Real:** the contracts, the passkey accounts, every deposit and refund, and the transactions behind "View proof". All of them are on testnet.

**Simulated:**
- The money. Test dollars are worth nothing, and each account can claim 100 a day.
- The fund that receives no-show deposits. It is an account of ours, labelled "Demo Community Fund (simulated)".
- The two pretend guests in the demo. They are throwaway accounts that make real testnet transactions.
- The demo's deadlines: 30 seconds and 1 minute instead of 24 hours. It is the same contract code with other settings.

## Known limits

- **An organizer can be unfair, but can't profit.** They can skip someone who came, or check in an account of their own so that the "nobody came" refund doesn't apply. The money then goes to the fund. There is no dispute process.
- **A ticket isn't proof of identity.** A friend can show an absent guest's ticket, and that guest gets the deposit back. Nobody can take another guest's deposit this way.
- **Signing in on a new device** relies on a public passkey directory that was unreliable on testnet in December 2026. "Open on my phone" works without it, and so does the saved ticket image.
- **Several events created in the same second** compete for the next number. The relay tries up to four times, and then asks the person to try again.
- **Nothing here is audited**, neither the contracts nor the passkey SDK. Real money would need an audit, legal advice in each country and an easy way to add funds.

## What came before

- [Kickback](https://github.com/wearekickback/app) did this on Ethereum from 2018. Guests needed a wallet and ETH, and no-show deposits were split among those who came.
- [Unlock's "I'm Going!"](https://unlock-protocol.com/guides/unlock-commitment-staking-kickback-refund/) adds a deposit to its tickets, which guests claim back after check-in.
- [Ticket Fairy's Freefund](https://www.ticketfairy.com/guides/reduce-no-shows-at-free-rsvp-events) does it with cards, through a ticketing company.

ShowUp differs in three ways. Guests need no wallet, no crypto and no card. The deposit returns by itself at the door, so there is nothing to claim. And neither the organizer nor the guests gain from a no-show, so nobody has a reason to leave someone out.

## License

[MIT](LICENSE)
