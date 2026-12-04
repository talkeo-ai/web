import { expect, test } from "@playwright/test";

test("the root serves the default locale and hands out an anonymous id", async ({
  page,
  context,
}) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === "talkeo_uid")).toBeDefined();
});

test("each locale serves its own language", async ({ page }) => {
  // One word each, and one that only exists in that language — the point is
  // that the right locale was served, not that the headline still says what it
  // said the day this was written.
  await page.goto("/es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("mejorá");

  await page.goto("/pt");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "melhore",
  );
});

test("the header switches locale by navigating, not by mutating state", async ({
  page,
}) => {
  await page.goto("/es");

  // Every language is named in itself, never translated into the one being
  // read, so the Portuguese entry says "Português" from any locale.
  await page.getByRole("button", { name: "Idioma" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Português" }).click();

  await expect(page).toHaveURL(/\/pt$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");
});

test("switching language keeps the theme, and says nothing to the console", async ({
  page,
}) => {
  // ⚠ The class comes from a script that runs when the PARSER reaches it, and a
  // language switch is a client navigation: no document is parsed, React
  // re-renders the root layout, and the class list goes back to what the server
  // wrote — light. Reloading was the only way back. Seen 9/sep.
  // A console error is not a detail here: Next puts its error overlay over the
  // whole page for one, so the app reads as broken even when it is not.
  const complained: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") complained.push(message.text());
  });

  // While the theme is not a choice (`THEME_CHOICE` off) the page is light
  // whatever an earlier visit stored or the system prefers, and there is no
  // button to change it. With the choice back on, this test goes back to
  // storing "dark" and expecting it to survive the switch.
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/es");
  await page.evaluate(() => localStorage.setItem("talkeo-theme", "dark"));
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Cambiar tema" })).toHaveCount(0);

  await page.getByRole("button", { name: "Idioma" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Português" }).click();

  await expect(page).toHaveURL(/\/pt$/);
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(complained).toEqual([]);
});

test("the surfaces bar pages sideways and wraps at the end", async ({
  page,
}) => {
  // Narrow on purpose: at a wide viewport every item fits, there is nothing to
  // scroll, and the test would pass without exercising anything. Not narrower
  // than this: on a phone the row is not shown at all.
  await page.setViewportSize({ width: 800, height: 800 });
  await page.goto("/es");

  const track = page.locator('[data-slot="surfaces-track"]');
  const offset = () => track.evaluate((el: HTMLElement) => el.scrollLeft);
  const next = page.getByRole("button", { name: "Siguiente" });

  // Waits for the smooth scroll to land. Reading `scrollLeft` mid-animation
  // reports a position the row has already left, and pressing again on that
  // stale reading would overshoot the end and wrap early.
  const settled = async () => {
    let previous = -1;
    let current = await offset();
    while (previous !== current) {
      await page.waitForTimeout(120);
      previous = current;
      current = await offset();
    }
    return current;
  };

  const max = await track.evaluate(
    (el: HTMLElement) => el.scrollWidth - el.clientWidth,
  );
  expect(max).toBeGreaterThan(0);

  expect(await offset()).toBe(0);
  await next.click();
  expect(await settled()).toBeGreaterThan(0);

  // Walk to the far end. Counting presses would not do it: how many fit before
  // the end depends on the label widths, so the locale would decide whether
  // the loop lands on the wrap or one short of it.
  for (let i = 0; i < 20 && (await settled()) < max - 1; i++) {
    await next.click();
  }
  expect(await settled()).toBeGreaterThanOrEqual(max - 1);

  // Now at the end, one more press returns to the start.
  await next.click();
  expect(await settled()).toBe(0);
});

test("the footer reaches every legal page, and each one renders", async ({
  page,
}) => {
  await page.goto("/es");

  for (const [label, path] of [
    ["Términos", "/es/terms"],
    ["Privacidad", "/es/privacy"],
    ["Reembolsos", "/es/refunds"],
  ]) {
    await page.goto("/es");
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));

    // A heading and at least one section: an empty shell would still pass a
    // status check, and these pages are nothing but their content.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.getByRole("heading", { level: 2 }).count(),
    ).toBeGreaterThan(0);
  }
});

test("a route under (app) answers", async ({ page }) => {
  // The home is blank on purpose for now, so there is nothing in it to look
  // for: what is checked is that the route is there.
  const response = await page.goto("/home");

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("main")).toBeAttached();
});
