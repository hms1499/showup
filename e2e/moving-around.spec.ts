import deployments from "../deployments.json" with { type: "json" };
import { expect, saveSpot, test } from "./fixtures";

// Next keeps the last pages in the document, hidden. They must not reach the one on screen.
test("pages keep their own header and color after following links", async ({ page }) => {
  const visible = page.locator("main:visible");
  const floor = () => page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--room-floor").trim());
  const belowHeader = async () => {
    const header = (await page.locator("header").first().boundingBox())!;
    const title = (await visible.getByRole("heading", { level: 1 }).boundingBox())!;
    return title.y - (header.y + header.height);
  };
  await page.goto(`/e/fast/${deployments.finishedDemo}`);
  await expect(visible.getByRole("heading", { level: 1 })).toHaveText("Finished demo night");
  expect(await floor()).toBe("#bfe3cf");

  await page.getByRole("banner").getByRole("link", { name: "ShowUp" }).click();
  await expect(visible.getByRole("heading", { level: 1 })).toHaveText(/^Guests put down/);
  expect(await floor()).toBe("#a9d5f2");

  await visible.getByRole("link", { name: "Try the demo" }).click();
  await expect(visible.getByRole("heading", { level: 1 })).toHaveText("See a whole event in five minutes");
  await page.evaluate(() => scrollTo(0, 0));
  expect(await belowHeader()).toBeGreaterThanOrEqual(0);
  expect(await floor()).toBe("#a9d5f2");
});

test("a half-filled form survives a look at another page", async ({ page }) => {
  await page.goto("/new?spots=70");
  const spots = page.getByRole("textbox", { name: "Spots" });
  await expect(spots).toHaveValue("70");
  await page.getByLabel("Event name").fill("Half done");
  await spots.fill("80");
  await page.getByRole("contentinfo").getByRole("link", { name: "Demo" }).click();
  await expect(page.locator("main:visible").getByRole("heading", { level: 1 })).toHaveText(/five minutes/);
  await page.goBack();
  await expect(page.getByLabel("Event name")).toHaveValue("Half done");
  await expect(spots).toHaveValue("80");
});

test("a new link to the form closes a review left open", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("Event name").fill("Left open");
  await page.getByLabel("Place").fill("Kreuzberg");
  await page.getByRole("button", { name: "Review event" }).click();
  await expect(page.getByText("Nothing can be changed after this.")).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: "ShowUp" }).click();
  await page.getByRole("main").getByRole("link", { name: "Create event" }).first().click();
  // The review would still show, and create, the spots from before.
  await expect(page.getByRole("textbox", { name: "Spots" })).toHaveValue("50");
  await expect(page.getByText("Nothing can be changed after this.")).toHaveCount(0);
});

test("the ticket is on screen once the spot is saved", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  // Safari on iPhone doesn't hold the page still when something above it moves away.
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => (document.documentElement.style.overflowAnchor = "none")));
  await saveSpot(page, event.path);
  await expect(page.getByRole("heading", { name: "Spot 1 is yours" })).toBeInViewport();
});
