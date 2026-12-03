import { expect, test, type Page } from "@playwright/test";

/**
 * The tapped questions that open the onboarding, in a browser. No voice here:
 * with no service configured the lines are simply not heard, and the screen
 * must not wait on them.
 */

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const next = (page: Page) => page.getByRole("button", { name: "Continuar" });

async function answerName(page: Page) {
  await page.goto("/es/onboarding");
  await expect(title(page)).toHaveText("¿Cuál es tu nombre?");
  await expect(next(page)).toBeDisabled();
  await page.getByLabel("Tu nombre").fill("Smoke");
  await next(page).click();
  await expect(title(page)).toHaveText("¿Para qué querés aprender inglés?");
}

test("each answer opens the way to the next question", async ({ page }) => {
  await answerName(page);

  await expect(next(page)).toBeDisabled();
  await page.getByRole("radio", { name: "Para el trabajo" }).click();
  await next(page).click();

  // What "where" offers follows from the purpose picked before it.
  await expect(title(page)).toHaveText("¿Dónde vas a usar el inglés?");
  await expect(page.getByRole("checkbox", { name: "Reuniones" })).toBeVisible();
});

test("an option that stands alone clears the others, and the others clear it", async ({
  page,
}) => {
  await answerName(page);
  await page.getByRole("radio", { name: "Para el trabajo" }).click();
  await next(page).click();
  await page.getByRole("checkbox", { name: "Reuniones" }).click();
  await next(page).click();
  await page.getByRole("radio", { name: "Recién empiezo" }).click();
  await next(page).click();

  const listening = page.getByRole("checkbox", { name: "Entender cuando hablan" });
  const all = page.getByRole("checkbox", { name: "Todo un poco" });
  await listening.click();
  await all.click();
  await expect(all).toBeChecked();
  await expect(listening).not.toBeChecked();

  await listening.click();
  await expect(all).not.toBeChecked();
});

test("going back keeps what was answered", async ({ page }) => {
  await answerName(page);
  await page.getByRole("radio", { name: "Para viajar" }).click();
  await next(page).click();
  await expect(title(page)).toHaveText("¿Dónde vas a usar el inglés?");

  await page.getByRole("button", { name: "Atrás" }).click();
  await expect(title(page)).toHaveText("¿Para qué querés aprender inglés?");
  await expect(page.getByRole("radio", { name: "Para viajar" })).toBeChecked();
});

test("leaving for the landing and coming in again goes on too, without a page load", async ({
  page,
}) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "Comenzar ahora" }).first().click();
  await expect(title(page)).toHaveText("¿Cuál es tu nombre?");
  await page.getByLabel("Tu nombre").fill("Smoke");
  await next(page).click();
  await page.getByRole("radio", { name: "Para el trabajo" }).click();
  await next(page).click();
  await expect(title(page)).toHaveText("¿Dónde vas a usar el inglés?");

  await page.goBack();
  await page.getByRole("link", { name: "Comenzar ahora" }).first().click();

  await expect(title(page)).toHaveText("¿Dónde vas a usar el inglés?");
});

test("a reload goes on from the question they were on", async ({ page }) => {
  await answerName(page);
  await page.getByRole("radio", { name: "Para el trabajo" }).click();
  await next(page).click();
  await expect(title(page)).toHaveText("¿Dónde vas a usar el inglés?");

  await page.reload();

  await expect(title(page)).toHaveText("¿Dónde vas a usar el inglés?");
  await page.getByRole("button", { name: "Atrás" }).click();
  await expect(page.getByRole("radio", { name: "Para el trabajo" })).toBeChecked();
});
