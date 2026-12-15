import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { e2eDatabaseUrls, E2E_ACCOUNT, E2E_SUPERADMIN } from "./env";

// Décision A7 : le directeur ouvre au support un accès en lecture seule, le voit tracé dans le journal
// des opérations, et y met fin.
test.beforeEach(async () => {
  const client = new pg.Client({ connectionString: e2eDatabaseUrls().admin });
  await client.connect();
  try {
    await client.query("delete from memberships where roles = '{support}'");
  } finally {
    await client.end();
  }
});

async function signIn(page: Page, identifier: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("Code de l'école").fill(E2E_ACCOUNT.schoolCode);
  await page.getByLabel("Téléphone ou email").fill(identifier);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/accueil/);
}

test("le directeur ouvre un accès au support, le retrouve dans le journal, puis y met fin", async ({
  page,
  browser,
}) => {
  await signIn(page, E2E_ACCOUNT.phoneLocal, E2E_ACCOUNT.password);
  await page.goto("/parametres/support");
  await expect(page.getByText("Aucun accès en cours")).toBeVisible();
  await page.getByLabel("Durée").selectOption("2");
  await page.getByRole("button", { name: "Autoriser la consultation" }).click();
  await expect(page.getByText(/Admin Plateforme peut consulter l'école jusqu'au/)).toBeVisible();

  // Le support entre : bandeau de lecture seule.
  const support = await browser.newPage();
  await signIn(support, E2E_SUPERADMIN.email, E2E_SUPERADMIN.password);
  await support.goto("/eleves");
  await expect(support.getByRole("status")).toContainText("lecture seule");

  await page.getByRole("link", { name: "Voir les consultations dans le journal" }).click();
  await expect(page.getByRole("heading", { name: "Journal des opérations" })).toBeVisible();
  await expect(page.getByText("Connexion du support").first()).toBeVisible();
  await expect(page.getByText("Consultation par le support").first()).toBeVisible();
  await expect(page.getByText("Page consultée : élèves").first()).toBeVisible();

  await page.goto("/parametres/support");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Mettre fin à l'accès maintenant" }).click();
  await expect(page.getByText("Aucun accès en cours")).toBeVisible();

  // Sa session tombe aussitôt.
  await support.goto("/eleves");
  await expect(support).toHaveURL(/\/connexion/);
  await support.close();
});
