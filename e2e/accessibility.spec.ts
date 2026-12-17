import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import deployments from "../deployments.json" with { type: "json" };
import { doorLink } from "../src/lib/client/door-store";
import { expect, saveSpot, scriptedGuest, test } from "./fixtures";

/** No axe violations, and nothing wider than the screen at any of our widths. */
async function inspect(page: Page, name: string) {
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    // A button that has just been enabled is still changing color.
    await page.waitForFunction(() => !document.getAnimations().some((a) => a instanceof CSSTransition));
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`), `${name} at ${width}`).toEqual([]);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra, `${name} is too wide at ${width}`).toBeLessThanOrEqual(0);
  }
}

test("pages anyone can open", async ({ page }) => {
  const pages: [string, string | RegExp][] = [
    ["/", "Create an event"],
    ["/new", "What guests will see"],
    ["/demo", "Start the demo"],
    ["/design", "Design system"],
    [`/e/fast/${deployments.finishedDemo}`, "This event is over."],
    ["/e/nope/1", "We can’t find this event"],
  ];
  await page.setViewportSize({ width: 1280, height: 860 });
  for (const [path, text] of pages) {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible();
    await inspect(page, path);
  }
  await page.goto("/new");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("Give the event a name.")).toBeVisible();
  await inspect(page, "/new with errors");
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
  await page.keyboard.press("Enter");
  await expect(page.getByText("$5 deposit held")).toBeVisible();
});
