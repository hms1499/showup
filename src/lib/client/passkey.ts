import type { AssembledTransaction } from "@stellar/stellar-sdk/contract";
import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit";
import { CONFIG } from "../config";
import { ActionError } from "../errors";
import { decodeRecord, encodeRecord } from "./account-record";
import { claimTestMoney } from "./dollar";
import { nothingCharged, send, type Sent, submit } from "./submit";

const SIXTY_DAYS_MS = 60 * 86_400_000;

let shared: { kit: SmartAccountKit; storage: IndexedDBStorage } | undefined;
let connecting: Promise<unknown> | undefined;

/** Made on first use: the SDK reads the page's address, which a server has none of. */
function open() {
  if (!shared) {
    const storage = new IndexedDBStorage("showup");
    const kit = new SmartAccountKit({
      rpcUrl: CONFIG.rpcUrl,
      networkPassphrase: CONFIG.networkPassphrase,
      accountWasmHash: CONFIG.accountWasmHash,
      webauthnVerifierAddress: CONFIG.webauthnVerifier,
      rpName: "ShowUp",
      sessionExpiryMs: SIXTY_DAYS_MS,
      storage,
    });
    shared = { kit, storage };
  }
  return shared;
}

export function supportsPasskeys(): boolean {
  return typeof PublicKeyCredential !== "undefined";
}

/** Who is signed in on this device. Answers at once and reconnects behind the scenes. */
export async function restore(): Promise<string | null> {
  const session = await open().storage.getSession();
  if (!session || Date.now() > (session.expiresAt ?? Infinity)) return null;
  // `signAndSend` reports a failure here if it still matters by then.
  connect().catch(() => {});
  return session.contractId;
}

/** Whether someone made or opened an account on this device before, signed in or not. */
export async function hasAccount(): Promise<boolean> {
  return (await open().storage.getAll()).some((credential) => credential.deploymentStatus === "deployed");
}

function connect(): Promise<unknown> {
  connecting ??= open().kit.connectWallet().finally(() => (connecting = undefined));
  return connecting;
}

/** Use a passkey this person already has. */
export async function signIn(): Promise<string> {
  try {
    const found = await open().kit.connectWallet({ prompt: true });
    if (found) return found.contractId;
  } catch (error) {
    if (error instanceof Error && /^(Wallet|Indexer)/.test(error.name)) {
      throw new ActionError("SIGN_IN_UNAVAILABLE", error.message);
    }
    throw error;
  }
  throw new ActionError("SIGN_IN_UNAVAILABLE", "No account for this passkey");
}

const ALREADY_EXISTS = /ExistingValue|already exists/i;

/** Make a passkey and its account. The first test money arrives at the same time. */
export async function signUp(): Promise<string> {
  const { kit, storage } = open();
  // A passkey whose account we never heard back about, because the connection dropped.
  const [unfinished] = await kit.credentials.getPending();
  if (unfinished) {
    const { credentialId } = unfinished;
    try {
      return await createAccount({ credentialId, ...(await kit.credentials.deploy(credentialId)) });
    } catch (error) {
      if (!ALREADY_EXISTS.test(String(error))) throw error;
    }
    // It was created after all. The SDK may still be unable to verify it.
    const found = await kit.connectWallet({ credentialId }).catch(() => null);
    if (found) return found.contractId;
    // Nobody ever used that account, so starting afresh loses nothing.
    await storage.delete(credentialId);
  }
  return createAccount(
    await kit.createWallet("ShowUp", "ShowUp", {
      autoSubmit: false,
      // Without a discoverable passkey nobody could sign in on another device.
      authenticatorSelection: { residentKey: "required" },
    }),
  );
}

async function createAccount({ credentialId, contractId, relayerPayload }: {
  credentialId: string;
  contractId: string;
  relayerPayload?: { func: string; auth: string[] };
}): Promise<string> {
  const { kit, storage } = open();
  if (!relayerPayload) throw new Error("The passkey SDK returned no account to create");
  const [created] = await Promise.allSettled([
    submit(relayerPayload.func, relayerPayload.auth),
    claimTestMoney(contractId),
  ]);
  if (created.status === "rejected") throw nothingCharged(created.reason);
  await storage.update(credentialId, {
    deploymentStatus: "deployed",
    creationTransactionHash: created.value.hash,
    creationLedger: created.value.ledger,
  });
  await kit.connectWallet({ credentialId });
  return contractId;
}

export async function signOut(): Promise<void> {
  await open().kit.disconnect();
}

/** For a link that signs someone in on another device without the directory. */
export async function accountRecord(): Promise<string | null> {
  const { kit, storage } = open();
  const credential = kit.credentialId && (await storage.get(kit.credentialId));
  return credential ? encodeRecord(credential) : null;
}

export async function adoptAccountRecord(text: string): Promise<void> {
  const record = decodeRecord(text);
  const { storage } = open();
  if (record && !(await storage.get(record.credentialId))) await storage.save(record);
}

/** One passkey prompt, then the fee service sends it. */
export async function signAndSend(tx: AssembledTransaction<unknown>): Promise<Sent> {
  const { kit } = open();
  if (!kit.isConnected) await connect();
  if (!kit.isConnected) throw new ActionError("NOT_SIGNED_IN", "No session");
  // Reading this throws the contract's reason, before bothering anyone for a passkey.
  void tx.simulationData;
  return send(await kit.sign(tx));
}
