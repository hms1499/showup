import { scValToNative } from "@stellar/stellar-sdk";
import { expect, it } from "vitest";
import { CONFIG, contractIdFor } from "@/lib/config";
import { Client } from "./showup/client";

const client = new Client({
  contractId: contractIdFor("live"),
  rpcUrl: CONFIG.rpcUrl,
  networkPassphrase: CONFIG.networkPassphrase,
});
const bytes = (length: number) => Uint8Array.from({ length }, (_, i) => 255 - i);
const someone = contractIdFor("fast");

it("keeps door keys and signatures byte for byte", () => {
  const [, , signature] = client.spec.funcArgsToScVals("check_in", {
    event_id: 3,
    attendee: someone,
    signature: bytes(64),
  });
  expect(Uint8Array.from(scValToNative(signature))).toEqual(bytes(64));

  const [, key] = client.spec.funcArgsToScVals("set_door_key", {
    event_id: 3,
    door_key: bytes(32),
  });
  expect(Uint8Array.from(scValToNative(key))).toEqual(bytes(32));
});
