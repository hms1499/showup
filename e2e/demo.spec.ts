import deployments from "../deployments.json" with { type: "json" };
import { expect, openList, test, topUp } from "./fixtures";

test("one person runs the whole demo", async ({ person }) => {
  test.setTimeout(600_000);
  const { page } = await person();
  await page.goto("/demo");
  await expect(page.getByRole("button", { name: "Start the demo" })).toHaveCount(0);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Add USDC to your ShowUp account" })).toBeFocused({ timeout: 60_000 });
  await topUp(page, 50_000_000n, "Start the demo");
  await page.getByRole("button", { name: "Start the demo" }).click();
  await expect(page).toHaveURL(/\/e\/fast\/\d+$/, { timeout: 90_000 });
  const guide = page.getByRole("region", { name: "Demo guide" });
  const step = guide.locator('[aria-current="step"]');

  await step.getByRole("button", { name: "Add two pretend guests" }).click();
  await expect(step).toContainText("Save a spot for yourself");
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await expect(step).toContainText("Give it up");
  await page.getByRole("button", { name: "Give up my spot" }).click();
  await page.getByRole("button", { name: "Give up my spot" }).click();
  await expect(page.getByText("You gave up your spot.")).toBeVisible();

  await step.getByRole("link", { name: "Open check-in" }).click();
  await expect(page.getByText("0 of 2 arrived")).toBeVisible();
  await openList(page);
  await expect(page.getByText("Simulated guest")).toHaveCount(2);
  await page.getByRole("button", { name: /^Check in spot/ }).first().click();
  await expect(page.getByRole("list", { name: "Guests" }).getByText("$5 returned")).toBeVisible();
  await page.getByRole("link", { name: "Back to the event" }).click();

  await expect(step).toContainText("Close the event");
  const close = page.getByRole("button", { name: "Close this event" });
  await expect(close).toBeEnabled({ timeout: 300_000 });
  // Nothing closes an event by itself, so the list says that this one waits.
  await page.goto("/events");
  await expect(page.getByRole("list", { name: "Needs you" }).getByText("Needs closing")).toBeVisible();
  // Once, though this person organizes it and had a spot.
  await expect(page.getByRole("link", { name: /Demo night/ })).toHaveCount(1);
  await page.goBack();
  await close.click();
  await expect(guide.getByRole("heading")).toHaveText("That’s the whole life of an event");
  await expect(guide.getByText("Done")).toHaveCount(5);

  // The no-show's deposit has left, and still counts as a spot that was taken.
  await expect(page.getByText("2 of 12", { exact: true })).toBeVisible();
  await page.goto("/events");
  await page.getByRole("button", { name: /^Past/ }).click();
  await expect(page.getByRole("list", { name: /^Past events/ }).getByText("2 of 12 spots taken")).toBeVisible();
  await page.goBack();

  await guide.getByRole("link", { name: "Run the demo again" }).click();
  await expect(page.getByRole("button", { name: "Start the demo" })).toBeEnabled();
});

test("the demo page shows the finished event's room and who came", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "Run one yourself" })).toBeVisible();
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Or look at one that’s finished" }) });
  await expect(card.getByRole("img", { name: /, as it ended$/ })).toBeVisible();
  await expect(card.getByText(/^\d+ guests?: \d+ came, \d+ didn’t$/)).toBeVisible();
  await expect(card.getByRole("link", { name: "Open the finished event" })).toHaveAttribute("href", `/e/fast/${deployments.finishedDemo}`);
  await expect(page.getByText("A guest showed up")).toHaveCount(0);
});
