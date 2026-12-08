import { expect, test, type Page } from "@playwright/test";

/**
 * The word cards against a stand-in for the service that a test can make slow
 * or fail (`fake-core.mjs`): the one place the card that waits for its word,
 * the retry and the result of a real run can be seen in a browser.
 */

const CORE = `http://localhost:${Number(process.env.E2E_PORT ?? 3000) + 2}`;

const control = (body: object) =>
  fetch(`${CORE}/__control`, { method: "POST", body: JSON.stringify(body) }).then(
    (response) => response.json() as Promise<{ at: number; received: { answers: unknown[] }[] }>,
  );

const live = (page: Page) => page.locator('[data-slot="card-live"]');
const word = (page: Page) => page.locator('[data-slot="card-live"] p[lang="en"]');
const pending = (page: Page) => page.locator('[data-slot="card-pending"]');

async function reachTheCards(page: Page) {
  const next = () => page.getByRole("button", { name: "Continuar" }).click();

  await page.goto("/es/onboarding");
  await page.getByLabel("Tu nombre").fill("Smoke");
  await next();
  await page.getByRole("radio", { name: "Para el trabajo" }).click();
  await next();
  await page.getByRole("checkbox", { name: "Reuniones" }).click();
  await next();
  await page.getByRole("radio", { name: "Puedo tener charlas simples" }).click();
  await next();
  await page.getByRole("checkbox", { name: "Todo un poco" }).click();
  await next();
  await page.getByRole("checkbox", { name: "Apps" }).click();
  await next();
  await page.getByRole("radio", { name: "En español" }).click();
  await next();

  await expect(word(page)).toHaveText("alpha");
}

test.beforeEach(async () => {
  await control({ reset: true });
});

test("the next card is in its place the moment one is answered, and the word fills that same card", async ({
  page,
}) => {
  await reachTheCards(page);
  await control({ delayMs: 3_000 });

  await page.getByRole("button", { name: "La conozco", exact: true }).click();

  // Immediately: a card, blocked and busy, with nothing on it.
  await expect(pending(page)).toHaveCount(1);
  await expect(pending(page)).toHaveAttribute("aria-busy", "true");
  const places = pending(page).locator('[data-slot="card-waiting"]');
  await expect(places).toHaveCSS("opacity", "0");
  const handle = await pending(page).elementHandle();

  // The answers under the deck cannot be given to a card that is not there.
  await expect(page.locator('[data-slot="answers-word"]').locator("..")).toHaveJSProperty("inert", true);

  // Slow: the places it will take show.
  await expect(places).toHaveCSS("opacity", "1", { timeout: 2_000 });

  // The word arrives into the card that was waiting, not into a new one.
  await expect(word(page)).toHaveText("bravo", { timeout: 6_000 });
  expect(await handle!.getAttribute("data-slot")).toBe("card-live");
  await expect(pending(page)).toHaveCount(0);
});

test("a word that is quick is never preceded by the empty places", async ({ page }) => {
  await reachTheCards(page);
  await control({ delayMs: 120 });

  await page.getByRole("button", { name: "La conozco", exact: true }).click();
  const places = pending(page).locator('[data-slot="card-waiting"]');
  await expect(pending(page)).toHaveCount(1);
  await expect(places).toHaveCSS("opacity", "0");
  await expect(word(page)).toHaveText("bravo");
  await expect(page.locator('[data-slot="card-waiting"]')).toHaveCount(0);
});

test("an answer that fails once is sent again without saying anything", async ({ page }) => {
  await reachTheCards(page);
  await control({ fail: 1 });

  await page.getByRole("button", { name: "La conozco", exact: true }).click();
  await expect(word(page)).toHaveText("bravo", { timeout: 5_000 });
  await expect(page.getByText("No pudimos traer la próxima palabra.")).not.toBeVisible();
});

test("an answer that fails twice says so inside the card, and sending it again works", async ({ page }) => {
  await reachTheCards(page);
  await control({ fail: 2 });

  await page.getByRole("button", { name: "La conozco", exact: true }).click();
  const retry = pending(page).getByRole("button", { name: "Reintentar" });
  await expect(retry).toBeVisible({ timeout: 5_000 });
  await expect(pending(page)).toHaveCount(1);

  await retry.click();
  await expect(word(page)).toHaveText("bravo", { timeout: 5_000 });
});

test("a word asked again says so, and the cards lead to the result and its check", async ({ page }) => {
  await reachTheCards(page);
  await page.getByRole("button", { name: "La conozco", exact: true }).click();

  const field = live(page).locator("textarea");
  await expect(word(page)).toHaveText("bravo");
  await expect(live(page).getByText("Decilo de otra forma.")).toHaveCSS("opacity", "0");
  await field.fill("a thing");
  await field.press("Enter");

  await expect(word(page)).toHaveText("bravo");
  await expect(live(page).getByText("Decilo de otra forma.")).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "No la sé", exact: true }).click();

  await expect(word(page)).toHaveText("charlie");
  await page.getByRole("button", { name: "No la conozco", exact: true }).click();

  // The last card hands over to the result, which was asked for as it was answered.
  await expect(page.getByRole("heading", { name: "Intermedio" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('Vos dijiste "Puedo tener charlas simples". Lo que vi coincide con eso.')).toBeVisible();
  await expect(page.getByText("Esto es vocabulario.")).toBeVisible();

  // The service has what the questions got, the one about their level as q4.
  const { received } = await control({});
  expect(JSON.stringify(received)).toContain('{"question_id":"q4","answer_id":"simple"}');

  await page.getByRole("button", { name: "Comprobalo vos" }).click();
  await expect(page.getByText("Nivel B1")).toBeVisible();
  for (const name of ["fence", "lawn", "cushion", "journey", "grocery"]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await page.getByRole("button", { name: "Listo", exact: true }).click();

  await expect(page.getByText("B1: conocés 5 de 6.")).toBeVisible();
  await expect(page.getByText("Con esto, tu nivel queda en B2.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Intermedio alto" })).toBeVisible();

  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cortar" }).first()).toBeVisible();
});
