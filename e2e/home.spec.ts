import { expect, type Locator, type Page, test } from "@playwright/test";

const amounts = (page: Page) => page.getByRole("group", { name: "Where the deposits are" });
const step = (page: Page, title: string) => page.getByRole("heading", { name: title });
const toMiddle = (heading: Locator) => heading.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

for (const motion of ["no-preference", "reduce"] as const) {
  test(`the room and the amounts follow the story, motion ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto("/");
    await expect(page.getByRole("main").getByRole("link", { name: "Create event" }).first()).toHaveAttribute("href", "/new");
    await expect(amounts(page)).toHaveText("Held$10Back to guests$95To the fund$0To you$0");
    await expect(page.locator('[data-story] [data-seat="here"]')).toHaveCount(18);

    await toMiddle(step(page, "You share one link."));
    await expect(amounts(page)).toHaveText("Held$0Back to guests$0To the fund$0To you$0");
    await expect(page.locator('[data-story] [data-seat="free"]')).toHaveCount(25);
    await toMiddle(step(page, "Two chairs stayed empty."));
    await expect(amounts(page)).toHaveText("Held$0Back to guests$95To the fund$10To you$0");
    await expect(amounts(page)).toBeInViewport();
  });
}

test("the room matches the step on screen after a look at another page", async ({ page }) => {
  await page.goto("/");
  await toMiddle(step(page, "A guest puts down $5 and gets spot 19."));
  await expect(amounts(page)).toHaveText("Held$105Back to guests$0To the fund$0To you$0");
  await page.getByRole("contentinfo").getByRole("link", { name: "Demo" }).click();
  await expect(page.getByRole("heading", { name: "See a whole event in five minutes" })).toBeVisible();
  await page.goBack();
  await toMiddle(step(page, "You scan the ticket, and the $5 goes back."));
  await expect(amounts(page)).toHaveText("Held$10Back to guests$95To the fund$0To you$0");
});

test("the room follows a small scroll back", async ({ page }) => {
  await page.goto("/");
  // The next step has just reached the line that decides which step is read.
  await step(page, "A guest puts down $5 and gets spot 19.").evaluate((el) =>
    scrollBy({ top: el.closest("li")!.getBoundingClientRect().top - innerHeight * 0.605, behavior: "instant" }));
  await expect(amounts(page)).toHaveText("Held$105Back to guests$0To the fund$0To you$0");
  await page.evaluate(() => scrollBy({ top: -30, behavior: "instant" }));
  await expect(amounts(page)).toHaveText("Held$0Back to guests$0To the fund$0To you$0");
});

for (const [name, width, height, text] of [["large text", 390, 664, "200%"], ["a small window", 320, 256, "100%"]] as const) {
  test(`the room leaves space for the steps with ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.addStyleTag({ content: `html { font-size: ${text} }` });
    const words = page.getByText("If plans change, the guest can give the spot up");
    await expect(async () => {
      expect(await words.evaluate((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const { left, top } = el.getBoundingClientRect();
        return document.elementFromPoint(left + 4, Math.max(top, 0) + 4) === el;
      })).toBe(true);
    }).toPass({ timeout: 5_000 });
  });
}

test("the headline keeps its three lines", async ({ page }) => {
  await page.goto("/");
  for (const width of [390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const lines = await page.getByRole("heading", { level: 1 }).evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines, `at ${width}`).toBe(3);
  }
});

test("the number of spots carries over, and the room follows the number once it is typed", async ({ page }) => {
  await page.goto("/new?spots=70");
  await expect(page.getByRole("textbox", { name: "Spots" })).toHaveValue("70");
  await expect(page.getByRole("img", { name: "A room with 70 spots" }).locator("[data-seat]")).toHaveCount(70);
  await page.getByLabel("Event name").fill("  Rust meetup ");
  await page.getByRole("textbox", { name: "Spots" }).fill("12");
  await page.getByRole("textbox", { name: "Spots" }).blur();
  await expect(page.getByRole("img", { name: "A room with 12 spots" })).toBeVisible();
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

test("the demo is offered on the page, not in the header", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("link", { name: "Try the demo" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Demo" })).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("the story doesn't promise more than a guest gets", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Guests need no app and no card")).toHaveCount(0);
  await expect(page.getByText("Guests need no seed phrase and pay no fees, and their screen lock is the whole account.")).toBeVisible();
});

test("the three screens show whole, and the keyboard stops there only when they scroll", async ({ page }) => {
  await page.goto("/");
  const list = page.getByRole("list", { name: "Three screens of ShowUp" });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(list, `at ${width}`).toHaveJSProperty("tabIndex", width < 1024 ? 0 : -1);
    const hidden = await list.locator("[inert]").evaluateAll((screens) => screens.map((el) => el.scrollHeight - el.clientHeight));
    expect(hidden, `at ${width}`).toEqual([0, 0, 0]);
  }
});
