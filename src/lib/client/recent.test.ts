import { beforeEach, expect, it, vi } from "vitest";
import { forgetRecent, recentEvents, rememberEvent } from "./recent";

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
});

const entry = (id: number, title = `Event ${id}`) => ({ instance: "live" as const, id, title });

it("keeps the newest ten, once each", () => {
  for (let id = 1; id <= 12; id++) rememberEvent(entry(id));
  rememberEvent(entry(5, "New name"));
  const ids = recentEvents().map((e) => e.id);
  expect(ids).toEqual([5, 12, 11, 10, 9, 8, 7, 6, 4, 3]);
  expect(recentEvents()[0].title).toBe("New name");
});

it("forgets everything", () => {
  rememberEvent(entry(1));
  forgetRecent();
  expect(recentEvents()).toEqual([]);
});

it("starts over when storage is damaged or blocked", () => {
  localStorage.setItem("showup:recent", "{");
  expect(recentEvents()).toEqual([]);
  vi.stubGlobal("localStorage", { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } });
  expect(recentEvents()).toEqual([]);
  expect(() => rememberEvent(entry(1))).not.toThrow();
  expect(forgetRecent).not.toThrow();
});
