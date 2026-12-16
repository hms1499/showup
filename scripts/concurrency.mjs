// Proves on testnet that many people can reserve in the same moment, and that
// one refund call can pay 50 guests. Run: node scripts/concurrency.mjs
import { readFileSync } from "node:fs";
import { ChannelsClient } from "@openzeppelin/relayer-plugin-channels";
import {
  Address, authorizeEntry, Contract, Keypair, nativeToScVal, Networks, rpc,
  scValToNative, TransactionBuilder, Account, xdr,
} from "@stellar/stellar-sdk";

process.loadEnvFile(".env.local");
const { testDollar, showup } = JSON.parse(readFileSync("deployments.json", "utf8"));
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const channels = new ChannelsClient({
  baseUrl: "https://channels.openzeppelin.com/testnet",
  apiKey: process.env.CHANNELS_API_KEY,
});
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const u32 = (n) => nativeToScVal(n, { type: "u32" });
const who = (key) => new Address(key.publicKey()).toScVal();

async function prepare(signer, contract, name, ...args) {
  const op = new Contract(contract).call(name, ...args);
  const tx = new TransactionBuilder(new Account(NOBODY, "0"), {
    fee: "100", networkPassphrase: Networks.TESTNET,
  }).addOperation(op).setTimeout(60).build();
  const sim = await server.simulateTransaction(tx);
  if (sim.error) throw new Error(`${name}: ${sim.error.slice(0, 300)}`);
  const expiry = sim.latestLedger + 200;
  const auth = await Promise.all(
    sim.result.auth.map((entry) => authorizeEntry(entry, signer, expiry, Networks.TESTNET)),
  );
  return {
    func: op.body.invokeHostFunctionOp.hostFunction.toXdr("base64"),
    auth: auth.map((entry) => entry.toXdr("base64")),
  };
}
async function send(request) {
  const { hash } = await channels.submitSorobanTransaction(request);
  const tx = await server.pollTransaction(hash, { attempts: 20 });
  return { hash, ledger: tx.ledger, value: scValToNative(tx.returnValue) };
}
const call = async (...args) => send(await prepare(...args));
async function inGroups(items, size, work) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(work))));
  }
  return out;
}

async function scenario(count, together) {
  const people = Array.from({ length: count + 1 }, () => Keypair.random());
  await inGroups(people, 10, async (key) => {
    const r = await fetch(`https://friendbot.stellar.org?addr=${key.publicKey()}`);
    if (!r.ok) throw new Error(`Friendbot: HTTP ${r.status}`);
  });
  const [organizer, ...guests] = people;
  await inGroups(guests, 10, (key) => call(key, testDollar, "faucet", who(key)));

  const now = Math.floor(Date.now() / 1000);
  const field = (key, value, type) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val: nativeToScVal(value, type && { type }) });
  const input = xdr.ScVal.scvMap([
    field("capacity", count, "u32"), field("deposit", 50_000_000n, "i128"),
    field("ends_at", now + 90_000, "u64"), field("fund", 0, "u32"),
    field("place", "Testnet"), field("starts_at", now + 86_400, "u64"),
    field("timezone", "UTC"), field("title", `Concurrency check, ${count} guests`),
  ]);
  const { value: event } = await call(
    organizer, showup.live, "create_event", who(organizer), input,
    nativeToScVal(Buffer.alloc(32, 7)),
  );

  // Everyone's transaction is prepared against the same state, then sent at once.
  const results = await inGroups(guests, together, (key) => key).then(async () => {
    const out = [];
    for (let i = 0; i < guests.length; i += together) {
      const ready = await Promise.all(
        guests.slice(i, i + together).map((key) =>
          prepare(key, showup.live, "reserve", u32(event), who(key))),
      );
      out.push(...(await Promise.all(ready.map(send))));
    }
    return out;
  });
  const spots = new Set(results.map((r) => r.value));
  const ledgers = new Set(results.map((r) => r.ledger));
  console.log(`${count} reservations: ${spots.size} different spots in ${ledgers.size} ledger(s)`);

  await call(organizer, showup.live, "cancel_event", u32(event));
  const refund = await call(
    organizer, showup.live, "refund", u32(event), xdr.ScVal.scvVec(guests.map(who)),
  );
  console.log(`one call refunded ${refund.value} guests: ${refund.hash}`);
  if (spots.size !== count || refund.value !== count) process.exitCode = 1;
}

await scenario(10, 10);
await scenario(50, 10);
