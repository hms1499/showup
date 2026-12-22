import { Client } from "@/bindings/usdc/client";
import { CONFIG } from "../config";
import { ActionError } from "../errors";
import { signAndSend } from "./passkey";
import type { Sent } from "./submit";

const usdc = new Client({
  contractId: CONFIG.usdc.contract,
  rpcUrl: CONFIG.rpcUrl,
  networkPassphrase: CONFIG.networkPassphrase,
});

export async function balance(address: string): Promise<bigint> {
  return (await usdc.balance({ id: address })).result;
}

/** Out of a ShowUp account, confirmed with its passkey. Throws `ActionError`. */
export async function sendUsdc(from: string, to: string, units: bigint): Promise<Sent> {
  try {
    return await signAndSend(await usdc.transfer({ from, to, amount: units }));
  } catch (error) {
    throw tokenError(error);
  }
}

/** The asset contract numbers its errors from 1 too, so ShowUp's sentences would be wrong for them. */
export function tokenError(error: unknown): unknown {
  const code = /Error\(Contract, #(\d+)\)/.exec(error instanceof Error ? error.message : "")?.[1];
  if (code === "10") return new ActionError("NOT_ENOUGH_USDC", "Balance too low");
  if (code === "13") return new ActionError("NO_TRUSTLINE", "The destination has no USDC trustline");
  return error;
}
