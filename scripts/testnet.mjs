// Calls to our testnet contracts with throwaway key pairs, for scripts and tests.
// Each key pays its own fees, which leaves the app's fee budget alone.
import { readFileSync } from "node:fs";
import {
  Account, Address, BASE_FEE, Contract, Keypair, nativeToScVal, Networks, rpc,
  scValToNative, TransactionBuilder, xdr,
} from "@stellar/stellar-sdk";

import { buyUsdc } from "../src/lib/usdc.ts";

export const { testDollar, showup, usdc } = JSON.parse(readFileSync("deployments.json", "utf8"));
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
export const u32 = (n) => nativeToScVal(n, { type: "u32" });
export const who = (key) => new Address(key.publicKey()).toScVal();

/** A signed transaction, with its costs worked out from the ledger as it is now. */
export async function prepare(signer, contract, name, ...args) {
  const tx = new TransactionBuilder(await server.getAccount(signer.publicKey()), {
    fee: String(100 * BASE_FEE), networkPassphrase: Networks.TESTNET,
  }).addOperation(new Contract(contract).call(name, ...args)).setTimeout(60).build();
  const ready = await server.prepareTransaction(tx);
  ready.sign(signer);
  return ready;
}

export async function send(tx) {
  const { hash, status } = await server.sendTransaction(tx);
  if (status !== "PENDING") throw new Error(`The network answered ${status}`);
  const result = await server.pollTransaction(hash, { attempts: 40 });
  if (result.status !== "SUCCESS") throw new Error(`${result.status}: ${hash}`);
  return { hash, ledger: result.ledger, value: result.returnValue && scValToNative(result.returnValue) };
}

/** Prepares again if it fails: two calls in one ledger can need the same event number, or the public RPC is busy. */
export async function call(...args) {
  for (let tries = 5; ; tries--) {
    try {
      return await send(await prepare(...args));
    } catch (error) {
      if (tries <= 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
}

/** Read without sending anything. Addresses may be given as text. */
export async function ask(contract, name, ...args) {
  const values = args.map((arg) => (typeof arg === "string" ? new Address(arg).toScVal() : arg));
  const tx = new TransactionBuilder(new Account(NOBODY, "0"), {
    fee: BASE_FEE, networkPassphrase: Networks.TESTNET,
  }).addOperation(new Contract(contract).call(name, ...values)).setTimeout(60).build();
  const simulation = await server.simulateTransaction(tx);
  if (simulation.error) throw new Error(`${name}: ${simulation.error.slice(0, 300)}`);
  return scValToNative(simulation.result.retval);
}

/** A new account with a little play money for fees. */
export async function newKey() {
  const key = Keypair.random();
  const response = await fetch(`https://friendbot.stellar.org?addr=${key.publicKey()}`);
  if (!response.ok) throw new Error(`Friendbot: HTTP ${response.status}`);
  return key;
}

/** A new account that bought `units` of USDC with its own XLM, the way a simulated guest does. */
export async function withUsdc(units) {
  const key = await newKey();
  const tx = buyUsdc(await server.getAccount(key.publicKey()), usdc.issuer, units, Networks.TESTNET);
  tx.sign(key);
  await send(tx);
  return key;
}

/** Puts `units` of USDC into any account, a passkey one included, as a person would from their wallet. */
export async function fundAccount(address, units) {
  const key = await withUsdc(units);
  await call(key, usdc.contract, "transfer", who(key), new Address(address).toScVal(), nativeToScVal(units, { type: "i128" }));
  return key;
}

/** Returns the event's number. Every field has a default. */
export async function createEvent(organizer, contract, doorKey, fields) {
  const type = { capacity: "u32", deposit: "i128", ends_at: "u64", fund: "u32", starts_at: "u64" };
  const values = { deposit: 50_000_000n, fund: 0, place: "Testnet", timezone: "UTC", ...fields };
  const input = xdr.ScVal.scvMap(
    Object.keys(values).sort().map((key) => new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol(key),
      val: nativeToScVal(values[key], type[key] && { type: type[key] }),
    })),
  );
  const { value } = await call(
    organizer, contract, "create_event", who(organizer), input, nativeToScVal(doorKey),
  );
  return value;
}
