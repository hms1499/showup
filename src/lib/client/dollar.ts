import { Client } from "@/bindings/test-dollar/client";
import { CONFIG } from "../config";
import { ActionError } from "../errors";
import { send } from "./submit";

const dollar = new Client({
  contractId: CONFIG.testDollar,
  rpcUrl: CONFIG.rpcUrl,
  networkPassphrase: CONFIG.networkPassphrase,
});

export async function balance(address: string): Promise<bigint> {
  return (await dollar.balance({ account: address })).result;
}

/** 100 test dollars, once a day per account. */
export async function claimTestMoney(address: string): Promise<void> {
  const tx = await dollar.faucet({ to: address });
  if (tx.result.isErr()) throw new ActionError("NO_TEST_MONEY", "Already claimed today");
  await send(tx);
}
