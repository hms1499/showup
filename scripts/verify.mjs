// Checks on testnet that what the README claims is true. Run: pnpm verify
import { readFileSync } from "node:fs";
import { rpc, xdr, Contract } from "@stellar/stellar-sdk";
import { ask, u32 } from "./testnet.mjs";

const EXPLORER = "https://stellar.expert/explorer/testnet";
const { showup, usdc, wasm, proofs, finishedDemo } = JSON.parse(readFileSync("deployments.json", "utf8"));
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const dollars = (units) => `$${Number(units) / 1e7}`;
const TIMINGS = { live: [86_400n, 86_400n], fast: [30n, 60n] };

async function check(name, work) {
  try {
    console.log(`PASS  ${name}${((note) => (note ? `\n      ${note}` : ""))(await work())}`);
  } catch (error) {
    console.log(`FAIL  ${name}\n      ${error.message}`);
    process.exitCode = 1;
  }
}
function expect(actual, wanted, what) {
  if (String(actual) !== String(wanted)) throw new Error(`${what} is ${actual}, not ${wanted}`);
}

async function wasmHash(id) {
  const { entries } = await server.getLedgerEntries(new Contract(id).getFootprint());
  if (!entries[0]) throw new Error("The contract is not on the ledger");
  return xdr.encodeBytes(entries[0].val.contractData.val.instance.executable.wasmHash.toBytes(), "hex");
}

async function heldIn(id) {
  const count = await ask(id, "event_count");
  let held = 0n;
  for (let start = 0; start < count; start += 10) {
    const ids = Array.from({ length: Math.min(10, count - start) }, (_, i) => start + i);
    const events = await Promise.all(ids.map((event) => ask(id, "get_event", u32(event))));
    for (const event of events) held += BigInt(event.held) * event.input.deposit;
  }
  return { count, held };
}

for (const [name, id] of Object.entries(showup)) {
  await check(`ShowUp (${name}) runs the code recorded in deployments.json`, async () => {
    expect(await wasmHash(id), wasm.showup, "Its code");
    return `${EXPLORER}/contract/${id}`;
  });
  await check(`ShowUp (${name}) has the documented rules`, async () => {
    const config = await ask(id, "get_config");
    expect(config.cutoff_secs, TIMINGS[name][0], "The time to give up a spot");
    expect(config.grace_secs, TIMINGS[name][1], "The grace period");
    expect(config.token, usdc.contract, "The deposit money");
    return `Give up until ${config.cutoff_secs} s before, close ${config.grace_secs} s after. Fund: ${config.funds[0].name}`;
  });
  await check(`ShowUp (${name}) holds every deposit it owes`, async () => {
    const { count, held } = await heldIn(id);
    const balance = await ask(usdc.contract, "balance", id);
    if (balance < held) throw new Error(`It owes ${dollars(held)} and holds ${dollars(balance)}`);
    return `${count} events, owes ${dollars(held)}, holds ${dollars(balance)}`;
  });
}

await check("The fund can receive USDC", async () => {
  const { funds } = await ask(showup.fast, "get_config");
  // The asset contract refuses to read a G account's balance when it has no trustline.
  await ask(usdc.contract, "balance", funds[0].address);
  return `${EXPLORER}/account/${funds[0].address}`;
});

await check("There is a proof for each way a deposit can go", async () => {
  expect(proofs.length, 5, "The number of proofs");
  const event = await ask(showup.fast, "get_event", u32(finishedDemo));
  expect(event.settled, true, "Whether the finished demo was closed");
});
for (const { rule, hash } of proofs) {
  await check(rule, async () => {
    // Horizon remembers longer than RPC does.
    const response = await fetch(`https://horizon-testnet.stellar.org/transactions/${hash}`);
    if (!response.ok) throw new Error(`Horizon answered ${response.status} for ${hash}`);
    expect((await response.json()).successful, true, "Whether the transaction succeeded");
    return `${EXPLORER}/tx/${hash}`;
  });
}
