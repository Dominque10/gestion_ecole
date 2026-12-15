import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fr } from "@/i18n/fr";
import { AUDIT_CATEGORIES, actionLabel, auditDetails, isAuditCategory } from "./describe";

/** Toutes les actions écrites dans le journal par le code (`action: "x.y"`, y compris `a ? "x" : "y"`). */
function actionsInCode(): string[] {
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(name) && !name.endsWith(".test.ts")) {
        const text = readFileSync(path, "utf8");
        if (!text.includes("auditLogs")) continue;
        for (const m of text.matchAll(/action:\s*([^,\n]+)/g)) {
          for (const a of m[1].matchAll(/"([a-z_]+\.[a-z_.]+)"/g)) found.add(a[1]);
        }
      }
    }
  };
  walk(join(process.cwd(), "src"));
  return [...found].sort();
}

const like = (value: string, pattern: string) =>
  new RegExp(`^${pattern.replace(/[.]/g, "\.").replace(/%/g, ".*").replace(/_/g, ".")}$`).test(
    value,
  );

describe("journal des opérations : libellés et thèmes", () => {
  const actions = actionsInCode();

  it("trouve les actions du code (garde-fou du test lui-même)", () => {
    expect(actions).toEqual(
      expect.arrayContaining([
        "payment.collect",
        "payment.cancel_approve",
        "payment.cancel_reject",
        "grade.change_after_close",
        "support.open",
        "support.grant",
      ]),
    );
  });

  it("chaque action du code a un libellé français et au moins un thème", () => {
    const missing = actions.filter((a) => actionLabel(a) === a);
    expect(missing).toEqual([]);
    const orphans = actions.filter(
      (a) => !Object.values(AUDIT_CATEGORIES).some((ps) => ps.some((p) => like(a, p))),
    );
    expect(orphans).toEqual([]);
  });

  it("chaque libellé correspond à une action du code (pas de libellé mort)", () => {
    const keys = Object.keys(fr.journal.actions);
    expect(keys.filter((k) => !actions.some((a) => a.split(".").join("_") === k))).toEqual([]);
  });

  it("action inconnue : code brut ; thème : seulement les noms prévus", () => {
    expect(actionLabel("demo.unknown")).toBe("demo.unknown");
    expect(actionLabel("payment.collect")).toBe("Encaissement au guichet");
    expect(isAuditCategory("money")).toBe(true);
    expect(isAuditCategory("constructor")).toBe(false);
    expect(isAuditCategory(undefined)).toBe(false);
  });
});

describe("auditDetails", () => {
  const entry = (
    action: string,
    after: Record<string, unknown> | null,
    before: Record<string, unknown> | null = null,
    entityType = "x",
  ) => auditDetails({ action, entityType, before, after });

  it("paiement : reçu et montant, sans identifiant technique", () => {
    const d = entry("payment.collect", {
      receiptNumber: "SJB-2026-00012",
      amount: 25000,
      method: "cash",
      allocations: [{ invoiceId: "0b1c…" }],
    });
    expect(d).toHaveLength(2);
    expect(d[0]).toBe("Reçu SJB-2026-00012");
    expect(d[1]).toMatch(/^25\s000 FCFA$/);
  });

  it("note changée après clôture : avant → après ; motif d'une réouverture", () => {
    expect(entry("grade.change_after_close", { value: "14" }, { value: "12" })).toEqual([
      "Note : 12 → 14",
    ]);
    expect(entry("period.reopen", { closed: false, reason: "Erreur de saisie" })).toEqual([
      "Motif : Erreur de saisie",
    ]);
  });

  it("rôles en français ; accès Support : date de fin ; page consultée en clair", () => {
    expect(entry("staff.roles", { roles: ["secretary", "teacher"] })).toEqual([
      "Rôles : Secrétaire / surveillant, Enseignant",
    ]);
    expect(entry("support.grant", { expiresAt: "2026-12-16T10:00:00.000Z" })).toEqual([
      "Jusqu'au 16/12/2026 11:00",
    ]);
    expect(entry("support.read", null, null, "students:read")).toEqual(["Page consultée : élèves"]);
    expect(entry("support.read", null, null, "school.image.logo")).toEqual([
      "Page consultée : logo de l'école",
    ]);
    expect(entry("support.read", null, null, "autre:chose")).toEqual([
      "Page consultée : autre:chose",
    ]);
  });

  it("publication : nombre d'élèves ; entrée sans détail : liste vide", () => {
    expect(entry("bulletins.publish", { periodKey: "x", bulletins: 32 })).toEqual(["32 élève(s)"]);
    expect(entry("support.revoke", null)).toEqual([]);
  });
});
