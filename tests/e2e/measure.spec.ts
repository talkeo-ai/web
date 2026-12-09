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
  await expect(page.getByRole("heading", { name: "Intermedio" })).toBeVisible();
  await expect(page.getByText("Tu vocabulario está en B1.")).toBeVisible();
  await expect(
    page.getByText('Vos dijiste "Recién empiezo". Lo que vi está un poco más arriba.'),
  ).toBeVisible();
  await expect(page.getByText("Esto es vocabulario.")).toBeVisible();
});

test("the result can be checked with words, one level at a time, and left whenever", async ({ page }) => {
  await reachTheCards(page);
  await playAllTheCards(page);
  await expect(page.getByRole("heading", { name: "Intermedio" })).toBeVisible({ timeout: 10_000 });

  await page.getByRole("button", { name: "Comprobalo vos" }).click();
  await expect(page.getByText("Nivel A1")).toBeVisible();
  for (const name of ["kettle", "ladder", "pillow", "spoon", "broom", "towel", "plindor"]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(page.getByText("A1: conocés 6 de 6.")).toBeVisible();
  // They tapped the one that does not exist, and are told so plainly.
  await expect(page.getByText("Esa no existe, la pusimos para ver.")).toBeVisible();

  await page.getByRole("button", { name: "Seguir con A2" }).click();
  await expect(page.getByText("Nivel A2")).toBeVisible();
  await page.getByRole("button", { name: "Dejar acá" }).click();
  await expect(page.getByText("A1: conocés 6 de 6.")).toBeVisible();

  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cortar" }).first()).toBeVisible();
});
