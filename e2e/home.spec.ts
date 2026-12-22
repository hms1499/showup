import { expect, test } from "@playwright/test";

const chairs = "[data-audience]:visible [data-seat]";

test("the room has as many chairs as the event has spots", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(chairs)).toHaveCount(50);
  const more = page.getByRole("button", { name: "More spots" });
  // The first press can come before the page listens.
  await expect(async () => {
    await more.click();
    await expect(page.getByText("60 spots", { exact: true })).toBeVisible({ timeout: 500 });
  }).toPass();
  await more.click();
  await expect(page.getByText("70 spots", { exact: true })).toBeVisible();
  await expect(page.locator(chairs)).toHaveCount(70);
  await expect(page.getByRole("main").getByRole("link", { name: "Create event" }).first()).toHaveAttribute("href", "/new?spots=70");

  const fewer = page.getByRole("button", { name: "Fewer spots" });
  for (let i = 0; i < 6; i++) await fewer.click();
  await expect(page.getByText("10 spots", { exact: true })).toBeVisible();
  await expect(fewer).toBeDisabled();
  await page.waitForTimeout(100); // A browser takes the focus away a frame later.
  await expect(fewer).toBeFocused();
});

test("everyone is seated at once when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(chairs)).toHaveCount(50);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation).length)).toBe(0);
});

test("the number of spots carries over, and the room follows the name once it is typed", async ({ page }) => {
  await page.goto("/new?spots=70");
  await expect(page.getByRole("textbox", { name: "Spots" })).toHaveValue("70");
  await expect(page.getByRole("img", { name: "A room with 70 spots" }).locator("[data-seat]")).toHaveCount(70);
  const color = () => page.locator("[data-page-room]").getAttribute("data-page-room");
  expect(await color()).toBe("sky");
  await page.getByLabel("Event name").fill("  Rust meetup ");
  expect(await color()).toBe("sky");
  await page.getByRole("textbox", { name: "Spots" }).fill("12");
  await page.getByRole("textbox", { name: "Spots" }).blur();
  await expect(page.getByRole("img", { name: "A room with 12 spots" })).toBeVisible();
  expect(await color()).toBe("mint");
});

test("a long name in the list of opened events doesn't widen the page", async ({ page }) => {
  const title = "Founders’ breakfast in Kreuzberg with everybody from last year’s meetup";
  await page.addInitScript((title) => localStorage.setItem("showup:recent", JSON.stringify([{ instance: "fast", id: 71, title }])), title);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a link to the site has a picture", async ({ request }) => {
  for (const path of ["/", "/demo"]) {
    const html = await (await request.get(path, { headers: { "user-agent": "Twitterbot/1.0" } })).text();
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image"');
    const image = /<meta property="og:image" content="https?:\/\/[^"/]+([^"]+)"/.exec(html)![1];
    const response = await request.get(image.replaceAll("&amp;", "&"));
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

test("the demo is one press away at every width", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Demo" })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("the story doesn't promise more than a guest gets", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Guests need no app and no card")).toHaveCount(0);
  await expect(page.getByText("Guests need no seed phrase and pay no fees, and their screen lock is the whole account.")).toBeVisible();
});
