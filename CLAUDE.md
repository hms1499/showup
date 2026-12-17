# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Before you change something

- `PRODUCT.md` holds the product facts and what must not be claimed. `DESIGN.md` holds the interface rules.
- Code, comments, commits, docs and the interface are in English.
- The deployed contracts have no admin and can't be upgraded. Editing `contracts/` doesn't change the live app, and it breaks the hash check against `deployments.json`.
- `planRoom` in `src/lib/room.ts` gives each event its room, and nothing is stored. A new hash, threshold or color order repaints events people already know.

## Easy to get wrong

- `cacheComponents` keeps pages you left in the DOM, hidden. A `body:has(...)` rule can match one of them, and an effect that runs on mount runs again when a kept page comes back. `e2e/moving-around.spec.ts` guards this.
- Browser tests check many sentences word for word. Search `e2e/` before changing copy on the event, ticket, door or create screens.
- `pnpm test:e2e` reuses a server already on port 3100. Stop an old one first, or you test an old build.
- Browser tests make real testnet transactions from a fee budget that can run out. While working, run one file: `pnpm playwright test attendee`. With `E2E_URL=http://localhost:3000` they use a running `pnpm dev`.
- Files named like `lib 2.rs` or `Cargo 2.toml` are copies made by iCloud. Don't commit them. If types under `.next` are declared twice, delete the copies there.

## Commit and release

- Work goes straight to `main`, with `feat:`, `fix:`, `docs:`, `test:`, `build:` or `chore:` messages.
- Vercel isn't connected to Git, so a push doesn't deploy. Deploy with `vercel deploy --prod` from this folder, only when the owner asks and CI is green.
- Never change the domain goshowup.vercel.app. Passkeys are bound to it, and people would lose their accounts.
