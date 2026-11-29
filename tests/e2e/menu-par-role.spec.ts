import { expect, test } from "@playwright/test";
import pg from "pg";
import { e2eDatabaseUrls, E2E_ACCOUNT } from "./env";

// Chaque entrée du menu s'ouvre sans erreur pour chaque rôle (défaut trouvé le 2026-11-29 : le
// secrétariat était refusé sur « Inscriptions », pourtant dans son menu).
async function query(text: string, values: unknown[] = []) {
  const client = new pg.Client({ connectionString: e2eDatabaseUrls().admin });
  await client.connect();
  try {
    return (await client.query(text, values)).rows;
  } finally {
    await client.end();
  }
}

const SET_ROLES =
  "update memberships set roles = $1 where user_id = (select user_id from memberships m join users u on u.id = m.user_id join schools s on s.id = m.school_id where s.code = $2 and u.phone = $3) and school_id = (select id from schools where code = $2)";
const phone = `+242${E2E_ACCOUNT.phoneLocal.replace(/\D/g, "")}`;
const setRoles = (roles: string[]) => query(SET_ROLES, [roles, E2E_ACCOUNT.schoolCode, phone]);
let original: string[];
let studentId: string;

test.beforeAll(async () => {
  const [row] = await query(
    "select to_json(m.roles) as roles, m.school_id from memberships m join users u on u.id = m.user_id join schools s on s.id = m.school_id where s.code = $1 and u.phone = $2",
    [E2E_ACCOUNT.schoolCode, phone],
  );
  original = row.roles;
  await query("truncate students, guardians, levels, subjects, academic_years cascade");
  await query(
    "insert into academic_years (school_id, label, start_date, end_date) values ($1, '2026-2027', '2026-10-01', '2027-06-30')",
    [row.school_id],
  );
  await query("update academic_years set status = 'active' where school_id = $1", [row.school_id]);
  await query(
    "insert into levels (school_id, cycle, name, position) values ($1, 'college', '6e', 1)",
    [row.school_id],
  );
  studentId = (
    await query(
      "insert into students (school_id, matricule, last_name, first_names, sex, search_text) values ($1, 'SJB-26-00077', 'ROLE', 'Test', 'F', 'role test') returning id",
      [row.school_id],
    )
  )[0].id;
});

test.afterAll(() => setRoles(original));

for (const role of ["director", "secretary", "accountant", "teacher"]) {
  test(`toutes les pages du menu s'ouvrent : ${role}`, async ({ page }) => {
    test.setTimeout(120_000);
    await setRoles([role]);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`${page.url()} : ${e.message}`));
    await page.goto("/connexion");
    await page.getByLabel("Code de l'école").fill(E2E_ACCOUNT.schoolCode);
    await page.getByLabel("Téléphone ou email").fill(E2E_ACCOUNT.phoneLocal);
    await page.getByLabel("Mot de passe").fill(E2E_ACCOUNT.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL(/\/accueil$/);
    const menu = page.getByRole("main").getByRole("navigation").getByRole("link");
    await expect(menu.first()).toBeVisible();
    const hrefs = await menu.evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
    // Élève sans classe : un enseignant ne le voit pas, c'est voulu.
    if (role !== "teacher") hrefs.push(`/eleves/${studentId}`);
    if (["director", "secretary"].includes(role)) hrefs.push("/inscriptions/reinscription");
    for (const href of hrefs) {
      await page.goto(href);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText("Chargement…"), href).toHaveCount(0);
      expect(errors, href).toEqual([]);
      await expect(page.getByRole("heading", { level: 1 }).first(), href).toBeVisible();
    }
  });
}
