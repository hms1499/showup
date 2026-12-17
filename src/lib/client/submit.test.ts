import { beforeEach, describe, expect, it, vi } from "vitest";
import { isUnsure } from "../errors";
import { createSubmit } from "./submit";

const fetchStub = vi.fn();
const poll = vi.fn();
const submit = createSubmit({ pollTransaction: poll });
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchStub.mockReset());
  poll.mockReset().mockResolvedValue({ status: "SUCCESS", ledger: 9, returnValue: "value" });
});

const failure = () => submit("f", ["a"]).then(() => { throw new Error("resolved"); }, (e) => e);

describe("submit", () => {
  it("posts the call and returns what the ledger recorded", async () => {
    fetchStub.mockResolvedValue(answer(200, { success: true, data: { hash: "h" } }));
    expect(await submit("f", ["a"])).toEqual({ hash: "h", ledger: 9, returnValue: "value" });
    expect(fetchStub.mock.calls[0][0]).toBe("/api/relay");
    expect(JSON.parse(fetchStub.mock.calls[0][1].body)).toEqual({ func: "f", auth: ["a"] });
  });

  it("passes on a refusal, which is certain", async () => {
    fetchStub.mockResolvedValue(answer(403, { success: false, error: "no", data: { code: "NOT_SPONSORED" } }));
    const error = await failure();
    expect(error).toMatchObject({ code: "NOT_SPONSORED", message: "no" });
    expect(isUnsure(error)).toBe(false);
  });

  it("knows the firewall's plain-text refusal sent nothing", async () => {
    fetchStub.mockResolvedValue(new Response("Too Many Requests", { status: 429 }));
    expect(await failure()).toMatchObject({ code: "RATE_LIMITED" });
  });

  it("is sure about a failure on the ledger", async () => {
    fetchStub.mockResolvedValue(answer(200, { success: true, data: { hash: "h" } }));
    poll.mockResolvedValue({ status: "FAILED" });
    expect(await failure()).toMatchObject({ code: "ONCHAIN_FAILED" });
  });

  it.each([
    ["the connection drops", () => fetchStub.mockRejectedValue(new TypeError("Failed to fetch"))],
    ["the server answers with a web page", () => fetchStub.mockResolvedValue(new Response("<h1>504", { status: 504 }))],
    ["an error has no code", () => fetchStub.mockResolvedValue(answer(502, { success: false, error: "?", data: {} }))],
    ["the fee service gave up waiting", () =>
      fetchStub.mockResolvedValue(answer(502, { success: false, error: "?", data: { code: "WAIT_TIMEOUT" } }))],
    ["the ledger can't be read afterwards", () => {
      fetchStub.mockResolvedValue(answer(200, { success: true, data: { hash: "h" } }));
      poll.mockRejectedValue(new Error("rpc down"));
    }],
    ["the ledger hasn't seen it", () => {
      fetchStub.mockResolvedValue(answer(200, { success: true, data: { hash: "h" } }));
      poll.mockResolvedValue({ status: "NOT_FOUND" });
    }],
  ])("is unsure when %s", async (_, arrange) => {
    arrange();
    expect(isUnsure(await failure())).toBe(true);
  });
});
