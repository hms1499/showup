import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { accountAddress, decodeRecord, encodeRecord } from "./account-record";

const credentialId = "q83vASNFZ4k";
const record = {
  credentialId,
  publicKey: new Uint8Array(65).map((_, i) => i * 3),
  contractId: accountAddress(credentialId),
  createdAt: 0,
  deploymentStatus: "deployed" as const,
  isPrimary: true,
  birthWasmHash: CONFIG.accountWasmHash,
  creationTransactionHash: "ab".repeat(32),
  creationLedger: 6_280_572,
  birthConstructorArgsHash: "0f".repeat(32),
};

describe("account record", () => {
  it("matches an account the passkey SDK made on testnet", () => {
    expect(accountAddress("q9oE4meSdnBFnuDcAdR1gQ8ng71qXpqxrXQbZ8FiaXo")).toBe(
      "CCMXSP2ZYMRU4DCZNTFDRK4VCG55D5D7APRADYKXKFYFSFINFJUT6G4T",
    );
  });

  it("survives a trip through a link", () => {
    const text = encodeRecord({ ...record, createdAt: 5, nickname: "left out" })!;
    expect(text).toMatch(/^[\w.-]{1,260}$/);
    expect(decodeRecord(text)).toEqual(record);
  });

  it("has nothing to share until the account's creation is known", () => {
    expect(encodeRecord({ ...record, creationTransactionHash: undefined })).toBeNull();
  });

  it.each(["", "!!!", "a.b.c.d.e", "a.b", encodeRecord({ ...record, creationTransactionHash: "ab" })!])(
    "refuses %j",
    (text) => expect(decodeRecord(text)).toBeNull(),
  );
});
