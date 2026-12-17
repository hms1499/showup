import { rpc, type xdr } from "@stellar/stellar-sdk";
import type { AssembledTransaction } from "@stellar/stellar-sdk/contract";
import { CONFIG } from "../config";
import { ActionError, isUnsure } from "../errors";

export const server = new rpc.Server(CONFIG.rpcUrl);

export interface Sent {
  hash: string;
  ledger: number;
  returnValue?: xdr.ScVal;
}

/**
 * Have the fee service send a call, and wait for the ledger.
 *
 * Throws an `ActionError`. Once the request has left, anything short of a clear
 * answer is "UNSURE": the call may still land, so nobody should be told it failed.
 */
export function createSubmit(ledger: Pick<rpc.Server, "pollTransaction">) {
  return async (func: string, auth: string[]): Promise<Sent> => {
    try {
      const response = await fetch("/api/relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ func, auth }),
      });
      // The Vercel Firewall answers in plain text, before the relay sees the call.
      if (response.status === 429) throw new ActionError("RATE_LIMITED", "Too many requests");
      const { success, error, data } = await response.json();
      if (!success) throw new ActionError(data?.code ?? "UNSURE", error);

      const tx = await ledger.pollTransaction(data.hash, { attempts: 15 });
      if (tx.status === "SUCCESS") {
        return { hash: data.hash, ledger: tx.ledger, returnValue: tx.returnValue };
      }
      throw new ActionError(tx.status === "FAILED" ? "ONCHAIN_FAILED" : "UNSURE", tx.status);
    } catch (error) {
      if (error instanceof ActionError) throw error;
      throw new ActionError("UNSURE", String(error));
    }
  };
}

export const submit = createSubmit(server);

/** For calls that need nobody's permission, such as a check-in. */
export async function send(tx: AssembledTransaction<unknown>): Promise<Sent> {
  // Reading this throws the contract's reason if the call can't succeed.
  void tx.simulationData;
  const operation = tx.built?.operations[0];
  if (operation?.type !== "invokeHostFunction") throw new Error("Not a contract call");
  return submit(
    operation.func.toXdr("base64"),
    (operation.auth ?? []).map((entry) => entry.toXdr("base64")),
  );
}

/** For steps before the deposit: even if they land later, no money has moved. */
export function nothingCharged(error: unknown): unknown {
  return isUnsure(error) ? new ActionError("ONCHAIN_FAILED", String(error)) : error;
}
