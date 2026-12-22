import {
  ChannelsClient,
  type ChannelsTransactionResponse,
  PluginExecutionError,
  PluginTransportError,
} from "@openzeppelin/relayer-plugin-channels";
import { Address, hash, Keypair, xdr } from "@stellar/stellar-sdk";
import { CONFIG } from "@/lib/config";
import { payFromFriendbot } from "./payer";
import { RelayRejected } from "./rejected";

export { RelayRejected };

/** Door work gets its own allowance: a whole venue often shares one address. */
type Group = "door" | "general";

const SHOWUP_FUNCTIONS: Record<string, Group> = {
  create_event: "general",
  reserve: "general",
  cancel_reservation: "general",
  set_door_key: "general",
  cancel_event: "general",
  settle: "general",
  check_in: "door",
  refund: "door",
};
const MAX_AUTH_ENTRIES = 8;

/** The passkey SDK's shared, public, sign-only deployer. It holds no funds. */
export const ACCOUNT_DEPLOYER = Keypair.fromRawEd25519Seed(
  hash(new TextEncoder().encode("openzeppelin-smart-account-kit")),
).publicKey();

/** Only this project's own calls, and new accounts running the approved code. */
export function checkSubmission(body: unknown): { func: string; auth: string[]; group: Group } {
  const { func, auth } = (body ?? {}) as { func?: unknown; auth?: unknown };
  if (
    typeof func !== "string" ||
    !Array.isArray(auth) ||
    auth.length > MAX_AUTH_ENTRIES ||
    !auth.every((entry) => typeof entry === "string")
  ) {
    throw new RelayRejected("Send a func and up to 8 auth entries", 400, "BAD_REQUEST");
  }
  let decoded: xdr.HostFunction;
  try {
    decoded = xdr.HostFunction.fromXdr(func, "base64");
  } catch {
    throw new RelayRejected("func is not valid XDR", 400, "BAD_REQUEST");
  }
  const group = groupOf(decoded);
  if (!group) throw new RelayRejected("This call is not sponsored", 403, "NOT_SPONSORED");
  return { func, auth, group };
}

function groupOf(func: xdr.HostFunction): Group | undefined {
  if (func.type === "hostFunctionTypeInvokeContract") {
    const { contractAddress, functionName } = func.invokeContract;
    const contract = Address.fromScAddress(contractAddress).toString();
    const name = functionName.toString();
    if (contract === CONFIG.usdc.contract) {
      // Only out of a passkey account: those are contracts, people's own wallets are not.
      const [from] = func.invokeContract.args;
      const fromContract = from?.type === "scvAddress" && from.address.type === "scAddressTypeContract";
      return name === "transfer" && fromContract ? "general" : undefined;
    }
    const isOurs = Object.values(CONFIG.showup).includes(contract);
    return isOurs && Object.hasOwn(SHOWUP_FUNCTIONS, name) ? SHOWUP_FUNCTIONS[name] : undefined;
  }
  if (func.type === "hostFunctionTypeCreateContractV2") {
    const { executable, contractIdPreimage: preimage } = func.createContractV2;
    const approved =
      executable.type === "contractExecutableWasm" &&
      Buffer.from(executable.wasmHash.toBytes()).toString("hex") === CONFIG.accountWasmHash &&
      preimage.type === "contractIdPreimageFromAddress" &&
      Address.fromScAddress(preimage.fromAddress.address).toString() ===
        ACCOUNT_DEPLOYER;
    return approved ? "general" : undefined;
  }
}

const MINUTE_MS = 60_000;

/** Allow `limit` calls per key in each one-minute window. */
// shortcut: counts per server instance; the Vercel Firewall rule is the real limit
export function createLimiter(limit: number, clock: () => number = Date.now) {
  let windowStart = clock();
  let counts = new Map<string, number>();
  return (key: string): boolean => {
    if (clock() - windowStart >= MINUTE_MS) {
      windowStart = clock();
      counts = new Map();
    }
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    return count <= limit;
  };
}

type Send = (request: { func: string; auth: string[] }) => Promise<ChannelsTransactionResponse>;

const MAX_ATTEMPTS = 4;
/** Refusals that come before anything is sent, so someone else can safely send it. */
const NOT_SENT = new Set(["FEE_LIMIT_EXCEEDED", "POOL_CAPACITY", "FEE_SERVICE_UNAVAILABLE"]);
/** There was never a connection. A timeout or a dropped one may hide a success. */
const NO_CONNECTION = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED"]);

function neverSent(error: unknown): boolean {
  if (error instanceof PluginTransportError) return NO_CONNECTION.has(error.errorDetails?.code);
  // A key that is wrong or withdrawn is refused without a code.
  if (error instanceof PluginExecutionError && error.message === "Unauthorized") return true;
  return NOT_SENT.has(errorCode(error) ?? "");
}

/**
 * Submit through the fee service, or through the backup if the service won't
 * pay right now.
 *
 * A failure on-chain is sent again. It happens when someone else's transaction
 * changed what ours depended on, such as the next event number when several
 * people create events at once. A failed attempt does not use up the signature. Any other error may hide a success, so it is not resent.
 */
export async function submit(
  func: string,
  auth: string[],
  send: Send = throughChannels,
  backup: Send = payFromFriendbot,
): Promise<ChannelsTransactionResponse> {
  try {
    return await persist(send, { func, auth });
  } catch (error) {
    if (!neverSent(error)) throw error;
    console.warn("relay: fee service refused, paying from Friendbot:", errorCode(error) ?? errorText(error));
    return persist(backup, { func, auth });
  }
}

async function persist(send: Send, request: Parameters<Send>[0]) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await send(request);
    } catch (error) {
      if (errorCode(error) !== "ONCHAIN_FAILED" || attempt === MAX_ATTEMPTS) throw error;
    }
  }
}

const throughChannels: Send = async (request) => {
  const apiKey = process.env.CHANNELS_API_KEY;
  if (!apiKey) {
    throw new RelayRejected("Fee service unavailable", 503, "FEE_SERVICE_UNAVAILABLE");
  }
  const client = new ChannelsClient({
    baseUrl: "https://channels.openzeppelin.com/testnet",
    apiKey,
  });
  return client.submitSorobanTransaction(request);
};

export function errorCode(error: unknown): string | undefined {
  if (error instanceof RelayRejected) return error.code;
  if (error instanceof PluginExecutionError) return error.errorDetails?.code;
}

/** The contract's own reason if there is one. The service's message is only "Simulation failed". */
export function errorText(error: unknown): string {
  const reason = error instanceof PluginExecutionError && error.errorDetails?.details?.error;
  if (typeof reason === "string") return reason;
  return error instanceof Error ? error.message : "Could not submit";
}
