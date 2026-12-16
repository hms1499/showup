import { Address, hash, Keypair, StrKey, xdr } from "@stellar/stellar-sdk";
import type { StoredCredential } from "smart-account-kit";
import { CONFIG } from "../config";

/**
 * The public facts a new device needs to recognise an account, small enough for
 * a link. Nothing here is secret: using the account still takes the passkey.
 */
const FIELDS = [
  "credentialId", "publicKey", "contractId", "createdAt", "deploymentStatus", "isPrimary",
  "birthWasmHash", "creationTransactionHash", "creationLedger", "birthConstructorArgsHash",
] as const;

export function encodeRecord(credential: StoredCredential): string {
  const kept = Object.fromEntries(FIELDS.map((field) => [field, credential[field]]));
  const json = JSON.stringify({ ...kept, publicKey: [...credential.publicKey] });
  return btoa(json).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/**
 * Null unless the record is complete and names the one account this passkey
 * creates. Otherwise a crafted link could sign someone in to an account that
 * the sender also controls.
 */
export function decodeRecord(text: string): StoredCredential | null {
  try {
    const raw = JSON.parse(atob(text.replaceAll("-", "+").replaceAll("_", "/")));
    if (FIELDS.some((field) => raw[field] === undefined)) return null;
    if (raw.contractId !== accountAddress(raw.credentialId)) return null;
    const kept = Object.fromEntries(FIELDS.map((field) => [field, raw[field]]));
    return { ...kept, publicKey: Uint8Array.from(raw.publicKey) } as StoredCredential;
  } catch {
    return null;
  }
}

/** The passkey SDK's shared, public, sign-only deployer. It holds no funds. */
const DEPLOYER = Keypair.fromRawEd25519Seed(
  hash(new TextEncoder().encode("openzeppelin-smart-account-kit")),
).publicKey();

/** The address of the account a passkey creates, as the SDK derives it. */
export function accountAddress(credentialId: string): string {
  const id = Uint8Array.from(
    atob(credentialId.replaceAll("-", "+").replaceAll("_", "/")),
    (char) => char.charCodeAt(0),
  );
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(CONFIG.networkPassphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: new Address(DEPLOYER).toScAddress(),
          salt: hash(id),
        }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}
