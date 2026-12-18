import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDoorKey } from "../door";
import { doorLink, loadDoorKey, loadOwed, saveDoorKey, saveOwed, takeDoorKeyFromLink } from "./door-store";

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
  });
});

describe("door keys on this device", () => {
  it("finds the key the contract knows", () => {
    const key = createDoorKey();
    saveDoorKey(key);
    expect(loadDoorKey(key.publicKey)).toEqual(key);
  });

  it("has nothing for a missing key, or once the contract has a new one", () => {
    expect(loadDoorKey(createDoorKey().publicKey)).toBeNull();
    saveDoorKey(createDoorKey());
    expect(loadDoorKey(createDoorKey().publicKey)).toBeNull();
  });
});

describe("door links", () => {
  it("keep the secret after the #, where no server sees it", () => {
    const key = createDoorKey();
    const link = new URL(doorLink("https://showup.test", "live", 12, key));
    expect(link.origin + link.pathname + link.search).toBe("https://showup.test/door/live/12");
    expect(link.hash).toContain(key.secret);
  });

  it("save the key when opened, and take it out of the address bar", () => {
    const key = createDoorKey();
    const link = new URL(doorLink("https://showup.test", "live", 12, key));
    const replaceState = vi.fn();
    takeDoorKeyFromLink(link, { replaceState, state: "kept" });
    expect(loadDoorKey(key.publicKey)).toEqual(key);
    expect(replaceState).toHaveBeenCalledExactlyOnceWith("kept", "", "/door/live/12");
  });

  it("leave other addresses alone", () => {
    const replaceState = vi.fn();
    takeDoorKeyFromLink(new URL("https://showup.test/door/live/12"), { replaceState, state: null });
    expect(replaceState).not.toHaveBeenCalled();
  });
});

describe("guests still owed a deposit", () => {
  const ben = { address: "G1", spot: 7 };

  it("are kept for each event", () => {
    saveOwed("live", 12, [ben]);
    expect(loadOwed("live", 12)).toEqual([ben]);
    expect(loadOwed("fast", 12)).toEqual([]);
    saveOwed("live", 12, []);
    expect(loadOwed("live", 12)).toEqual([]);
  });

  it("never stop the door when the browser blocks storage", () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => saveOwed("live", 12, [ben])).not.toThrow();
    expect(loadOwed("live", 12)).toEqual([]);
  });
});
