import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import deployments from "../deployments.json" with { type: "json" };
import { doorLink } from "../src/lib/client/door-store";
import { expect, saveSpot, scriptedGuest, test, topUp } from "./fixtures";

/** No axe violations, and nothing wider than the screen at any of our widths. */
async function inspect(page: Page, name: string) {
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    // A button that has just been enabled is still changing color.
    await page.waitForFunction(() => !document.getAnimations().some((a) => a instanceof CSSTransition));
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`), `${name} at ${width}`).toEqual([]);
    // Not innerWidth: a phone zooms out to fit what is too wide, and innerWidth grows with it.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(wide, `${name} is too wide at ${width}`).toBeLessThanOrEqual(width);
  }
}

test("pages anyone can open", async ({ page }) => {
  const pages: [string, string | RegExp][] = [
    ["/", "Two chairs stayed empty."],
    ["/new", "What guests will see"],
    ["/demo", "Create an account"],
    ["/design", "Design system"],
    ["/events", "Sign in to see your spots and the events you’ve created."],
    [`/e/fast/${deployments.finishedDemo}`, "This event is over."],
    ["/e/nope/1", "We can’t find this event"],
  ];
  await page.setViewportSize({ width: 1280, height: 860 });
  // The home page's sections wait to scroll into view. This way all of it is there to be judged.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, text] of pages) {
    await page.goto(path);
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
    await inspect(page, path);
  }
  await page.goto("/new");
  await page.getByRole("button", { name: "Review event" }).click();
  await expect(page.getByText("Give the event a name.")).toBeVisible();
  await inspect(page, "/new with errors");
  await page.getByLabel("Event name").fill("Founders’ breakfast");
  await page.getByLabel("Place").fill("Kreuzberg");
  await page.getByRole("button", { name: "Review event" }).click();
  await expect(page.getByText("Nothing can be changed after this.")).toBeVisible();
  await inspect(page, "/new, the review");
});

test("a ticket and the door", async ({ person, makeEvent }) => {
  const [guest, door, event] = await Promise.all([
    person(), person(), makeEvent({ capacity: 200, title: "Donaudampfschifffahrtsgesellschaftskapitänsabend", place: `https://example.com/${"x".repeat(90)}` }),
  ]);
  await guest.page.goto(event.path);
  await expect(guest.page.getByRole("button", { name: /^Save my spot/ })).toBeEnabled();
  await inspect(guest.page, "an open event");
  await saveSpot(guest.page, event.path);
  await inspect(guest.page, "a ticket");
  await scriptedGuest(event);
  await door.page.goto(doorLink("", "fast", event.id, event.door));
  await expect(door.page.getByText("0 of 2 arrived")).toBeVisible();
  await inspect(door.page, "the door");
});

test("twice the text size still fits a phone", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent({ capacity: 24, title: "Founders’ breakfast" })]);
  await saveSpot(page, event.path);
  for (const path of ["/", "/new", "/demo", event.path]) {
    await page.goto(path);
    await page.setViewportSize({ width: 390, height: 664 });
    if (path === event.path) await expect(page.getByRole("heading", { name: "Spot 1 is yours" })).toBeVisible();
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    const cut = await page.evaluate(() => [...document.querySelectorAll("a, button, h1:not(.sr-only), h2")]
      .filter((el) => el.checkVisibility() && !el.closest("[inert]")
        // The home page's steps pass by sideways, so there the next ones wait past the edge. None may be wider than the screen.
        && (el.scrollWidth > el.clientWidth + 1 || (el.closest("[data-story] ul") ? el.getBoundingClientRect().width : el.getBoundingClientRect().right) > 390))
      .map((el) => el.textContent));
    expect(cut, path).toEqual([]);
  }
});

test("a Vietnamese name in a small room", async ({ page, makeEvent }) => {
  const event = await makeEvent({ capacity: 12, title: "Đêm nhạc ở Quận 3, gặp gỡ những người bạn mới", place: "12 Lê Quý Đôn" });
  await page.goto(event.path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Đêm nhạc ở Quận 3, gặp gỡ những người bạn mới");
  await inspect(page, "a Vietnamese event");
});

test("save a spot with the keyboard alone", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await expect(save).toBeEnabled();
  for (let i = 0; i < 10 && !(await save.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  // Empty for now, but a screen reader has to know about it to read what comes.
  const spot = page.getByRole("region", { name: "Your spot" });
  await expect(spot.getByRole("status")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(spot.getByRole("status")).toContainText("Follow your device’s prompt");
  await expect(spot.getByRole("button", { name: "Saving your spot" })).toBeFocused();
  await topUp(page);
  await save.press("Enter");
  await expect(page.getByText("$5 deposit held")).toBeVisible();
  await expect(spot).toBeFocused();

  // The question takes the keyboard, so pressing Enter twice gives nothing up.
  const giveUp = page.getByRole("button", { name: "Give up my spot" });
  await giveUp.press("Enter");
  await expect(page.getByText(/^Give up spot 1\?/)).toBeFocused();
  await page.keyboard.press("Enter");
  const keep = page.getByRole("button", { name: "Keep my spot" });
  await expect(keep).toBeEnabled(); // The ledger can show the spot before saving it has finished.
  await keep.press("Enter");
  await expect(giveUp).toBeFocused();
  await giveUp.press("Enter");
  await giveUp.press("Enter");
  await expect(page.getByText("You gave up your spot.")).toBeVisible();
  await expect(spot).toBeFocused();
  // Signing out swaps the button's words, and the keyboard stays on it.
  await page.getByRole("button", { name: "Sign out" }).press("Enter");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
});
