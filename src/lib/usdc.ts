// Shared by the app, the scripts and the browser tests. Node runs it straight
// from scripts/testnet.mjs, so it imports nothing of ours and uses plain types only.
import { type Account, Asset, BASE_FEE, Operation, StrKey, type Transaction, TransactionBuilder } from "@stellar/stellar-sdk";

const UNIT = 10_000_000n;

/** 50_000_000n -> "5.0000000", the way classic operations write amounts. */
export function unitsToAmount(units: bigint): string {
  return `${units / UNIT}.${(units % UNIT).toString().padStart(7, "0")}`;
}

/**
 * For simulated accounts only: trust USDC, then buy exactly `units` of it with
 * the account's own XLM on the testnet DEX. Unsigned.
 */
export function buyUsdc(source: Account, issuer: string, units: bigint, networkPassphrase: string): Transaction {
  const usdc = new Asset("USDC", issuer);
  return new TransactionBuilder(source, { fee: String(Number(BASE_FEE) * 10), networkPassphrase })
    .addOperation(Operation.changeTrust({ asset: usdc }))
    .addOperation(Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: "1000",
      destination: source.accountId(),
      destAsset: usdc,
      destAmount: unitsToAmount(units),
      path: [],
    }))
    .setTimeout(60)
    .build();
}

/** Both ends of an address, which is what people compare. */
export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-6)}`;

/** Where USDC may be sent: an account (G) or a contract (C), other than the sender. Nothing comes back out of `traps`. */
export function checkDestination(text: string, own: string, traps: readonly string[] = []): { address: string } | { problem: string } {
  const address = text.trim();
  if (!StrKey.isValidEd25519PublicKey(address) && !StrKey.isValidContract(address)) {
    return { problem: "Enter a Stellar address that starts with G or C." };
  }
  if (traps.includes(address)) return { problem: "That address is USDC’s or ShowUp’s own, not a wallet. USDC sent there is lost." };
  return address === own ? { problem: "That’s this account’s own address." } : { address };
}

/**
 * Whether pressing Save should show where to send USDC rather than try the deposit.
 * A new account, or an organizer the first time, gets the way to fund it. A guest
 * whose balance dropped after Save turned on is told so by the reservation instead.
 */
export function asksForUsdc(o: { fresh: boolean; organizer: boolean; asked: boolean; balance: bigint; deposit: bigint }): boolean {
  return (o.fresh || (o.organizer && !o.asked)) && o.balance < o.deposit;
}
