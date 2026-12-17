<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Run and check ShowUp

Node 22.18 or newer and pnpm. Nothing to configure: the first `pnpm dev` creates `.env.local`.

```bash
pnpm install && pnpm dev   # http://localhost:3000
pnpm verify                # checks the deployed contracts and sample transactions on testnet
pnpm lint && pnpm test     # app
cargo clippy --all-targets -- -D warnings && cargo test   # contracts, rustup installs the right Rust version
pnpm playwright install chromium && pnpm test:e2e         # browser tests on real testnet, about 12 minutes
```

Read `DESIGN.md` before changing the interface, and check `/design` afterwards.

The README explains the rules, the design and the known limits.
