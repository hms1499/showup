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
