import { ask, call, showup, u32, usdc, who } from "../scripts/testnet.mjs";
import { actAs, expect, inputTime, pickTime, scriptedGuest, test } from "./fixtures";

test("a preset fills in the deposit, and shows only while it matches", async ({ page }) => {
  await page.goto("/new");
  const deposit = page.getByLabel("Deposit in dollars");
  await expect(page.getByRole("button", { name: "$5", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "$10", exact: true }).click();
  await expect(deposit).toHaveValue("10");
  await expect(page.getByRole("button", { name: "$10", exact: true })).toHaveAttribute("aria-pressed", "true");
  await deposit.fill("7");
  await expect(page.getByRole("group", { name: "Common deposits" }).locator('[aria-pressed="true"]')).toHaveCount(0);
});

test("create an event, share it, cancel it, and everyone is refunded", async ({ person }) => {
  const title = "Rust & <i>coffee</i> 🦀 with everybody from last year";
  const { page, context } = await person();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/new");
  await page.getByRole("button", { name: "Review event" }).click();
  await expect(page.getByText("Give the event a name.")).toBeVisible();
  await expect(page.getByLabel("Event name")).toBeFocused();

  await page.getByLabel("Event name").fill(title);
  await pickTime(page, "Starts", inputTime(48));
  await page.getByLabel("Place").fill("Kreuzberg, Berlin");
  await page.getByRole("textbox", { name: "Spots" }).fill("3");
  await expect(page.getByLabel("Time zone of the event")).toHaveValue("Europe/Berlin");
  await page.getByRole("button", { name: "Review event" }).click();
  // The review comes first, and the keyboard goes along. "Edit" brings back every value.
  await expect(page.getByRole("region", { name: title })).toBeFocused();
  await expect(page.getByText("3 spots", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Guests can save a spot until it starts, .+ CET\.$/)).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Create an event" })).toBeFocused();
  await expect(page.getByLabel("Place")).toHaveValue("Kreuzberg, Berlin");
  await page.getByRole("button", { name: "Review event" }).click();
  await page.getByRole("button", { name: "Create event" }).click();

  await expect(page).toHaveURL(/\/e\/live\/\d+$/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByRole("heading", { name: "You’re the organizer" })).toBeVisible();
  // Organizers need no USDC, so where to send it shows only once they press Save for themselves.
  const funding = page.getByRole("heading", { name: "Add USDC to your ShowUp account" });
  // Sharing comes first: their own spot waits in a fold.
  await expect(page.getByText(/^Share the link\. Guests can save a spot until the event starts, .+ CET\.$/)).toBeVisible();
  await expect(page.getByText(/^Check-in opens .+ CET\.$/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Save my spot/ })).toBeHidden();
  await page.getByText("Save a spot for yourself").click();
  await expect(page.getByRole("button", { name: /^Save my spot/ })).toBeEnabled({ timeout: 30_000 });
  await expect(funding).toHaveCount(0);
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await expect(funding).toBeVisible();
  // The desk that made the event can hand check-in to a phone.
  await page.getByRole("button", { name: "Open check-in on my phone" }).click();
  const qr = page.getByTestId("door-link");
  await expect(qr).toBeFocused();
  const doorUrl = (await qr.getAttribute("data-link"))!;
  expect(new URL(doorUrl).pathname).toBe(`/door/live/${new URL(page.url()).pathname.split("/").pop()}`);
  expect(doorUrl).toContain("#key=");
  const phone = await context.newPage();
  await phone.goto(doorUrl);
  await expect(phone.getByRole("heading", { name: "This device can’t check people in" })).toHaveCount(0);
  await expect(phone.getByRole("region", { name: "At the door" })).toBeVisible();
  await phone.close();
  await page.getByRole("button", { name: "Hide the code" }).press("Enter");
  await expect(page.getByRole("button", { name: "Open check-in on my phone" })).toBeFocused();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());

  const id = Number(page.url().split("/").pop());
  const event = { id } as Parameters<typeof scriptedGuest>[0];
  // The account lists what it organizes, read from the ledger.
  const list = await context.newPage();
  await list.setViewportSize({ width: 390, height: 664 });
  await list.goto("/events");
  await expect(list.getByRole("heading", { name: "Your events" })).toBeVisible();
  await expect(list.getByRole("list", { name: "Upcoming events" }).getByRole("link", { name: /Rust & <i>coffee<\/i> 🦀/ })).toHaveAttribute("href", new URL(page.url()).pathname, { timeout: 60_000 });
  await expect(list.getByText("0 of 3 spots taken")).toBeVisible();
  expect(await list.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const name = list.getByRole("list", { name: "Upcoming events" }).getByText(title, { exact: true });
  expect(await name.evaluate((el) => el.scrollWidth - el.clientWidth), "the whole name shows").toBeLessThanOrEqual(0);
  await list.close();
  const guests = await Promise.all([scriptedGuest(event, "live"), scriptedGuest(event, "live")]);
  await expect(page.getByText("2 of 3", { exact: true })).toBeVisible();
  // Two days ahead the guests can be seen, but not checked in.
  await page.getByRole("link", { name: "See your guests" }).click();
  await expect(page.getByRole("button", { name: "Check in spot 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check in spot 2" })).toBeDisabled();
  await page.getByRole("link", { name: "Back to the event" }).click();

  // The keyboard goes to the question, back to the button, and to what came of it.
  const question = page.getByText(/^Cancel this event\? Everyone gets their \$5 back/);
  await page.getByRole("button", { name: "Cancel event" }).press("Enter");
  await expect(question).toBeFocused();
  await page.getByRole("button", { name: "Keep the event" }).press("Enter");
  await expect(page.getByRole("button", { name: "Cancel event" })).toBeFocused();
  await page.getByRole("button", { name: "Cancel event" }).click();
  await page.getByRole("button", { name: "Cancel the event" }).press("Enter");
  await expect(page.getByText("Event cancelled. Every deposit is back with its guest.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Your event" })).toBeFocused();
  // The deposits are gone, but two spots were taken.
  await expect(page.getByText("2 of 3", { exact: true })).toBeVisible();

  for (const guest of guests) {
    expect(await ask(usdc.contract, "balance", guest.publicKey())).toBe(50_000_000n);
    const reservation = await call(guest, showup.live, "get_reservation", u32(id), who(guest));
    expect(reservation.value.status).toEqual(["Refunded"]);
  }
});

test("a form opened offline works once the network is back", async ({ page }) => {
  await page.route("https://soroban-testnet.stellar.org/**", (route) => route.abort());
  await page.goto("/new");
  const create = page.getByRole("button", { name: "Review event" });
  await create.click();
  await expect(page.getByText("Can’t reach the network. Check your connection and try again.")).toBeVisible();
  await page.unroute("https://soroban-testnet.stellar.org/**");
  await create.click();
  await expect(page.getByText("Give the event a name.")).toBeVisible();
  await expect(page.getByText("Can’t reach the network.")).toHaveCount(0);
});

test("creating twice after a lost answer makes one event", async ({ person }) => {
  const { page } = await person();
  await page.route("**/api/relay", async (route) => {
    const body = route.request().postData()!;
    const func = Buffer.from(JSON.parse(body).func, "base64").toString("latin1");
    if (!func.includes("create_event")) return route.continue();
    void fetch(route.request().url(), { method: "POST", body });
    await route.abort();
  });
  await page.goto("/new");
  await page.getByLabel("Event name").fill("Only once");
  await pickTime(page, "Starts", inputTime(3));
  await page.getByLabel("Place").fill("Online");
  await page.getByRole("button", { name: "Review event" }).click();
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("You won’t get two events")).toBeVisible();
  await expect(page).toHaveURL(/\/e\/live\/\d+$/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Only once");
});

test("a late start says that spots can't be given up, and a night event ends the next day", async ({ page }) => {
  await page.goto("/new");
  await expect(page.getByLabel("Starts", { exact: true })).not.toHaveValue("");
  await pickTime(page, "Starts", `${inputTime(72).slice(0, 10)}T23:55`);
  await expect(page.getByLabel("Ends", { exact: true })).toHaveValue(inputTime(96).slice(0, 10));
  await expect(page.getByLabel("Ends, hour")).toHaveValue("02");
  await expect(page.getByLabel("Ends, minute")).toHaveValue("55");
  await page.getByLabel("Event name").fill("Late night");
  await page.getByLabel("Place").fill("Berlin");
  await page.getByRole("button", { name: "Review event" }).click();
  await expect(page.getByRole("button", { name: "Create event" })).toBeVisible();
  const warning = page.getByText("This starts in less than a day, so guests can’t give up a spot once they’ve saved it.");
  await expect(warning).toHaveCount(0);
  await page.getByRole("button", { name: "Edit" }).click();
  await pickTime(page, "Starts", inputTime(5));
  await page.getByRole("button", { name: "Review event" }).click();
  await expect(warning).toBeVisible();
});

test("a browser without passkeys says so before anyone fills in a form", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "PublicKeyCredential"));
  await page.goto("/new");
  await expect(page.getByText("This browser can’t create an event.")).toBeVisible();
  await expect(page.getByLabel("Event name")).toHaveCount(0);
  await page.goto("/demo");
  await expect(page.getByText("This browser can’t run the demo.")).toBeVisible();
  await page.getByRole("banner").getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("dialog").getByText("This browser can’t open a ShowUp account.")).toBeVisible();
});

test("a second event starts with an empty form", async ({ person }) => {
  const { page } = await person();
  const form = page.locator("main:visible");
  const create = async (name: string) => {
    await form.getByLabel("Event name").fill(name);
    await pickTime(form, "Starts", inputTime(3));
    await form.getByLabel("Place").fill("Online");
    await form.getByRole("button", { name: "Review event" }).click();
    await form.getByRole("button", { name: "Create event" }).click();
    await expect(page).toHaveURL(/\/e\/live\/\d+$/, { timeout: 90_000 });
    await expect(form.getByRole("heading", { level: 1 })).toHaveText(name);
    return page.url();
  };
  await page.goto("/new");
  const first = await create("First");
  // Next kept the form we left, with everything in it.
  await page.getByRole("contentinfo").getByRole("link", { name: "Create event" }).click();
  await expect(form.getByRole("button", { name: "Review event" })).toBeEnabled();
  await expect(form.getByLabel("Event name")).toHaveValue("");
  await expect(form.getByLabel("Time zone of the event")).toHaveValue("Europe/Berlin");
  expect(await create("Second")).not.toBe(first);
});

test("an event nobody came to says so", async ({ page, makeEvent }) => {
  const event = await makeEvent({ startsIn: 75, length: 1 });
  await scriptedGuest(event);
  await page.goto(event.path);
  await expect(page.getByRole("button", { name: "Return the deposit" })).toBeEnabled({ timeout: 200_000 });
  await expect(page.getByText("This event is over. Nobody was checked in, so deposits go back to the guests.")).toBeVisible();
  await expect(page.getByText("This event isn’t happening.")).toHaveCount(0);
});

test("an event that has started says why there is no link to share", async ({ page, makeEvent }) => {
  const event = await makeEvent({ instance: "live", startsIn: 30 });
  await actAs(page, event.organizer.publicKey());
  await page.goto(event.path);
  const card = page.getByRole("region", { name: "Your event" });
  await expect(card.getByLabel("Link for your guests")).toBeVisible();
  await expect(card.getByText(/Sign-ups closed when the event started, so there’s no link to share anymore\./)).toBeVisible();
  await expect(card.getByLabel("Link for your guests")).toHaveCount(0);
  await expect(card.locator('[aria-current="step"]')).toHaveText("2Check in");
  await expect(card.getByRole("link", { name: "Check people in" })).toBeVisible();
  // Your events keeps it apart from what is still to come, and the row says the day.
  await page.goto("/events");
  const now = page.getByRole("list", { name: "Upcoming events" }).getByRole("listitem").filter({ has: page.getByRole("heading", { name: "On now" }) });
  await expect(now.getByRole("link", { name: /Test night/ })).toContainText(/, \d\d:\d\d UTC/);
  await expect(now.getByRole("link", { name: /Test night/ })).toContainText("Happening now");
});
