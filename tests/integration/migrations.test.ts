// Installation sur une base vide, comme sur un nouveau serveur : toutes les migrations passent.
// Les bases de test sont mises à jour petit à petit et ne voient pas ce cas (défaut trouvé le
// 2026-12-15 : la migration 0048 échouait sur une base neuve, erreur « unsafe use of new value »).
import { readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { runMigrations } from "../../src/server/db/setup.ts";

const adminUrl = process.env.DATABASE_ADMIN_URL!;
const fresh = `${new URL(adminUrl).pathname.slice(1)}_fresh`;
const url = (database: string) => {
  const u = new URL(adminUrl);
  u.pathname = `/${database}`;
  return u.toString();
};

async function onServer(text: string) {
  const client = new pg.Client({ connectionString: url("postgres") });
  await client.connect();
  try {
    await client.query(text);
  } finally {
    await client.end();
  }
}

afterAll(() => onServer(`drop database if exists "${fresh}" with (force)`));

describe("Installation sur une base neuve", () => {
  it("toutes les migrations s'appliquent, chacune une seule fois", async () => {
    await onServer(`drop database if exists "${fresh}" with (force)`);
    await onServer(`create database "${fresh}"`);
    // Le rôle app_user existe déjà sur ce serveur (base de test) : les migrations lui donnent ses droits.
    await runMigrations(url(fresh));
    await runMigrations(url(fresh)); // relancer ne fait rien

    const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")) as {
      entries: unknown[];
    };
    const client = new pg.Client({ connectionString: url(fresh) });
    await client.connect();
    try {
      const { rows } = await client.query<{ n: number }>(
        "select count(*)::int as n from drizzle.__drizzle_migrations",
      );
      expect(rows[0].n).toBe(journal.entries.length);
    } finally {
      await client.end();
    }
  }, 120_000);
});
