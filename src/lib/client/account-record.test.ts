import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { accountAddress, decodeRecord, encodeRecord } from "./account-record";

const credentialId = "q83vASNFZ4k";
const record = {
  credentialId,
  publicKey: new Uint8Array(65).fill(4),
  contractId: accountAddress(credentialId),
  createdAt: 1,
  deploymentStatus: "deployed" as const,
  isPrimary: true,
  birthWasmHash: "ab",
  creationTransactionHash: "cd",
  creationLedger: 7,
  birthConstructorArgsHash: "ef",
};

describe("account record", () => {
  it("survives a trip through a link", () => {
    const text = encodeRecord({ ...record, nickname: "left out" });
    expect(text).toMatch(/^[\w-]+$/);
    expect(decodeRecord(text)).toEqual(record);
  });

  it("refuses a record that points this passkey at someone else's account", () => {
    const text = encodeRecord({ ...record, contractId: accountAddress("AAAA") });
    expect(decodeRecord(text)).toBeNull();
  });

  it.each(["", "!!!", "e30", Keypair.random().publicKey()])("refuses %j", (text) =>
    expect(decodeRecord(text)).toBeNull(),
  );
});
