import { Keypair, Operation, rpc, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import { CONFIG } from "@/lib/config";
import { RelayRejected } from "./rejected";

const server = new rpc.Server(CONFIG.rpcUrl);
const MAX_BID = "10000"; // 0.001 test XLM to get into a busy ledger

/** Throwaway accounts with nothing of value, each sending one call at a time. */
const idle: Keypair[] = [];

async function newPayer(): Promise<Keypair> {
  const payer = Keypair.random();
  const response = await fetch(`https://friendbot.stellar.org?addr=${payer.publicKey()}`);
  if (!response.ok) {
    throw new RelayRejected("Fee service unavailable", 503, "FEE_SERVICE_UNAVAILABLE");
  }
  return payer;
}

/**
 * Pay the network fee with free testnet funds. The backup for when the fee
 * service won't: everyone who uses the app shares its one budget.
 */
export async function payFromFriendbot({ func, auth }: { func: string; auth: string[] }) {
  const payer = idle.pop() ?? (await newPayer());
  const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), {
    fee: MAX_BID,
    networkPassphrase: CONFIG.networkPassphrase,
  })
    .addOperation(
      Operation.invokeHostFunction({
        func: xdr.HostFunction.fromXdr(func, "base64"),
        auth: auth.map((entry) => xdr.SorobanAuthorizationEntry.fromXdr(entry, "base64")),
      }),
    )
    .setTimeout(60)
    .build();

  const simulation = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simulation)) {
    idle.push(payer);
    throw new RelayRejected(simulation.error, 400, "SIMULATION_FAILED");
  }
  const ready = rpc.assembleTransaction(tx, simulation).build();
  ready.sign(payer);
  const { status, hash } = await server.sendTransaction(ready);
  if (status !== "PENDING") {
    throw new RelayRejected(`The network answered ${status}`, 502, "ONCHAIN_FAILED");
  }
  // A payer whose transaction is still out there is never used again.
  const result = await server.pollTransaction(hash, { attempts: 40 });
  if (result.status === "NOT_FOUND") {
    throw new RelayRejected("It may still go through", 504, "WAIT_TIMEOUT");
  }
  idle.push(payer);
  if (result.status === "FAILED") {
    throw new RelayRejected("Transaction failed on-chain", 502, "ONCHAIN_FAILED");
  }
  return { transactionId: hash, hash, status: "confirmed" };
}
