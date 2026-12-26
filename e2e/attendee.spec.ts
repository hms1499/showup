import { readFile } from "node:fs/promises";
import deployments from "../deployments.json" with { type: "json" };
import { ask, fundAccount, newKey, usdc, withUsdc } from "../scripts/testnet.mjs";
import { doorLink } from "../src/lib/client/door-store";
import { accountOf, actAs, cancelEvent, expect, saveSpot, scriptedGuest, test, topUp } from "./fixtures";

test("save a spot, keep the ticket after a reload, give it up", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent({ title: "Zoë’s <b>night</b> 🎉" })]);
  await page.goto(event.path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zoë’s <b>night</b> 🎉");
  await expect(page.getByText(
    "Put down $5 to save your spot. Show up and get it back. If you don’t come, it goes to Demo Community Fund (simulated).",
  )).toBeVisible();
  const steps = page.getByRole("list", { name: "Steps to save your spot" });
  await expect(steps.locator('[aria-current="step"]')).toContainText("Create your account");
  await expect(steps.getByText("Testnet USDC, from your own Stellar wallet.")).toBeVisible();
  await expect(page.getByText("You can save a spot until the event starts.")).toBeVisible();

  await page.getByRole("button", { name: "Save my spot, $5" }).click();
  await topUp(page);
  await page.getByRole("button", { name: "Save my spot, $5" }).click();
  await expect(page.getByText("$5 deposit held")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Spot 1" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Ticket code for spot 1" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("img", { name: "Ticket code for spot 1" })).toBeVisible();
  // The transaction is forgotten by now, so the record is this account's own, not everybody's.
  await expect(page.getByRole("main").getByRole("link", { name: /^Public record on stellar\.expert/ })).toHaveAttribute("href", new RegExp(`/contract/${await accountOf(page)}$`));
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save ticket image" }).click();
  expect((await download).suggestedFilename()).toBe("showup-spot-1.png");

  await page.getByRole("button", { name: "Give up my spot" }).click();
  await page.getByRole("button", { name: "Give up my spot" }).click();
  await expect(page.getByRole("heading", { name: "$5 returned to you" })).toBeVisible();
  await expect(page.getByText("You gave up your spot.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: /^Public record on stellar\.expert/ })).toHaveAttribute("href", /\/tx\/[0-9a-f]{64}$/);
});

test("a dropped connection while making the account doesn't ask for a second passkey", async ({ person, makeEvent }) => {
  const [{ page, cdp, authenticatorId }, event] = await Promise.all([person(), makeEvent()]);
  let dropped = 0;
  // Building the new account is the first thing to read ledger entries.
  await page.route("https://soroban-testnet.stellar.org/**", (route) =>
    route.request().postData()?.includes("getLedgerEntries") && dropped++ === 0 ? route.abort() : route.fallback());
  await page.goto(event.path);
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await expect(page.getByRole("heading", { name: "Add USDC to your ShowUp account" })).toBeVisible();
  expect(dropped).toBeGreaterThan(1);
  expect((await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials).toHaveLength(1);
});

test("signing in with a passkey whose account was never made says so", async ({ person, makeEvent }) => {
  const [{ page, cdp, authenticatorId }, event] = await Promise.all([person(), makeEvent()]);
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await expect(save).toBeEnabled();
  await page.route("https://soroban-testnet.stellar.org/**", (route) => route.abort());
  await save.click();
  await expect(page.getByText("Something went wrong. Check your connection and try again.")).toBeVisible();
  await page.unroute("https://soroban-testnet.stellar.org/**");

  await page.getByRole("banner").getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  const nobody = "We couldn't find an account for this passkey. Try again, or create an account to finish setting it up.";
  await expect(page.getByRole("dialog").getByText(nobody)).toBeVisible();

  // "Your events" has its own button, and answers beside it.
  await page.goto("/events");
  await page.getByRole("main").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByText(nobody)).toBeVisible();

  await page.goto(event.path);
  await save.click();
  await expect(page.getByRole("heading", { name: "Add USDC to your ShowUp account" })).toBeVisible();
  expect((await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials).toHaveLength(1);
});

test("the last spot goes to someone else while I look", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent({ capacity: 1 })]);
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await expect(save).toBeEnabled();
  // Freeze what this tab knows, as if it had been in the background.
  await page.route("https://soroban-testnet.stellar.org/**", (route) => route.abort());
  await scriptedGuest(event);
  await expect(save).toBeVisible();
  await page.unroute("https://soroban-testnet.stellar.org/**");
  await save.click();
  await expect(page.getByText(/Every spot is taken|The last spot was just taken/).first()).toBeVisible();
  await expect(page.getByText("0 of 1 spots left")).toBeVisible();
  await expect(page.getByText("deposit held")).toHaveCount(0);
});

test("the organizer cancels while I look", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await expect(save).toBeEnabled();
  await page.route("https://soroban-testnet.stellar.org/**", (route) => route.abort());
  await cancelEvent(event);
  await page.unroute("https://soroban-testnet.stellar.org/**");
  if (await save.isVisible()) await save.click();
  await expect(page.getByText("The organizer cancelled this event.").first()).toBeVisible();
  await expect(save).toHaveCount(0);
  await expect(page.getByText("deposit held")).toHaveCount(0);
});

test("a lost answer doesn't charge twice", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  let sent = 0;
  await page.route("**/api/relay", async (route) => {
    const body = route.request().postData()!;
    const func = Buffer.from(JSON.parse(body).func, "base64").toString("latin1");
    if (!func.includes("reserve")) return route.continue();
    sent++;
    // The server gets it, but this browser never hears back.
    void fetch(route.request().url(), { method: "POST", body });
    await route.abort();
  });
  await page.goto(event.path);
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await topUp(page);
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await expect(page.getByText("You won’t be charged twice")).toBeVisible();
  await expect(page.getByText("$5 deposit held")).toBeVisible();
  expect(sent).toBe(1);
  await expect(page.getByRole("heading", { name: "Spot 1" })).toBeVisible();
});

test("a lost answer while signing up doesn't lock anyone out", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await page.route("**/api/relay", async (route) => {
    const body = route.request().postData()!;
    // The account gets made, but this browser never hears back.
    await fetch(route.request().url(), { method: "POST", body });
    await route.abort();
  });
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await save.click();
  await expect(page.getByText(/didn't go through/)).toBeVisible();
  await page.unroute("**/api/relay");
  await save.click();
  await topUp(page);
  await save.click();
  await expect(page.getByText("$5 deposit held")).toBeVisible();
});

test("the last spot goes while I confirm", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent({ capacity: 1 })]);
  await page.route("**/api/relay", async (route) => {
    const func = Buffer.from(JSON.parse(route.request().postData()!).func, "base64");
    if (func.includes("reserve")) await scriptedGuest(event);
    await route.continue();
  });
  await page.goto(event.path);
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await topUp(page);
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await expect(page.getByText("The last spot was just taken. Nothing was charged.")).toBeVisible();
  await expect(page.getByText("0 of 1 spots left")).toBeVisible();
});

test("closing the passkey prompt changes nothing", async ({ person, makeEvent }) => {
  const [{ page, cdp, authenticatorId }, event] = await Promise.all([person(), makeEvent()]);
  await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: false });
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await save.click();
  await expect(save).toBeEnabled();
  await expect(page.getByText(/went wrong|didn’t go through/)).toHaveCount(0);
  await expect(page.getByText("The passkey prompt closed, so nothing happened. If you never saw one, open this page in Safari or Chrome.")).toBeVisible();
});

test("a ticket opens on a phone without signing in", async ({ person, makeEvent }, info) => {
  test.skip(info.project.name === "phone", "The link is offered on computers");
  const [first, second, event] = await Promise.all([person(), person(), makeEvent()]);
  await saveSpot(first.page, event.path);
  const link = await first.page.evaluate(async () => location.href);
  await first.page.getByRole("button", { name: "Open on my phone" }).click();
  await expect(first.page.getByText("Scan this with your phone’s camera")).toBeVisible();
  const target = await first.page.getByTestId("phone-link").getAttribute("data-link");
  expect(target).toContain(`${link}#ticket=`);
  await second.page.goto(target!);
  await expect(second.page.getByRole("img", { name: "Ticket code for spot 1" })).toBeVisible();

  // With the same passkey on this device, signing in works even when the directory is down.
  const { credentials } = await first.cdp.send("WebAuthn.getCredentials", { authenticatorId: first.authenticatorId });
  await second.cdp.send("WebAuthn.addCredential", { authenticatorId: second.authenticatorId, credential: credentials[0] });
  await second.page.getByRole("banner").getByRole("button", { name: "Sign in" }).click();
  await second.page.getByRole("dialog").getByRole("button", { name: "Sign in" }).click();
  await expect(second.page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("signing in on a new device works while the directory calls its answers incomplete", async ({ person }) => {
  const [first, second] = await Promise.all([person(), person()]);
  await first.page.goto("/");
  await first.page.getByRole("banner").getByRole("button", { name: "Sign in" }).click();
  await first.page.getByRole("dialog").getByRole("button", { name: "Create an account" }).click();
  await expect(first.page).toHaveURL(/\/events$/);
  const { credentials } = await first.cdp.send("WebAuthn.getCredentials", { authenticatorId: first.authenticatorId });
  await second.cdp.send("WebAuthn.addCredential", { authenticatorId: second.authenticatorId, credential: credentials[0] });
  await second.page.route("**/smart-account-indexer/api/lookup/*", async (route) => {
    // A new account takes a moment to be listed.
    let found;
    await expect(async () => {
      found = await (await route.fetch()).json();
      expect(found.count).toBe(1);
    }).toPass({ timeout: 9_000 });
    await route.fulfill({ json: { ...found!, complete: false, incompleteReasons: ["reducer_errors"] } });
  });
  await second.page.goto("/");
  await second.page.getByRole("banner").getByRole("button", { name: "Sign in" }).click();
  await second.page.getByRole("dialog").getByRole("button", { name: "Sign in" }).click();
  await expect(second.page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("someone new creates an account from the header, and lands on Your events", async ({ person }) => {
  const { page, cdp, authenticatorId } = await person();
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Sign in" }).click();
  const dialog = page.getByRole("dialog", { name: "Your ShowUp account" });
  await expect(dialog.getByRole("button", { name: "Create an account" })).toBeFocused();
  // Signing in without a passkey isn't the end of the road.
  await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: false });
  await dialog.getByRole("button", { name: "Sign in" }).click();
  await expect(dialog.getByText(/^No passkey was used\./)).toBeVisible();
  await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: true });
  await dialog.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole("region", { name: "Your ShowUp account" })).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test("a guest finds their spot under Your events, and has one way to a refund", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent({ title: "Rust meetup" })]);
  await saveSpot(page, event.path);
  await scriptedGuest(event);
  // As on another device: nothing here remembers the link, only one that was looked at.
  await page.evaluate((id) => {
    localStorage.clear();
    localStorage.setItem("showup:recent", JSON.stringify([{ instance: "fast", id, title: "Only looked at" }]));
  }, deployments.finishedDemo);
  await page.goto("/events");
  await page.getByRole("button", { name: "Viewed 1" }).click();
  await expect(page.getByRole("list", { name: "Events you looked at" }).getByRole("link")).toHaveText(/Only looked at/);
  await page.getByRole("button", { name: /^Upcoming/ }).click();
  const row = page.getByRole("list", { name: "Upcoming events" }).getByRole("link", { name: /Rust meetup/ });
  await expect(row).toContainText("Spot 1. $5 deposit held");
  await cancelEvent(event);
  await row.click();
  await expect(page.getByRole("button", { name: "Get my $5 back" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Return (all|the) deposit/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Get my $5 back" }).click();
  await expect(page.getByRole("heading", { name: "$5 returned to you" })).toBeVisible();
  // The other guest is still owed, and now anyone can help with that.
  await expect(page.getByRole("button", { name: "Return the deposit" })).toBeVisible();
});

test("a ticket link shows that ticket to someone signed in with another account", async ({ person, makeEvent }, info) => {
  test.skip(info.project.name === "phone", "The link is offered on computers");
  const [first, second, event] = await Promise.all([person(), person(), makeEvent()]);
  await second.page.goto("/demo");
  await second.page.getByRole("button", { name: "Create an account" }).click();
  await expect(second.page.getByRole("heading", { name: "Add USDC to your ShowUp account" })).toBeVisible();
  await saveSpot(first.page, event.path);
  await first.page.getByRole("button", { name: "Open on my phone" }).click();
  const code = first.page.getByTestId("phone-link");
  await expect(code).toHaveAttribute("data-link", /#ticket=/);
  await second.page.goto((await code.getAttribute("data-link"))!);
  await expect(second.page.getByRole("img", { name: "Ticket code for spot 1" })).toBeVisible();
  await expect(second.page.getByRole("button", { name: "Give up my spot" })).toHaveCount(0);
  await second.page.getByRole("button", { name: "Show my own page" }).click();
  await expect(second.page.getByRole("heading", { name: "Spot 2 is free" })).toBeVisible();
  expect(new URL(second.page.url()).hash).toBe("");
  // Nor does a door link sign anyone in to the organizer's account.
  await second.page.goto(doorLink("", "fast", event.id, event.door));
  await expect(second.page.getByText("You’re checking people in with the organizer’s link. You’re still signed in to your own account.")).toBeVisible();
});

test("a guest sees what to do without scrolling", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([
    person(), makeEvent({ capacity: 24, title: "Founders’ breakfast in Kreuzberg", place: "Oranienstraße 25, Berlin" }),
  ]);
  await page.goto(event.path);
  await expect(page.getByRole("button", { name: /^Save my spot/ })).toBeInViewport({ ratio: 1 });
  // What for comes before how much.
  await expect(page.getByText("Oranienstraße 25, Berlin").filter({ visible: true })).toBeInViewport({ ratio: 1 });
  await saveSpot(page, event.path);
  // At the door they open the link again, and somebody wants to scan it.
  await page.goto("/");
  await page.goto(event.path);
  await expect(page.getByRole("img", { name: "Ticket code for spot 1" })).toBeInViewport({ ratio: 1 });
});

test("the calendar entry of a ticket says until when it can be given up", async ({ page, makeEvent }) => {
  const event = await makeEvent({ instance: "live", startsIn: 3 * 86_400 });
  const guest = await scriptedGuest(event, "live");
  await actAs(page, guest.publicKey());
  await page.goto(event.path);
  await expect(page.getByRole("img", { name: "Ticket code for spot 1" })).toBeVisible();
  const download = page.waitForEvent("download");
  // Once on the page, in the ticket.
  await page.getByRole("button", { name: "Add to calendar" }).click();
  const file = (await readFile(await (await download).path(), "utf8")).replaceAll("\r\n ", "");
  expect(file).toMatch(/DESCRIPTION:Can’t come\? Give up your spot by .+ to get your deposit back\.\\nYour ticket: http/);
  expect(file.match(/TRIGGER:.*/g)).toEqual(["TRIGGER:-PT26H", "TRIGGER:-PT2H"]);
});

test("the event's name is the first heading", async ({ page, makeEvent }) => {
  const event = await makeEvent({ title: "Rust meetup" });
  await page.goto(event.path);
  await expect(page.locator("main").getByRole("heading").first()).toHaveText("Rust meetup");
  await expect(page.locator("main h1")).toHaveCount(1);
});

test("someone who signed out finds their spot, and doesn't pay for a second one", async ({ person, makeEvent }) => {
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await saveSpot(page, event.path);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("3 of 4 spots left")).toBeVisible();
  // Someone else may use this computer next.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("showup:recent"))).toBeNull();
  await page.getByRole("button", { name: /^Save my spot/ }).click();
  await expect(page.getByRole("heading", { name: "Spot 1 is yours" })).toBeVisible();
  await expect(page.getByText("3 of 4 spots left")).toBeVisible();
});

test("the event's name is there before the ledger answers", async ({ page, makeEvent }) => {
  const event = await makeEvent({ title: "Rust meetup" });
  await page.route("https://soroban-testnet.stellar.org/**", () => {});
  await page.goto(event.path);
  await expect(page.getByRole("heading", { level: 1, name: "Rust meetup" })).toBeVisible({ timeout: 10_000 });
});

test("an open event says where a deposit goes, whatever its name", async ({ page, makeEvent }) => {
  const title = "x".repeat(80);
  const event = await makeEvent({ title });
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(event.path);
  await page.getByText("Where a $5 deposit goes").click();
  await expect(page.getByText("You show up, you give up the spot in time, the event is cancelled, or nobody at all is checked in.")).toBeVisible();
  await expect(page.getByText("To Demo Community Fund (simulated)", { exact: true })).toBeVisible();
  await expect(page.getByText("You don’t come.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a place that is a link can be opened", async ({ page, makeEvent }) => {
  const event = await makeEvent({ place: "https://meet.example.com/rooftop" });
  await page.goto(event.path);
  await expect(page.getByRole("link", { name: "https://meet.example.com/rooftop" })).toHaveAttribute("href", "https://meet.example.com/rooftop");
});

test("a shared link shows the event's room", async ({ request }) => {
  const html = await (await request.get(`/e/fast/${deployments.finishedDemo}`, { headers: { "user-agent": "Twitterbot/1.0" } })).text();
  expect(html).toContain('<meta name="twitter:card" content="summary_large_image"');
  expect(html).toContain('<meta property="og:site_name" content="ShowUp"');
  expect(html).toMatch(/<meta property="og:description" content="Tue, Dec 22, 3:46\s–\s3:47\sAM UTC · Stellar testnet\. \$5 deposit\. Show up and get it back\."/);
  const image = new RegExp(`<meta property="og:image" content="[^"]*?(/e/fast/${deployments.finishedDemo}/[^"]+)"`).exec(html)![1];
  const response = await request.get(image.replaceAll("&amp;", "&"));
  expect(response.headers()["content-type"]).toBe("image/png");
  expect((await response.body()).length).toBeGreaterThan(5_000);
});

test("links that lead nowhere say so", async ({ page }) => {
  for (const path of ["/e/fast/999999", "/e/nope/1"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "We can’t find this event" })).toBeVisible();
  }
});

test("a new account waits for USDC before saving a spot", async ({ person, makeEvent }) => {
  const [{ page, context }, event] = await Promise.all([person(), makeEvent()]);
  await page.goto(event.path);
  const save = page.getByRole("button", { name: /^Save my spot/ });
  await save.click();
  const funding = page.getByRole("heading", { name: "Add USDC to your ShowUp account" });
  await expect(funding).toBeVisible({ timeout: 60_000 });
  // The button went quiet, so the keyboard goes to what took its place.
  await expect(funding).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "This needs $5. Your account has $0." })).toHaveCount(1);
  const steps = page.getByRole("list", { name: "Steps to save your spot" });
  await expect(steps.locator('[aria-current="step"]')).toContainText("Add USDC to your ShowUp account");
  await expect(page.getByText("Until you put down the $5, someone else can take spot 1.")).toBeVisible();
  await expect(save).toBeDisabled();
  const me = await accountOf(page);
  const own = page.getByRole("textbox", { name: "Your ShowUp address" });
  await expect(own).toHaveValue(me);
  expect(await own.evaluate((el) => el.scrollHeight - el.clientHeight), "the whole address shows").toBeLessThanOrEqual(0);
  // A wallet can't hold USDC before it knows who issues it.
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy issuer" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(usdc.issuer);
  await fundAccount(me, 30_000_000n);
  await expect(page.getByRole("status").filter({ hasText: "This needs $5. Your account has $3." })).toHaveCount(1, { timeout: 30_000 });
  await expect(save).toBeDisabled();
  await fundAccount(me, 20_000_000n);
  await expect(save).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByText("Your ShowUp account has $5.")).toBeVisible();
  // Nothing left but the deposit, so the steps make way for one sentence.
  await expect(steps).toHaveCount(0);
  await expect(page.getByText("Your device asks once, to put down $5. The deposit is paid in testnet USDC from your ShowUp account.")).toBeVisible();
  await save.click();
  await expect(page.getByText("$5 deposit held")).toBeVisible();
});

test("an empty account can be funded, and has nothing to send", async ({ person }) => {
  const { page, context } = await person();
  await page.goto("/demo");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.goto("/events");
  const card = page.getByRole("region", { name: "Your ShowUp account" });
  await expect(card.getByText("Nothing to send yet.")).toBeVisible();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await card.getByRole("button", { name: "Copy address" }).click();
  // Seen as well as heard: text for screen readers alone is 1 px wide.
  expect((await card.getByText("Copied.").boundingBox())!.width).toBeGreaterThan(20);
  await expect(card.getByRole("button", { name: "Send", exact: true })).toHaveCount(0);
});

test("send USDC from a ShowUp account to a wallet", async ({ person, makeEvent }) => {
  test.setTimeout(300_000);
  const [{ page }, event] = await Promise.all([person(), makeEvent()]);
  await saveSpot(page, event.path);
  await page.getByRole("button", { name: "Give up my spot" }).click();
  await page.getByRole("button", { name: "Give up my spot" }).click();
  await expect(page.getByText("It’s back in your ShowUp account.")).toBeVisible();
  await page.getByRole("link", { name: "Send it to your wallet" }).click();

  const card = page.getByRole("region", { name: "Your ShowUp account" });
  await expect(card.getByText("Balance: $5")).toBeVisible({ timeout: 30_000 });
  // The link was about sending, so the form is open. "Send" closes and opens it.
  const toggle = card.getByRole("button", { name: "Send", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(card.getByRole("textbox", { name: "Send to" })).toHaveCount(0);
  await toggle.click();
  const to = card.getByRole("textbox", { name: "Send to" });
  const amount = card.getByRole("textbox", { name: "Amount in USDC" });
  const send = card.getByRole("button", { name: "Send to my wallet" });
  // "Create event" is the page's one solid button.
  await expect(send).not.toHaveCSS("background-color", "rgb(19, 27, 43)");

  await to.fill(await accountOf(page));
  await send.click();
  await expect(card.getByText("That’s this account’s own address.")).toBeVisible();
  await to.fill(usdc.contract);
  await send.click();
  await expect(card.getByText("USDC sent there is lost.")).toBeVisible();

  await to.fill((await newKey()).publicKey());
  await amount.fill("2.50");
  await send.click();
  await expect(card.getByText("That address needs a USDC trustline first.")).toBeVisible({ timeout: 30_000 });
  // What they typed stays: sending again must not quietly send everything.
  await expect(amount).toHaveValue("2.50");

  const wallet = await withUsdc(10_000_000n);
  await to.fill(wallet.publicKey());
  await expect(card.getByText(`Goes to ${wallet.publicKey().slice(0, 6)}…${wallet.publicKey().slice(-6)}.`)).toBeVisible();
  await send.click();
  await expect(card.getByText("Sent. It’s in your wallet in a few seconds.")).toBeVisible({ timeout: 60_000 });
  await expect(card.getByText("Balance: $2.50")).toBeVisible({ timeout: 30_000 });
  expect(await ask(usdc.contract, "balance", wallet.publicKey())).toBe(35_000_000n);
});
