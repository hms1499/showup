import { Account, Keypair, Networks } from "@stellar/stellar-sdk";
import { expect, it } from "vitest";
import { checkAmount } from "./money";
import { asksForUsdc, buyUsdc, checkDestination, unitsToAmount } from "./usdc";

const G = Keypair.random().publicKey();
const C = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

it("writes classic amounts", () => {
  expect(unitsToAmount(50_000_000n)).toBe("5.0000000");
  expect(unitsToAmount(1n)).toBe("0.0000001");
});

it("buys exactly the deposit for itself", () => {
  const tx = buyUsdc(new Account(G, "1"), ISSUER, 50_000_000n, Networks.TESTNET);
  expect(tx.operations.map((op) => op.type)).toEqual(["changeTrust", "pathPaymentStrictReceive"]);
  expect(tx.operations[1]).toMatchObject({
    destination: G,
    destAmount: "5.0000000",
    destAsset: { code: "USDC", issuer: ISSUER },
  });
});

it("reads a destination", () => {
  expect(checkDestination(`  ${G} `, C)).toEqual({ address: G });
  expect(checkDestination(C, G)).toEqual({ address: C });
  expect(checkDestination(C, C)).toEqual({ problem: "That’s this account’s own address." });
  for (const bad of ["", "hello", "M" + G.slice(1)]) {
    expect(checkDestination(bad, C)).toEqual({ problem: "Enter a Stellar address that starts with G or C." });
  }
});

it("refuses an address nothing comes back from", () => {
  const lost = { problem: "That address is USDC’s or ShowUp’s own, not a wallet. USDC sent there is lost." };
  expect(checkDestination(ISSUER, G, [ISSUER, C])).toEqual(lost);
  expect(checkDestination(` ${C} `, G, [ISSUER, C])).toEqual(lost);
});

it("reads an amount", () => {
  expect(checkAmount("5", 50_000_000n)).toEqual({ units: 50_000_000n });
  expect(checkAmount("$2.50", 50_000_000n)).toEqual({ units: 25_000_000n });
  for (const bad of ["0", "abc", "0.00000001"]) {
    expect(checkAmount(bad, 50_000_000n)).toEqual({ problem: "Enter an amount, like 5 or 2.50." });
  }
  expect(checkAmount("5.01", 50_000_000n)).toEqual({ problem: "That’s more than your account has." });
});

it("asks for USDC only where nobody expects a reservation yet", () => {
  const short = { balance: 30_000_000n, deposit: 50_000_000n };
  // A new account, or an organizer pressing Save for themselves the first time, is shown where to send USDC.
  expect(asksForUsdc({ ...short, fresh: true, organizer: false, asked: false })).toBe(true);
  expect(asksForUsdc({ ...short, fresh: false, organizer: true, asked: false })).toBe(true);
  // A guest whose balance dropped after Save turned on is told so by the reservation itself.
  expect(asksForUsdc({ ...short, fresh: false, organizer: false, asked: false })).toBe(false);
  expect(asksForUsdc({ ...short, fresh: false, organizer: true, asked: true })).toBe(false);
  expect(asksForUsdc({ balance: 50_000_000n, deposit: 50_000_000n, fresh: true, organizer: true, asked: false })).toBe(false);
});
