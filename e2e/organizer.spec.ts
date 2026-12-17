import { call, showup, testDollar, u32, who } from "../scripts/testnet.mjs";
import { expect, scriptedGuest, test } from "./fixtures";

const inputTime = (offsetHours: number) => {
  // The test browser is in Berlin, and so is the form's default zone.
  const at = new Date(Date.now() + offsetHours * 3_600_000);
  return at.toLocaleString("sv-SE", { timeZone: "Europe/Berlin" }).slice(0, 16).replace(" ", "T");
};

test("create an event, share it, cancel it, and everyone is refunded", async ({ person }) => {
  const { page, context } = await person();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/new");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("Give the event a name.")).toBeVisible();
  await expect(page.getByLabel("Event name")).toBeFocused();

  await page.getByLabel("Event name").fill("Rust & <i>coffee</i> 🦀");
  await page.getByLabel("Starts").fill(inputTime(48));
  await page.getByLabel("Place").fill("Kreuzberg, Berlin");
  await page.getByRole("textbox", { name: "Spots" }).fill("3");
  await expect(page.getByLabel("Time zone of the event")).toHaveValue("Europe/Berlin");
  await page.getByRole("button", { name: "Create event" }).click();

  await expect(page).toHaveURL(/\/e\/live\/\d+$/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rust & <i>coffee</i> 🦀");
  await expect(page.getByRole("heading", { name: "You’re the organizer" })).toBeVisible();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());

  const id = Number(page.url().split("/").pop());
  const event = { id } as Parameters<typeof scriptedGuest>[0];
  const guests = await Promise.all([scriptedGuest(event, "live"), scriptedGuest(event, "live")]);
  await expect(page.getByText("2 of 3", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cancel event" }).click();
  await expect(page.getByText("Everyone gets their $5 back")).toBeVisible();
  await page.getByRole("button", { name: "Cancel the event" }).click();
  await expect(page.getByText("Event cancelled. Every deposit is back with its guest.")).toBeVisible();

  for (const guest of guests) {
    const { value } = await call(guest, testDollar, "balance", who(guest));
    expect(value).toBe(1_000_000_000n);
    const reservation = await call(guest, showup.live, "get_reservation", u32(id), who(guest));
    expect(reservation.value.status).toEqual(["Refunded"]);
  }
});

test("a form opened offline works once the network is back", async ({ page }) => {
  await page.route("https://soroban-testnet.stellar.org/**", (route) => route.abort());
  await page.goto("/new");
  const create = page.getByRole("button", { name: "Create event" });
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
  await page.getByLabel("Starts").fill(inputTime(3));
  await page.getByLabel("Place").fill("Online");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("You won’t get two events")).toBeVisible();
  await expect(page).toHaveURL(/\/e\/live\/\d+$/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Only once");
});
