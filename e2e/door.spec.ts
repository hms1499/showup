import type { Page } from "@playwright/test";
import { call, showup, u32, who } from "../scripts/testnet.mjs";
import { doorLink } from "../src/lib/client/door-store";
import { createDoorKey } from "../src/lib/door";
import { encodeTicket } from "../src/lib/ticket";
import { expect, inputTime, type MadeEvent, openList, pickTime, saveSpot, scriptedGuest, test } from "./fixtures";

const WAIT = 30_000; // a list check-in waits the 4 second undo, then the ledger, which can be slow on testnet

const linkFor = (event: MadeEvent) => doorLink("", "fast", event.id, event.door);
const ticketFor = (event: MadeEvent, key: { publicKey(): string }, nickname?: string) =>
  encodeTicket({ instance: "fast", eventId: event.id, attendee: key.publicKey(), nickname });

async function paste(page: Page, text: string) {
  const search = await openList(page);
  await search.fill(text);
  await search.press("Enter");
}

test("check in from the guest list, and the guest's ticket updates", async ({ person, makeEvent }) => {
  const [guest, helper, event] = await Promise.all([person(), person(), makeEvent()]);
  await saveSpot(guest.page, event.path);
  await helper.page.goto(linkFor(event));
  await openList(helper.page);
  expect(helper.page.url()).not.toContain("#");
  await expect(helper.page.getByText("You’re checking people in with the organizer’s link.", { exact: true })).toBeVisible();
  await helper.page.getByRole("button", { name: "Check in spot 1" }).click();
  await expect(helper.page.getByText("Checking in spot 1")).toBeVisible();
  await expect(helper.page.getByText("1 of 1 arrived")).toBeVisible({ timeout: WAIT });
  await expect(helper.page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toBeVisible();
  await expect(guest.page.getByText("You’re checked in. Thanks for showing up.")).toBeVisible();
  await expect(guest.page.getByRole("heading", { name: "$5 returned to you" })).toBeVisible();
  await expect(guest.page.locator('[data-seat="arrived"]')).toHaveCount(1);
});

test("three tickets in quick succession, one needing a second try", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  const guests = [await scriptedGuest(event), await scriptedGuest(event), await scriptedGuest(event)];
  let blocked = "";
  await page.route("**/api/relay", (route) =>
    blocked && Buffer.from(JSON.parse(route.request().postData()!).func, "base64").includes(Buffer.from(blocked, "hex"))
      ? route.fulfill({ status: 429, json: { success: false, error: "x", data: { code: "RATE_LIMITED" } } })
      : route.continue());
  blocked = Buffer.from(guests[2].rawPublicKey()).toString("hex");
  await page.goto(linkFor(event));
  for (const [i, name] of ["Ana", "Ben", "Zoë 🎉"].entries()) {
    await paste(page, ticketFor(event, guests[i], name));
    await expect(page.getByText(`${name} is here`)).toBeVisible({ timeout: 5_000 });
  }
  await expect(page.getByText("3 of 3 arrived")).toBeVisible();
  await expect(page.getByText("Returning 3 deposits")).toBeVisible({ timeout: 1_000 });
  await expect(page.getByText(/^Returning \d+ deposits?$/)).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toHaveCount(2);
  blocked = "";
  await page.getByRole("button", { name: "Try spot 3 again" }).click();
  await expect(page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toHaveCount(3);
});

test("the door goes on without a network, and a reload forgets nobody", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  const guests = [await scriptedGuest(event), await scriptedGuest(event)];
  const door = page.getByRole("region", { name: "At the door" });
  await page.goto(linkFor(event));
  await expect(page.getByText("0 of 2 arrived")).toBeVisible();
  const services = ["https://soroban-testnet.stellar.org/**", "**/api/relay"];
  for (const url of services) await page.route(url, (route) => route.abort());
  for (const [i, name] of ["Ana", "Ben"].entries()) {
    await paste(page, ticketFor(event, guests[i], name));
    await expect(page.getByText(`${name} is here`)).toBeVisible({ timeout: 5_000 });
  }
  // Ana's card has made way for Ben's, so her deposit needs words of its own.
  await expect(door.getByText("2 deposits aren’t back yet: spots 1, 2.")).toBeVisible();

  page.on("dialog", (dialog) => dialog.accept());
  for (const url of services) await page.unroute(url);
  await page.reload();
  await expect(page.getByText("2 of 2 arrived")).toBeVisible();
  await openList(page);
  await expect(page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toHaveCount(2);
  await expect(door.getByText(/back yet/)).toHaveCount(0);
});

test("a camera that was refused gets another try", async ({ page, makeEvent }, info) => {
  const event = await makeEvent();
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    media.enumerateDevices = async () => [{ kind: "videoinput", deviceId: "1", label: "Back", groupId: "" } as MediaDeviceInfo];
    media.getUserMedia = async () => {
      if (!("allowed" in window)) throw new DOMException("", "NotAllowedError");
      return document.createElement("canvas").captureStream();
    };
  });
  const scan = page.getByRole("button", { name: info.project.name === "phone" ? "Scan" : "Scan with this computer’s camera", exact: true });
  const camera = page.getByLabel("Camera", { exact: true });
  await page.goto(linkFor(event));
  if (info.project.name === "desktop") await scan.click();
  await expect(page.getByText(/^The camera isn’t available/)).toBeVisible();
  await scan.click();
  await expect(page.getByText(/^The camera isn’t available/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Guest list" })).toBeVisible();

  await page.evaluate(() => Object.assign(window, { allowed: true }));
  await scan.click();
  await expect(camera).toBeVisible();
  await expect(page.getByText(/^The camera isn’t available/)).toHaveCount(0);
});

test("the keyboard stays with the guest who was checked in", async ({ page, makeEvent }) => {
  const event = await makeEvent();
  await scriptedGuest(event);
  await scriptedGuest(event);
  await page.goto(linkFor(event));
  await openList(page);
  // Empty for now, but a screen reader has to know about it to read what comes.
  await expect(page.getByRole("region", { name: "At the door" }).locator("[aria-live=assertive]")).toHaveCSS("display", "block");
  await page.getByRole("button", { name: "Check in spot 1" }).press("Enter");
  await expect(page.getByRole("listitem").filter({ hasText: "Spot 1" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Check in spot 2" })).toBeFocused();
});

test("typing a spot number finds the guest and checks nobody in", async ({ page, makeEvent }) => {
  const event = await makeEvent();
  await scriptedGuest(event);
  await page.goto(linkFor(event));
  const search = await openList(page);
  await search.fill("1");
  await expect(page.getByRole("button", { name: "Find", exact: true })).toBeVisible();
  await search.press("Enter");
  await expect(page.getByRole("button", { name: "Check in spot 1" })).toBeFocused();
  await page.waitForTimeout(4_500);
  await expect(page.getByText("0 of 1 arrived")).toBeVisible();
  await expect(page.getByText("Checking in spot 1")).toHaveCount(0);
});

test("undo within 4 seconds leaves the guest unchecked", async ({ page, makeEvent }) => {
  const event = await makeEvent();
  await scriptedGuest(event);
  await page.goto(linkFor(event));
  const search = await openList(page);
  await page.getByRole("button", { name: "Check in spot 1" }).click();
  // Enter on the number of a guest who is waiting goes to the row, so a second Enter can't undo.
  await search.fill("1");
  await search.press("Enter");
  await expect(page.getByRole("listitem").filter({ hasText: "Spot 1" })).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Check in spot 1" })).toBeFocused();
  await page.waitForTimeout(4_500);
  await expect(page.getByText("0 of 1 arrived")).toBeVisible();
  await expect(page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toHaveCount(0);
});

test("a door link pasted into a tab that is already open works", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await page.goto(`/door/fast/${event.id}`);
  await expect(page.getByRole("heading", { name: "This device can’t check people in" })).toBeVisible();
  await page.evaluate((link) => location.assign(link), linkFor(event));
  await expect(page.getByText("0 of 0 arrived")).toBeVisible();
  expect(page.url()).not.toContain("#");
});

test("tickets that won't do each say why", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  const here = await scriptedGuest(event);
  const gone = await scriptedGuest(event);
  await call(gone, showup.fast, "cancel_reservation", u32(event.id), who(gone));
  await page.goto(linkFor(event));
  await paste(page, ticketFor(event, here));
  await expect(page.getByText(/^Returning \d+ deposits?$/)).toHaveCount(0);
  await paste(page, ticketFor(event, here));
  await expect(page.getByText("Spot 1 is already checked in.")).toBeVisible();
  await paste(page, ticketFor({ ...event, id: event.id + 1 }, here));
  await expect(page.getByText("This ticket is for another event.")).toBeVisible();
  await paste(page, ticketFor(event, gone));
  await expect(page.getByText("This guest gave up their spot.")).toBeVisible();
});

test("a lost door key is replaced, and the old one stops working", async ({ person }) => {
  const organizer = await person();
  const helper = await person();
  const { page } = organizer;
  await page.goto("/new");
  await page.getByLabel("Event name").fill("Lost key");
  await pickTime(page, "Starts", inputTime(1));
  await page.getByLabel("Place").fill("Online");
  await page.getByRole("button", { name: "Review event" }).click();
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page).toHaveURL(/\/e\/live\/\d+$/, { timeout: 90_000 });
  const id = Number(page.url().split("/").pop());
  const [, secret] = await page.evaluate(() =>
    Object.entries(localStorage).find(([name]) => name.startsWith("showup:door:"))!);
  await scriptedGuest({ id } as MadeEvent, "live");

  await helper.page.goto(`/door/live/${id}#key=${secret}`);
  await expect(helper.page.getByText("0 of 1 arrived")).toBeVisible();

  await page.evaluate(() => localStorage.clear());
  await page.getByRole("link", { name: "Check people in" }).click();
  await page.getByRole("button", { name: "Set up this device" }).click();
  await openList(page);
  await page.getByRole("button", { name: "Check in spot 1" }).click();
  await expect(page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toBeVisible({ timeout: WAIT });

  await expect(helper.page.getByRole("heading", { name: "This device can’t check people in" })).toBeVisible();

  // The link got into the wrong hands, and this device still has the key.
  const copy = page.getByRole("button", { name: "Copy a door link for a helper" });
  const keys = () => page.evaluate(() => Object.entries(localStorage).filter(([name]) => name.startsWith("showup:door:")));
  const [[, leaked]] = await keys();
  await helper.page.goto(`/door/live/${id}?again#key=${leaked}`);
  await expect(helper.page.getByText("1 of 1 arrived")).toBeVisible();
  await expect(helper.page.getByRole("button", { name: "Replace the door link" })).toHaveCount(0);
  await page.getByRole("button", { name: "Replace the door link" }).click();
  await page.getByRole("button", { name: "Replace the door link" }).click();
  await expect(helper.page.getByRole("heading", { name: "This device can’t check people in" })).toBeVisible();
  await openList(page);
  await expect(copy).toBeVisible();
});

test("a stranger's key opens nothing", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await page.goto(doorLink("", "fast", event.id, createDoorKey()));
  await expect(page.getByRole("heading", { name: "This device can’t check people in" })).toBeVisible();
});

test("signed out, the page without a key offers Sign in", async ({ page, makeEvent }) => {
  const event = await makeEvent();
  await page.goto(`/door/fast/${event.id}`);
  await expect(page.getByRole("main").getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the event" })).toBeVisible();
});

test("the keyboard stays with the row when the wait ends under Undo", async ({ page, makeEvent }) => {
  const event = await makeEvent();
  await scriptedGuest(event);
  await page.goto(linkFor(event));
  await openList(page);
  await page.getByRole("button", { name: "Check in spot 1" }).press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0, { timeout: 8_000 });
  await expect(page.getByRole("listitem").filter({ hasText: "Spot 1" })).toBeFocused();
});

test("the bar on a phone never covers a guest's button", async ({ page, makeEvent }) => {
  const event = await makeEvent();
  for (let i = 0; i < 4; i++) await scriptedGuest(event);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(linkFor(event));
  const bar = page.getByRole("group", { name: "At the door, show" });
  await bar.getByRole("button", { name: "Guest list" }).click();
  await expect(page.getByLabel("Find a spot number, or paste a ticket")).toBeInViewport({ ratio: 1 });

  // The result stands above the list, and whoever is at the door has to see a refusal.
  await paste(page, "nonsense:1");
  await expect(page.getByText("That isn’t a ShowUp ticket.")).toBeInViewport({ ratio: 1 });

  const last = page.getByRole("button", { name: "Check in spot 4" });
  await last.evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(bar).toBeInViewport({ ratio: 1 });
  const [button, below] = [(await last.boundingBox())!, (await bar.boundingBox())!];
  expect(button.y + button.height).toBeLessThanOrEqual(below.y);

  await bar.getByRole("button", { name: "Scan", exact: true }).click();
  await expect(page.getByRole("region", { name: "At the door" }).getByText("0 of 4 arrived")).toBeInViewport();
});
