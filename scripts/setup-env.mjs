// Runs before `pnpm dev`. Gets a free testnet key for the service that pays
// network fees, so a fresh clone works without signing up for anything.
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const FILE = ".env.local";
const KEY_PAGE = "https://channels.openzeppelin.com/testnet/gen";

const saved = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
if (!process.env.CHANNELS_API_KEY && !/^CHANNELS_API_KEY=.+/m.test(saved)) {
  try {
    const response = await fetch(KEY_PAGE, { signal: AbortSignal.timeout(15_000) });
    const { apiKey } = await response.json();
    if (!response.ok || !apiKey) throw new Error(`HTTP ${response.status}`);
    const gap = saved && !saved.endsWith("\n") ? "\n" : "";
    appendFileSync(FILE, `${gap}CHANNELS_API_KEY=${apiKey}\n`);
    console.log(`Saved a free testnet fee key to ${FILE}.`);
  } catch (error) {
    // Don't block: the relay has a backup payer.
    console.warn(
      `Could not get a testnet fee key (${error.message}). The app still works: ` +
        `it pays fees from a free testnet account, which is slower. To get a key later, visit ${KEY_PAGE}`,
    );
  }
}
