// Proves on testnet that many people can reserve in the same moment, and that
// one refund call can pay 50 guests. Run: node scripts/concurrency.mjs
import { xdr } from "@stellar/stellar-sdk";
import { call, createEvent, newKey, prepare, send, showup, testDollar, u32, who } from "./testnet.mjs";

async function inGroups(items, size, work) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(work))));
  }
  return out;
}

async function scenario(count, together) {
  const people = await inGroups(Array.from({ length: count + 1 }), 10, newKey);
  const [organizer, ...guests] = people;
  await inGroups(guests, 10, (key) => call(key, testDollar, "faucet", who(key)));

  const now = Math.floor(Date.now() / 1000);
  const event = await createEvent(organizer, showup.live, Buffer.alloc(32, 7), {
    capacity: count, title: `Concurrency check, ${count} guests`,
    starts_at: now + 86_400, ends_at: now + 90_000,
  });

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
