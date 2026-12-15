import { expect, test } from "@playwright/test";

test("une adresse inconnue affiche « Page introuvable » en français, avec un lien vers l'accueil", async ({
  page,
}) => {
  const response = await page.goto("/page-qui-n-existe-pas");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  await expect(page).toHaveTitle(/Page introuvable/);
  await page.getByRole("link", { name: "Revenir à l'accueil" }).click();
  await expect(page).toHaveURL(/\/(accueil|connexion)/);
});
