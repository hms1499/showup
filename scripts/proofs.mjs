// Runs every way a deposit can go on testnet, once, and writes the transactions
// to deployments.json. Takes about four minutes. Run: node scripts/proofs.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { Keypair, nativeToScVal } from "@stellar/stellar-sdk";
import { ask, call, createEvent, newKey, showup, testDollar, u32, who } from "./testnet.mjs";

const app = showup.fast;
const list = (...keys) => nativeToScVal(keys.map((key) => key.publicKey()), { type: "address" });
const now = () => Math.floor(Date.now() / 1000);
const until = (time) => new Promise((resolve) => setTimeout(resolve, Math.max(0, time - now()) * 1000));

async function eventWith(title, guestCount) {
  const [organizer, ...guests] = await Promise.all(Array.from({ length: guestCount + 1 }, newKey));
  await Promise.all(guests.map((guest) => call(guest, testDollar, "faucet", who(guest))));
  const door = Keypair.random();
  const startsAt = now() + 120;
  const id = await createEvent(organizer, app, Buffer.from(door.rawPublicKey()), {
    title, place: "Stellar testnet", capacity: 12, starts_at: startsAt, ends_at: startsAt + 30,
  });
  for (const guest of guests) await call(guest, app, "reserve", u32(id), who(guest));
  return { id, organizer, guests, door, closesAt: startsAt + 30 + 60 + 8 };
}

const proofs = [];
const prove = (rule, { hash }) => {
  proofs.push({ rule, hash });
  console.log(`${rule}: ${hash}`);
};

const [shown, cancelled, empty] = await Promise.all([
  eventWith("Finished demo night", 6), eventWith("Cancelled night", 1), eventWith("Nobody came", 1),
]);

const [quitter, ...rest] = shown.guests;
prove("A guest gave up the spot in time, and got the deposit back",
  await call(quitter, app, "cancel_reservation", u32(shown.id), who(quitter)));
for (const guest of rest.slice(0, 4)) {
  const message = await ask(app, "door_message", u32(shown.id), who(guest));
  const signature = nativeToScVal(Buffer.from(shown.door.sign(Buffer.from(message))));
  const sent = await call(guest, app, "check_in", u32(shown.id), who(guest), signature);
  if (guest === rest[0]) prove("A guest showed up, and got the deposit back at the door", sent);
}
await call(cancelled.organizer, app, "cancel_event", u32(cancelled.id));
prove("The organizer cancelled, and the guest got the deposit back",
  await call(cancelled.guests[0], app, "refund", u32(cancelled.id), list(...cancelled.guests)));

await until(Math.max(shown.closesAt, empty.closesAt));
prove("Nobody was checked in, so the guest got the deposit back",
  await call(empty.guests[0], app, "refund", u32(empty.id), list(...empty.guests)));
prove("A guest stayed away, and the deposit went to the fund",
  await call(rest[4], app, "settle", u32(shown.id)));

const file = JSON.parse(readFileSync("deployments.json", "utf8"));
writeFileSync("deployments.json", `${JSON.stringify({ ...file, proofs, finishedDemo: shown.id }, null, 2)}\n`);
