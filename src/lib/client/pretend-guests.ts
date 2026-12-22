import { Keypair, rpc } from "@stellar/stellar-sdk";
import { basicNodeSigner } from "@stellar/stellar-sdk/contract";
import { Client as Showup } from "@/bindings/showup/client";
import { CONFIG, contractIdFor } from "../config";
import { buyUsdc } from "../usdc";

const slot = (eventId: number) => `showup:pretend:${eventId}`;

/** Guests this device made up for a demo event. */
export function pretendGuests(eventId: number): string[] {
  try {
    return JSON.parse(localStorage.getItem(slot(eventId)) ?? "[]");
  } catch {
    return [];
  }
}

/**
 * Two throwaway accounts save a spot at a demo event, so one person can see a
 * guest come and another stay away. They have no passkey, and their keys are
 * forgotten straight away: deposits can only ever go back to them or to the fund.
 */
export async function addPretendGuests(eventId: number, deposit: bigint): Promise<{ address: string; spot: number }[]> {
  const guests = await Promise.all([pretendGuest(eventId, deposit), pretendGuest(eventId, deposit)]);
  const addresses = [...pretendGuests(eventId), ...guests.map((guest) => guest.address)];
  localStorage.setItem(slot(eventId), JSON.stringify(addresses));
  return guests;
}

async function pretendGuest(eventId: number, deposit: bigint) {
  const key = Keypair.random();
  const address = key.publicKey();
  const funded = await fetch(`https://friendbot.stellar.org?addr=${address}`);
  if (!funded.ok) throw new Error(`Friendbot answered ${funded.status}`);

  const options = {
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.networkPassphrase,
    publicKey: address,
    signTransaction: basicNodeSigner(key, CONFIG.networkPassphrase).signTransaction,
  };
  // Simulated, so it buys its USDC with its own Friendbot XLM. Real people bring theirs.
  const server = new rpc.Server(CONFIG.rpcUrl);
  const buy = buyUsdc(await server.getAccount(address), CONFIG.usdc.issuer, deposit, CONFIG.networkPassphrase);
  buy.sign(key);
  const sent = await server.sendTransaction(buy);
  if (sent.status !== "PENDING") throw new Error(`The network answered ${sent.status}`);
  const bought = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (bought.status !== "SUCCESS") throw new Error(`Buying USDC: ${bought.status}`);
  const showup = new Showup({ ...options, contractId: contractIdFor("fast") });
  const reserved = await (await showup.reserve({ event_id: eventId, attendee: address })).signAndSend();
  return { address, spot: reserved.result.unwrap() };
}
