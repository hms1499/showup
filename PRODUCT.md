# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Organizers** of meetups and workshops with 10 to 200 people, first of all web3 communities. They plan food, chairs and waiting lists at a computer, then stand at the door with a phone. The home page speaks to them first (owner, 2026-12-17).
- **Guests** who open an event link, mostly on a phone. They already use web3: they have a Stellar wallet and know what a faucet and an address are (owner, 2026-12-22).
- **Hackathon judges** who get testnet USDC into a wallet, then walk the whole lifecycle in about five minutes through the demo.

## Product Purpose

People sign up for free events and then don't come. Each guest puts down $1 to $20 to save a numbered spot and gets it back the moment they are checked in. Success is a web3 user funding their ShowUp account and saving a spot unaided, and an organizer who can trust the guest count.

## Positioning

The organizer never holds the money and no function exists that would pay it to them. The deposit returns by itself at the door, so there is nothing to claim.

## Operating Context

Creating an event at a desk; sharing a link in a chat; opening it on a phone; scanning QR codes at a door, in daylight or a bright lobby, with a queue waiting.

## Capabilities and Constraints

- An event has a name, place, start, end, time zone, capacity (1 to 200), deposit and fund. There is no cover image and no description, and the deployed contracts can't be changed.
- Spots are numbered, and one account holds one spot.
- Guest names are never public. A nickname exists only inside the QR code. Guest lists show spots, not people.
- Testnet only, with Circle's testnet USDC. People bring their own; the app never puts money in a real person's account. The interface has to say so.
- Responsive web app. Desktop and phone are equally important. The interface is in English.
- Use "deposit", "spot", "returned". "USDC", "wallet" and "address" are fine for this audience (owner, 2026-12-22). Never "gas", "token" or "sign transaction" in a task.

## Brand Commitments

- The name ShowUp and the line "Put down a deposit to save your spot. Show up and get it back."
- Numbered seats stay as the idea. Their shape, color and placement are open (owner, 2026-12-17).
- The owner rejected the 2026-12-17 look as generic AI design and named luma.com as the craft bar to learn from.

## Evidence on Hand

- Real testnet transactions for every way a deposit can leave the contract: `deployments.json`, linked from the home page.
- No customers, testimonials or usage numbers exist. Don't invent any.

## Product Principles

1. Say what happens to the money, next to the button that moves it.
2. A guest needs no seed phrase and pays no fees. They bring their own USDC, and the page says exactly where to send it.
3. The door never waits for the network.
4. Claims link to a public record or aren't made.

## Accessibility & Inclusion

WCAG 2.2 AA, checked by axe in the browser tests. Touch targets of at least 44 px, no state shown by color alone, reduced motion respected.
