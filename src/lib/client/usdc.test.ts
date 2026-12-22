import { expect, it } from "vitest";
import { tokenError } from "./usdc";

it("tells the asset contract's errors apart from ShowUp's, which share numbers", () => {
  expect(tokenError(new Error("HostError: Error(Contract, #13)"))).toMatchObject({ code: "NO_TRUSTLINE" });
  expect(tokenError(new Error("HostError: Error(Contract, #10)"))).toMatchObject({ code: "NOT_ENOUGH_USDC" });
  const other = new Error("x");
  expect(tokenError(other)).toBe(other);
});
