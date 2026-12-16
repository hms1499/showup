import { describe, expect, it } from "vitest";
import { decodeTicket, encodeTicket, type Ticket } from "./ticket";

const ATTENDEE = "CD26RHN7TNAAYT7ZNLHMYKJ5BYKMJAR5OFKAUYPVOQ7HDYZIOQD3ZDLR";
const ticket: Ticket = { instance: "live", eventId: 12, attendee: ATTENDEE };

describe("tickets", () => {
  it("reads as documented", () => {
    expect(encodeTicket({ ...ticket, nickname: "Ben" })).toBe(`showup:1:live:12:${ATTENDEE}:Ben`);
  });

  it.each([ticket, { ...ticket, instance: "fast" as const, nickname: "Zoë 🎉:a" }])(
    "survives a round trip",
    (t) => expect(decodeTicket(encodeTicket(t))).toEqual(t),
  );

  it.each([
    ["a web address", "https://example.com/e/live/12"],
    ["another version", `showup:2:live:12:${ATTENDEE}`],
    ["an unknown instance", `showup:1:main:12:${ATTENDEE}`],
    ["a bad address", `showup:1:live:12:${ATTENDEE.slice(0, -1)}A`],
    ["a bad event number", `showup:1:live:-1:${ATTENDEE}`],
    ["an event number that can't exist", `showup:1:live:4294967296:${ATTENDEE}`],
    ["nothing", ""],
  ])("refuses %s", (_, text) => expect(decodeTicket(text)).toBeNull());

  it("cuts a nickname that would flood the door screen", () => {
    expect(decodeTicket(`showup:1:live:12:${ATTENDEE}:${"x".repeat(500)}`)?.nickname).toHaveLength(40);
  });
});
