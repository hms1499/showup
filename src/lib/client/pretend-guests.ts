import { Keypair } from "@stellar/stellar-sdk";
import { basicNodeSigner } from "@stellar/stellar-sdk/contract";
import { Client as Showup } from "@/bindings/showup/client";
import { Client as Dollar } from "@/bindings/test-dollar/client";
import { CONFIG, contractIdFor } from "../config";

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
export async function addPretendGuests(eventId: number): Promise<{ address: string; spot: number }[]> {
  const guests = await Promise.all([pretendGuest(eventId), pretendGuest(eventId)]);
  const addresses = [...pretendGuests(eventId), ...guests.map((guest) => guest.address)];
  localStorage.setItem(slot(eventId), JSON.stringify(addresses));
  return guests;
}

async function pretendGuest(eventId: number) {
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
  const dollar = new Dollar({ ...options, contractId: CONFIG.testDollar });
  const showup = new Showup({ ...options, contractId: contractIdFor("fast") });
  await (await dollar.faucet({ to: address })).signAndSend();
  const reserved = await (await showup.reserve({ event_id: eventId, attendee: address })).signAndSend();
  return { address, spot: reserved.result.unwrap() };
}
