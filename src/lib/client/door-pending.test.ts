import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPendingCheckIns } from "./door-pending";

const ben = { address: "GBEN", spot: 1 };
const ana = { address: "GANA", spot: 2 };

describe("createPendingCheckIns", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("commits once after 4 s", () => {
    const commit = vi.fn();
    const pending = createPendingCheckIns(4000, commit);
    pending.start(ben);
    expect(pending.has("GBEN")).toBe(true);
    vi.advanceTimersByTime(3999);
    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(commit).toHaveBeenCalledExactlyOnceWith(ben);
    expect(pending.has("GBEN")).toBe(false);
  });

  it("undo cancels", () => {
    const commit = vi.fn();
    const pending = createPendingCheckIns(4000, commit);
    pending.start(ben);
    pending.undo("GBEN");
    vi.advanceTimersByTime(10_000);
    expect(commit).not.toHaveBeenCalled();
    expect(pending.has("GBEN")).toBe(false);
  });

  it("drop forgets a guest a scan already checked in", () => {
    const commit = vi.fn();
    const pending = createPendingCheckIns(4000, commit);
    pending.start(ben);
    pending.drop("GBEN");
    vi.advanceTimersByTime(10_000);
    expect(commit).not.toHaveBeenCalled();
  });

  it("flush commits everything waiting at once", () => {
    const commit = vi.fn();
    const pending = createPendingCheckIns(4000, commit);
    pending.start(ben);
    pending.start(ana);
    pending.flush();
    expect(commit).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(10_000);
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it("tells listeners when a guest starts and stops waiting", () => {
    const pending = createPendingCheckIns(4000, () => {});
    const listener = vi.fn();
    pending.subscribe(listener);
    pending.start(ben);
    pending.undo("GBEN");
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
