import { Address, hash, Keypair, StrKey, xdr } from "@stellar/stellar-sdk";
import type { StoredCredential } from "smart-account-kit";
import { CONFIG } from "../config";

/**
 * The public facts a new device needs to recognise an account, small enough for
 * a link or QR code. Nothing here is secret: using the account still takes the
 * passkey. The address isn't included but worked out from the credential ID, so
 * a crafted link can't sign someone in to an account the sender also controls.
 */
export function encodeRecord(credential: StoredCredential): string | null {
  const { creationTransactionHash: tx, birthConstructorArgsHash: args, creationLedger } = credential;
  if (!tx || !args || !creationLedger) return null;
  return [
    credential.credentialId,
    toBase64(credential.publicKey),
    toBase64(fromHex(tx)),
    toBase64(fromHex(args)),
    creationLedger,
  ].join(".");
}

export function decodeRecord(text: string): StoredCredential | null {
  try {
    const [credentialId, publicKey, tx, args, ledger] = text.split(".");
    const record = {
      credentialId,
      publicKey: fromBase64(publicKey),
      contractId: accountAddress(credentialId),
      createdAt: 0,
      deploymentStatus: "deployed" as const,
      isPrimary: true,
      birthWasmHash: CONFIG.accountWasmHash,
      creationTransactionHash: toHex(fromBase64(tx)),
      creationLedger: Number(ledger),
      birthConstructorArgsHash: toHex(fromBase64(args)),
    };
    const complete =
      record.publicKey.length === 65 &&
      record.creationTransactionHash.length === 64 &&
      record.birthConstructorArgsHash.length === 64 &&
      Number.isSafeInteger(record.creationLedger);
    return complete ? record : null;
  } catch {
    return null;
  }
}

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const fromHex = (hex: string) =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
const toBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));

/** The passkey SDK's shared, public, sign-only deployer. It holds no funds. */
const DEPLOYER = Keypair.fromRawEd25519Seed(
  hash(new TextEncoder().encode("openzeppelin-smart-account-kit")),
).publicKey();

/** The address of the account a passkey creates, as the SDK derives it. */
export function accountAddress(credentialId: string): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(CONFIG.networkPassphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: new Address(DEPLOYER).toScAddress(),
          salt: hash(fromBase64(credentialId)),
        }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}
