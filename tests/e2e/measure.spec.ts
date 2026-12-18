import { expect, test, type Page } from "@playwright/test";

/**
 * The word cards that follow the questions, in a browser. With no voice service
 * the cards' lines still play, from their recorded takes in `public/voice`;
 * nothing here waits on a line, so the deck runs the same either way.
 */

// The questions' screen stays mounted under this one, inert, so the heading is
// asked for by name.
const title = (page: Page) => page.getByRole("heading", { name: "Deslizá cada palabra" });
const word = (page: Page) => page.locator('[data-slot="card-live"] p[lang="en"]');

async function reachTheCards(page: Page) {
  const next = () => page.getByRole("button", { name: "Continuar" }).click();

  await page.goto("/es/onboarding");
  await page.getByLabel("Tu nombre").fill("Smoke");
  await next();
  await page.getByRole("radio", { name: "Para el trabajo" }).click();
  await next();
  await page.getByRole("checkbox", { name: "Reuniones" }).click();
  await next();
  await page.getByRole("radio", { name: "Recién empiezo" }).click();
  await next();
  await page.getByRole("checkbox", { name: "Todo un poco" }).click();
  await next();
  await page.getByRole("checkbox", { name: "Apps" }).click();
  await next();
  await page.getByRole("radio", { name: "En español" }).click();
  await next();

  await expect(title(page)).toBeVisible();
}

test("the questions hand over to the word cards", async ({ page }) => {
  await reachTheCards(page);

  await expect(word(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "La conozco", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "No la conozco", exact: true })).toBeVisible();
});

test("a button, a key and a drag each answer the card on screen", async ({ page }) => {
  await reachTheCards(page);

  const first = await word(page).textContent();
  await page.getByRole("button", { name: "La conozco", exact: true }).click();
  await expect(word(page)).not.toHaveText(first!);

  const second = await word(page).textContent();
  await page.keyboard.press("ArrowLeft");
  await expect(word(page)).not.toHaveText(second!);

  const third = await word(page).textContent();
  const box = (await page.locator('[data-slot="card-deck"]').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 180, y, { steps: 8 });
  await page.mouse.up();
  await expect(word(page)).not.toHaveText(third!);
});

test("a doubt is an answer of its own, by its button or the down key", async ({ page }) => {
  await reachTheCards(page);

  const first = await word(page).textContent();
  await page.getByRole("button", { name: "Dudo", exact: true }).click();
  await expect(word(page)).not.toHaveText(first!);

  const second = await word(page).textContent();
  await page.keyboard.press("ArrowDown");
  await expect(word(page)).not.toHaveText(second!);
});

test("a drag let go near where it started answers nothing", async ({ page }) => {
  await reachTheCards(page);

  const first = await word(page).textContent();
  const box = (await page.locator('[data-slot="card-deck"]').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Short of the distance a quick shove needs to count as a throw.
  await page.mouse.move(x + 24, y, { steps: 4 });
  await page.mouse.up();

  await expect(word(page)).toHaveText(first!);
});

async function playAllTheCards(page: Page) {
  const yes = page.getByRole("button", { name: "La conozco", exact: true });
  for (let answered = 0; answered < 30; answered += 1) {
    const shown = await word(page).textContent();
    await yes.click();
    if (answered < 29) await expect(word(page)).not.toHaveText(shown!);
  }
}

test("the last card leaves the screen to the result", async ({ page }) => {
  await reachTheCards(page);
  await playAllTheCards(page);

  // The cards' screen is left mounted while it fades, and can no longer be used.
  await expect(page.locator('[inert] [data-slot="card-deck"]')).toHaveCount(1, {
    timeout: 10_000,
  });
  // The cards climb from A1 to the person's own level and say how much of it they know.
  await expect(page.getByRole("heading", { name: "Tu nivel es intermedio" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Tu nivel", { exact: true })).toBeVisible();
  await expect(page.getByText("de las palabras de este nivel.")).toBeVisible();
});

test("the level cards can be gone through, a word marked, and left whenever", async ({ page }) => {
  await reachTheCards(page);
  await playAllTheCards(page);
  await expect(page.getByText("Tu nivel", { exact: true })).toBeVisible({ timeout: 10_000 });

  // A word the cards did not ask is theirs to mark; one they asked is not a button.
  const open = page.getByRole("button", { name: "generous: tocá si la conocés" });
  await open.click();
  await expect(page.getByRole("button", { name: "generous: la conocés" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^reliable/ })).toHaveCount(0);

  // More words take the place of the ones shown: the screen does not grow to hold them.
  const scroll = page.locator('[data-slot="result-scroll"]');
  const fits = () => scroll.evaluate((box) => box.scrollHeight <= box.clientHeight);
  expect(await fits()).toBe(true);
  await page.getByRole("button", { name: "Ver más palabras" }).click();
  await expect(page.getByRole("button", { name: /^damage/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^generous/ })).toHaveCount(0);
  expect(await fits()).toBe(true);

  // The levels above their own are there to look at too.
  await page.getByRole("button", { name: "Nivel siguiente" }).click();
  await expect(page.getByRole("button", { name: /^tenant/ })).toBeVisible();
  await page.getByRole("button", { name: "Nivel B1" }).click();

  await page.getByRole("button", { name: "Nivel anterior" }).click();
  await expect(page.getByRole("button", { name: /^holiday/ })).toBeVisible();

  await page.getByRole("button", { name: "Empezar la entrevista", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cortar" }).first()).toBeVisible();
});
