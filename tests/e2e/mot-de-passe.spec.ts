import { expect, test, type Page } from "@playwright/test";
import { E2E_ACCOUNT } from "./env";

const NEW_PASSWORD = "Nouveau-e2e-2026-xyz";

async function change(page: Page, current: string, next: string) {
  await page.goto("/accueil");
  await page.getByRole("link", { name: "Changer mon mot de passe" }).click();
  await expect(page.getByRole("heading", { name: "Changer mon mot de passe" })).toBeVisible();
  await page.getByLabel("Mot de passe actuel", { exact: true }).fill(current);
  await page.getByLabel("Nouveau mot de passe", { exact: true }).fill(next);
  await page.getByLabel("Confirmer le nouveau mot de passe").fill(next);
  await page.getByRole("button", { name: "Enregistrer mon mot de passe" }).click();
  await expect(page.getByText("Mot de passe changé.")).toBeVisible();
}

test("un membre du personnel change son mot de passe quand il le veut ; l'autre appareil est déconnecté", async ({
  page,
  browser,
}) => {
  const signIn = async (p: Page, password: string) => {
    await p.goto("/connexion");
    await p.getByLabel("Code de l'école").fill(E2E_ACCOUNT.schoolCode);
    await p.getByLabel("Téléphone ou email").fill(E2E_ACCOUNT.phoneLocal);
    await p.getByLabel("Mot de passe").fill(password);
    await p.getByRole("button", { name: "Se connecter" }).click();
    await expect(p).toHaveURL(/\/accueil/);
  };
  await signIn(page, E2E_ACCOUNT.password);
  const other = await browser.newPage();
  await signIn(other, E2E_ACCOUNT.password);

  try {
    await change(page, E2E_ACCOUNT.password, NEW_PASSWORD);
    await other.goto("/eleves");
    await expect(other).toHaveURL(/\/connexion/);
  } finally {
    // Remet le mot de passe du compte partagé par les autres essais.
    await change(page, NEW_PASSWORD, E2E_ACCOUNT.password);
    await other.close();
  }
});
