import { type BrowserContext, type CDPSession, expect, type Locator, type Page, test as base } from "@playwright/test";
import { createDoorKey, type DoorKey } from "../src/lib/door";
import { call, createEvent, fundAccount, newKey, showup, u32, who, withUsdc } from "../scripts/testnet.mjs";

export interface Person {
  page: Page;
  context: BrowserContext;
  cdp: CDPSession;
  authenticatorId: string;
}
type Key = Awaited<ReturnType<typeof newKey>>;
export interface MadeEvent {
  id: number;
  path: string;
  organizer: Key;
  door: DoorKey;
  startsAt: number;
}
interface EventOptions {
  capacity?: number;
  title?: string;
  place?: string;
  instance?: "live" | "fast";
  startsIn?: number;
  length?: number;
}

export const test = base.extend<{
  /** Someone with their own browser and their own passkey. */
  person: () => Promise<Person>;
  /** An event made by a script, so a test can start from the link. */
  makeEvent: (options?: EventOptions) => Promise<MadeEvent>;
}>({
  person: async ({ browser, contextOptions }, provide) => {
    const contexts: BrowserContext[] = [];
    await provide(async () => {
      const context = await browser.newContext(contextOptions);
      contexts.push(context);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("WebAuthn.enable");
      const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
        options: {
          protocol: "ctap2", transport: "internal", hasResidentKey: true,
          hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
        },
      });
      return { page, context, cdp, authenticatorId };
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
  makeEvent: async ({}, provide) => {
    await provide(async ({ capacity = 4, title = "Test night", place = "Testnet", instance = "fast", startsIn = 600, length = 600 } = {}) => {
      const organizer = await newKey();
      const door = createDoorKey();
      const startsAt = Math.floor(Date.now() / 1000) + startsIn;
      const id = await createEvent(organizer, showup[instance], Buffer.from(door.publicKey), {
        capacity, title, place, starts_at: startsAt, ends_at: startsAt + length,
      });
      return { id, path: `/e/${instance}/${id}`, organizer, door, startsAt };
    });
  },
});

/** A guest without a browser. */
export async function scriptedGuest(event: MadeEvent, instance: "live" | "fast" = "fast"): Promise<Key> {
  const guest = await withUsdc(50_000_000n);
  await call(guest, showup[instance], "reserve", u32(event.id), who(guest));
  return guest;
}

export async function cancelEvent(event: MadeEvent, instance: "live" | "fast" = "fast") {
  await call(event.organizer, showup[instance], "cancel_event", u32(event.id));
}

/** The passkey account this browser signed in to. */
export function accountOf(page: Page): Promise<string> {
  return page.evaluate(() => new Promise<string>((resolve) => {
    const open = indexedDB.open("showup");
    open.onsuccess = () => {
      const read = open.result.transaction("session").objectStore("session").getAll();
      read.onsuccess = () => resolve(read.result[0].contractId);
    };
  }));
}

/** Shows the app as this account sees it. It can look at everything but sign nothing. */
export async function actAs(page: Page, account: string) {
  await page.goto("/events");
  await expect(page.getByRole("button", { name: "Create an account" })).toBeVisible();
  await page.evaluate((contractId) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("showup");
    open.onsuccess = () => {
      const write = open.result.transaction("session", "readwrite");
      write.objectStore("session").put({ id: "current", contractId, credentialId: "", connectedAt: Date.now(), expiresAt: Date.now() + 3_600_000 });
      write.oncomplete = () => resolve();
      write.onerror = () => reject(write.error);
    };
  }), account);
}

/** Sends USDC to the account the page asks to be funded, as its owner would from a wallet. */
export async function topUp(page: Page, units = 50_000_000n, ready: string | RegExp = /^Save my spot/) {
  await expect(page.getByRole("heading", { name: "Add USDC to your ShowUp account" })).toBeVisible({ timeout: 60_000 });
  await fundAccount(await accountOf(page), units);
  await expect(page.getByRole("button", { name: ready })).toBeEnabled({ timeout: 60_000 });
}

export async function saveSpot(page: Page, path: string) {
  await page.goto(path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await save.click();
  await topUp(page);
  await save.click();
  await expect(page.getByText("$5 deposit held")).toBeVisible();
}

/** On a phone the list sits behind a button, and opens by itself when there is no camera. */
export async function openList(page: Page) {
  const search = page.getByLabel("Find a spot number, or paste a ticket");
  await expect(async () => {
    if (!(await search.isVisible())) await page.getByRole("button", { name: "Guest list" }).click({ timeout: 1_000 });
    await expect(search).toBeVisible({ timeout: 1_000 });
  }).toPass();
  return search;
}

export { expect };

/** A time from now as the form holds it, on the next five minutes. The test browser is in Berlin, and so is the form's zone. */
export function inputTime(offsetHours: number): string {
  const step = 5 * 60_000;
  const at = new Date(Math.ceil((Date.now() + offsetHours * 3_600_000) / step) * step);
  return at.toLocaleString("sv-SE", { timeZone: "Europe/Berlin" }).slice(0, 16).replace(" ", "T");
}

/** Picks a date, an hour and a minute, as in "2027-01-20T18:30". */
export async function pickTime(form: Page | Locator, label: "Starts" | "Ends", local: string) {
  const [date, time] = local.split("T");
  const [hour, minute] = time.split(":");
  await form.getByLabel(label, { exact: true }).fill(date);
  await form.getByLabel(`${label}, hour`).selectOption(hour);
  await form.getByLabel(`${label}, minute`).selectOption(minute);
}
