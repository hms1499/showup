import { expect, type Page, test } from "@playwright/test";

const amounts = (page: Page) => page.getByRole("group", { name: "Where the deposits are" });
const step = (page: Page, title: string) => page.getByRole("button", { name: title });
const ENTRANCE = "Held$10Back to guests$95To the fund$0To you$0";
/** The room on screen: a phone and a computer each hide the other's. */
const chairs = (page: Page, state: string) => page.locator(`[data-story] [data-seat="${state}"]`).filter({ visible: true });

for (const motion of ["no-preference", "reduce"] as const) {
  test(`the room and the amounts follow the pressed step, motion ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto("/");
    await expect(page.getByRole("main").getByRole("link", { name: "Create event" }).first()).toHaveAttribute("href", "/new");
    await expect(amounts(page)).toHaveText(ENTRANCE);
    await expect(chairs(page, "here")).toHaveCount(18);
    await expect(step(page, "You scan the ticket, and the $5 goes back.")).toHaveAttribute("aria-pressed", "true");

    for (const [title, money, state, count] of [
      ["You share one link.", "Held$0Back to guests$0To the fund$0To you$0", "free", 25],
      ["A guest puts down $5 and gets spot 19.", "Held$105Back to guests$0To the fund$0To you$0", "taken", 20],
      ["Two chairs stayed empty.", "Held$0Back to guests$95To the fund$10To you$0", "taken", 2],
    ] as const) {
      await step(page, title).click();
      await expect(amounts(page)).toHaveText(money);
      await expect(chairs(page, state)).toHaveCount(count);
      await expect(step(page, title)).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator('[data-story] [aria-pressed="true"]')).toHaveCount(1);
    }
  });
}

test("a press during the opening wins, and the step is kept after a look at another page", async ({ page }) => {
  await page.goto("/");
  await expect(amounts(page)).toHaveText(/^Held\$105/); // The opening has reached its second step.
  await step(page, "Two chairs stayed empty.").click();
  await page.waitForTimeout(2_500);
  const after = "Held$0Back to guests$95To the fund$10To you$0";
  expect(await amounts(page).textContent()).toBe(after);
  await page.getByRole("main").getByRole("link", { name: "Try the demo" }).click();
  await expect(page.getByRole("heading", { name: "See a whole event in five minutes" })).toBeVisible();
  await page.goBack();
  await expect(amounts(page)).toBeVisible();
  await page.waitForTimeout(3_500);
  expect(await amounts(page).textContent()).toBe(after);
});

test("on a phone the room, the amounts and the pressed step are on screen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");
  await expect(amounts(page)).toHaveText(ENTRANCE);
  for (const title of ["A guest puts down $5 and gets spot 19.", "Two chairs stayed empty."]) {
    await step(page, title).click();
    const own = page.locator("[data-story] li").filter({ hasText: title });
    // Only up and down: the step itself has to come to the middle.
    await own.evaluate((el) => scrollBy({ top: el.getBoundingClientRect().bottom - innerHeight, behavior: "instant" }));
    await expect(own).toBeInViewport({ ratio: 0.99 });
    await expect(amounts(page)).toBeInViewport({ ratio: 1 });
    const room = (await page.locator("[data-story] svg").filter({ visible: true }).first().boundingBox())!;
    const header = (await page.getByRole("banner").boundingBox())!;
    expect(room.y).toBeGreaterThanOrEqual(header.y + header.height);
  }
});

for (const [name, width, height, text] of [["large text", 390, 664, "200%"], ["a small window", 320, 256, "100%"]] as const) {
  test(`nothing covers the steps with ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.addStyleTag({ content: `html { font-size: ${text} }` });
    await step(page, "A guest puts down $5 and gets spot 19.").click();
    const words = page.getByText("If plans change, the guest can give the spot up");
    await expect(async () => {
      expect(await words.evaluate((el) => {
        el.scrollIntoView({ block: "end", inline: "center", behavior: "instant" });
        const { left, bottom } = el.getBoundingClientRect();
        // The step's press area lies over its text.
        return document.elementFromPoint(left + 4, bottom - 8)?.closest("li") === el.closest("li");
      })).toBe(true);
    }).toPass({ timeout: 5_000 });
  });
}

test("the headline keeps its lines", async ({ page }) => {
  await page.goto("/");
  for (const [width, count] of [[390, 3], [1024, 2], [1440, 2]]) {
    await page.setViewportSize({ width, height: 800 });
    const lines = await page.getByRole("heading", { level: 1 }).evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines, `at ${width}`).toBe(count);
  }
});

test("the header stays and the footer is dark on the home page only", async ({ page }) => {
  const footer = page.getByRole("contentinfo");
  const toEnd = () => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await page.goto("/");
  await toEnd();
  await expect(page.getByRole("banner")).toBeInViewport({ ratio: 1 });
  await expect(footer).toHaveCSS("background-color", "rgb(19, 27, 43)");
  // Icons alone, so their names are all that says where they lead.
  await expect(footer.getByRole("link")).toHaveCount(2);
  await expect(footer.getByRole("link", { name: "Source code on GitHub" })).toHaveAttribute("href", "https://github.com/hms1499/showup");
  await expect(footer.getByRole("link", { name: "Public record on stellar.expert" })).toHaveAttribute("href", /\/contract\/C[A-Z2-7]{55}$/);
  await page.getByRole("main").getByRole("link", { name: "Create event" }).last().click();
  await expect(page.getByLabel("Event name")).toBeVisible();
  await expect(footer).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await toEnd();
  await expect(page.getByRole("banner")).not.toBeInViewport();
  await page.goBack();
  await expect(footer).toHaveCSS("background-color", "rgb(19, 27, 43)");
});

test("the row of chairs and the name in the footer stay inside the page's edges", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const past = await page.locator("[data-chairs] svg, [data-wordmark]").filter({ visible: true }).evaluateAll((all) => all.filter((el) => {
      const nav = document.querySelector("footer .page")!;
      const { paddingLeft, paddingRight } = getComputedStyle(nav);
      const edge = nav.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      // The letters have a little air on their left, which the name is moved by.
      const air = el.matches("[data-wordmark]") ? parseFloat(getComputedStyle(el).fontSize) * 0.05 : 1;
      return box.left < edge.left + parseFloat(paddingLeft) - air || box.right > edge.right - parseFloat(paddingRight) + 1;
    }).length);
    expect(past, `at ${width}`).toBe(0);
  }
});

test("the spots and the deposit picked on the home page carry over", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "Spots" }).getByRole("button", { name: "60" }).click();
  await page.getByRole("group", { name: "Deposit" }).getByRole("button", { name: "$10" }).click();
  await expect(page.getByRole("img", { name: "A full room with 60 spots" }).locator("[data-seat]")).toHaveCount(60);
  await expect(page.getByText("$600 held when the room is full").first()).toBeVisible();
  await page.getByRole("link", { name: "Create an event with 60 spots at $10" }).click();
  await expect(page.getByRole("textbox", { name: "Spots" })).toHaveValue("60");
  await expect(page.getByLabel("Deposit in dollars")).toHaveValue("10");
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

test("events someone looked at are under Your events, not on the home page", async ({ page }) => {
  const title = "Founders’ breakfast in Kreuzberg with everybody from last year’s meetup";
  const at = (iso: string) => Date.parse(iso) / 1000;
  await page.addInitScript((list) => localStorage.setItem("showup:recent", JSON.stringify(list)), [
    { instance: "live", id: 7, title: "Rust meetup", place: "Online", timezone: "UTC", startsAt: at("2026-12-01T18:00Z"), endsAt: at("2026-12-01T21:00Z") },
    { instance: "live", id: 8, title, place: "https://meet.example.com/" + "x".repeat(90), timezone: "UTC", startsAt: at("2099-01-20T18:00Z"), endsAt: at("2099-01-20T21:00Z") },
    // As saved by the app before it kept the date.
    { instance: "fast", id: 71, title: "Demo night" },
  ]);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  await page.goto("/events");
  const rows = page.getByRole("list", { name: "Events you looked at" }).getByRole("link");
  // What is over comes last.
  await expect(rows).toHaveText([/^20 Jan.*18:00 UTC/, /^Demo night.*Demo$/, /^1 Dec.*Rust meetup.*Over$/]);
  await expect(rows.first()).toHaveAttribute("href", "/e/live/8");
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
