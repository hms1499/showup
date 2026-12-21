import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { createDoorKey, doorKeyFromSecret, doorMessage, returningLabel, signDoor } from "./door";

// What door_message returned from the live testnet contract on 16 December 2026.
const CONTRACT = "CDAA5UEDS24HSHA3IAXQ24SKBJ4YKG7KD4Q3H5NABY6HZZZTMWNJZMJ6";
const FROM_CHAIN = [
  {
    eventId: 0,
    attendee: "CD26RHN7TNAAYT7ZNLHMYKJ5BYKMJAR5OFKAUYPVOQ7HDYZIOQD3ZDLR",
    hex: "53686f77557020646f6f72207631cee0302d59844d32bdca915c8203dd44b33fbb7edc19051ea37abedf28ecd4720000001200000001c00ed08396b8791c1b402f0d724a0a79851bea1f21b3f5a00e3c7ce733659a9c000000000000001200000001f5e89dbf9b400c4ff96acecc293d0e14c4823d71540a61f5743e71e3287407bc",
  },
  {
    eventId: 258,
    attendee: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    hex: "53686f77557020646f6f72207631cee0302d59844d32bdca915c8203dd44b33fbb7edc19051ea37abedf28ecd4720000001200000001c00ed08396b8791c1b402f0d724a0a79851bea1f21b3f5a00e3c7ce733659a9c000001020000001200000000000000000000000000000000000000000000000000000000000000000000000000000000",
  },
];

describe("doorMessage", () => {
  it.each(FROM_CHAIN)("matches the contract for event $eventId", ({ eventId, attendee, hex }) => {
    expect(Buffer.from(doorMessage(CONTRACT, eventId, attendee)).toString("hex")).toBe(hex);
  });
});

describe("signDoor", () => {
  const { attendee } = FROM_CHAIN[0];

  it("makes a 64-byte signature that only fits its own event", () => {
    const key = createDoorKey();
    const signature = signDoor(key, CONTRACT, 1, attendee);
    const check = (eventId: number) =>
      Keypair.fromSecret(key.secret).verify(doorMessage(CONTRACT, eventId, attendee), signature);
    expect(signature).toHaveLength(64);
    expect(check(1)).toBe(true);
    expect(check(2)).toBe(false);
  });
});

describe("doorKeyFromSecret", () => {
  it("rebuilds the same key, and gives null for nonsense", () => {
    const key = createDoorKey();
    expect(doorKeyFromSecret(key.secret)).toEqual(key);
    expect(doorKeyFromSecret("nope")).toBeNull();
  });
});

it("counts the deposits on their way back, and says nothing at zero", () => {
  expect(returningLabel(0)).toBe("");
  expect(returningLabel(1)).toBe("Returning 1 deposit");
  expect(returningLabel(3)).toBe("Returning 3 deposits");
});
