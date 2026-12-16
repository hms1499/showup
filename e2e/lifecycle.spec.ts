import { doorLink } from "../src/lib/client/door-store";
import { ask, showup, testDollar, u32, who } from "../scripts/testnet.mjs";
import { expect, saveSpot, scriptedGuest, test } from "./fixtures";

const DOLLAR = 10_000_000n;

test("one gives up, one shows up, one stays away, and a stranger closes the event", async ({ person, makeEvent }) => {
  test.setTimeout(600_000);
  const [quitter, guest, door, stranger] = await Promise.all([person(), person(), person(), person()]);
  const { funds } = await ask(showup.fast, "get_config");
  const fundBefore: bigint = await ask(testDollar, "balance", funds[0].address);
  // Accounts first, so the event's clock is spent on the event.
  const event = await makeEvent({ startsIn: 150, length: 30 });
  const [, , absent] = await Promise.all([
    saveSpot(quitter.page, event.path),
    saveSpot(guest.page, event.path),
    scriptedGuest(event),
  ]);

  await quitter.page.getByRole("button", { name: "Give up my spot" }).click();
  await quitter.page.getByRole("button", { name: "Give up my spot" }).click();
  await expect(quitter.page.getByText("You gave up your spot.")).toBeVisible();

  const heading = await guest.page.getByRole("heading", { name: /^Spot \d/ }).textContent();
  const spot = /\d+/.exec(heading!)![0];
  await door.page.goto(doorLink("", "fast", event.id, event.door));
  const list = door.page.getByRole("button", { name: "Guest list" });
  await expect(door.page.getByText("0 of 2 arrived")).toBeVisible();
  if (await list.isVisible()) await list.click();
  await door.page.getByRole("button", { name: `Check in spot ${spot}` }).click();
  await expect(guest.page.getByText("You’re checked in.")).toBeVisible();

  // Nobody is signed in here: closing an event needs no account.
  await stranger.page.goto(event.path);
  const close = stranger.page.getByRole("button", { name: "Close this event" });
  await expect(close).toBeEnabled({ timeout: 300_000 });
  await expect(stranger.page.getByText(/sends their \$5 to Demo Community Fund/)).toBeVisible();
  await close.click();
  await expect(stranger.page.getByRole("heading", { name: "Close this event" })).toHaveCount(0);

  const after = await ask(showup.fast, "get_event", u32(event.id));
  expect(after).toMatchObject({ settled: true, held: 0, checked_in: 1 });
  expect(await ask(testDollar, "balance", who(absent))).toBe(95n * DOLLAR);
  // Another run may pay the same fund at the same time, so at least.
  expect((await ask(testDollar, "balance", funds[0].address)) - fundBefore).toBeGreaterThanOrEqual(5n * DOLLAR);
  for (const { page } of [quitter, guest]) {
    await expect(page.getByText("$5 returned")).toBeVisible();
    const me = await page.evaluate(() => new Promise<string>((resolve) => {
      const open = indexedDB.open("showup");
      open.onsuccess = () => {
        const read = open.result.transaction("session").objectStore("session").getAll();
        read.onsuccess = () => resolve(read.result[0].contractId);
      };
    }));
    expect(await ask(testDollar, "balance", me)).toBe(100n * DOLLAR);
  }
});
