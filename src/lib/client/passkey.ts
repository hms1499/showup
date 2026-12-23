import type { AssembledTransaction } from "@stellar/stellar-sdk/contract";
import { IndexedDBStorage, SmartAccountKit, type WalletCandidateLookup } from "smart-account-kit";
import { CONFIG } from "../config";
import { ActionError } from "../errors";
import { decodeRecord, encodeRecord } from "./account-record";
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

/** Without this the SDK's own error would read as a lost connection. */
function needPasskeys(): void {
  if (typeof PublicKeyCredential === "undefined") throw new ActionError("NO_PASSKEYS", "No WebAuthn here");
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

/**
 * The directory marks every answer incomplete while any of its data has errors, and the SDK then
 * refuses them all. It also learns how an account was created up to an hour late, so that part
 * comes from the network. Either is only a hint: the SDK works out the address from the passkey,
 * and checks the account's creation and signer on the network. Returns how to undo this.
 */
function acceptIncompleteLookups({ indexer, rpc }: SmartAccountKit): () => void {
  if (!indexer) return () => {};
  const lookup = indexer.lookupWalletCandidates;
  indexer.lookupWalletCandidates = async (credentialId) => {
    const found = await lookup.call(indexer, credentialId);
    let candidates = found.candidates;
    if (candidates.length === 0) {
      const { contracts } = await indexer.lookupByCredentialId(credentialId);
      candidates = await Promise.all(
        contracts.map(async ({ contract_id: contractId, first_seen_ledger: ledger, collision }) => {
          const { events } = await rpc.getEvents({
            startLedger: ledger,
            endLedger: ledger + 1,
            filters: [{ type: "contract", contractIds: [contractId] }],
            limit: 1,
          });
          return {
            contractId,
            collision,
            birthWasmHash: CONFIG.accountWasmHash,
            creationTransactionHash: events[0]?.txHash,
            creationLedger: ledger,
          };
        }),
      );
    }
    return { ...found, candidates, complete: true } as WalletCandidateLookup;
  };
  return () => (indexer.lookupWalletCandidates = lookup);
}

/** Use a passkey this person already has. */
export async function signIn(): Promise<string> {
  needPasskeys();
  const { kit } = open();
  const restoreLookups = acceptIncompleteLookups(kit);
  try {
    const found = await kit.connectWallet({ prompt: true });
    if (found) return found.contractId;
  } catch (error) {
    if (error instanceof Error && /^(Wallet|Indexer)/.test(error.name)) {
      throw new ActionError("SIGN_IN_UNAVAILABLE", error.message);
    }
    // The SDK says this too when the network fails, and has no code for it.
    if (error instanceof Error && error.message.startsWith("Smart account contract not found")) {
      throw new ActionError("NO_ACCOUNT", error.message);
    }
    throw error;
  } finally {
    restoreLookups();
  }
  throw new ActionError("SIGN_IN_UNAVAILABLE", "No account for this passkey");
}

const ALREADY_EXISTS = /ExistingValue|already exists/i;

/** Make a passkey and its account. */
export async function signUp(): Promise<string> {
  needPasskeys();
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
  const asked = Date.now();
  const made = await kit
    .createWallet("ShowUp", "ShowUp", {
      autoSubmit: false,
      // Without a discoverable passkey nobody could sign in on another device.
      authenticatorSelection: { residentKey: "required" },
    })
    .catch(async (error) => {
      // If the passkey was made and only the network failed, go on with it once. Nothing was sent yet.
      const fresh = (await kit.credentials.getPending()).find(({ createdAt }) => createdAt >= asked);
      if (!fresh) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      return { credentialId: fresh.credentialId, ...(await kit.credentials.deploy(fresh.credentialId)) };
    });
  return createAccount(made);
}

async function createAccount({ credentialId, contractId, relayerPayload }: {
  credentialId: string;
  contractId: string;
  relayerPayload?: { func: string; auth: string[] };
}): Promise<string> {
  const { kit, storage } = open();
  if (!relayerPayload) throw new Error("The passkey SDK returned no account to create");
  const created = await submit(relayerPayload.func, relayerPayload.auth).catch((error) => {
    throw nothingCharged(error);
  });
  await storage.update(credentialId, {
    deploymentStatus: "deployed",
    creationTransactionHash: created.hash,
    creationLedger: created.ledger,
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
