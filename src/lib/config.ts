import deployments from "../../deployments.json";

/** "live" has real-world timings; "fast" squeezes a whole event into minutes. */
export type Instance = "live" | "fast";

export const CONFIG = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  testDollar: deployments.testDollar,
  showup: deployments.showup,
  accountWasmHash: deployments.accountWasmHash,
  webauthnVerifier: deployments.webauthnVerifier,
} as const;

export function contractIdFor(instance: Instance): string {
  return CONFIG.showup[instance];
}

/** Reads `/e/[instance]/[id]`-style addresses. Null if they can't name an event. */
export function parseEventPath(instance: string, id: string): { instance: Instance; id: number } | null {
  const valid = (instance === "live" || instance === "fast") && /^\d{1,9}$/.test(id);
  return valid ? { instance: instance as Instance, id: Number(id) } : null;
}
