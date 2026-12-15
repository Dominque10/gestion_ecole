// Journal des opérations (lecture du directeur) et écran de l'accès Support (décision A7).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { login } from "@/server/auth/core";
import { hashPassword } from "@/server/auth/password";
import { ForbiddenError, type Principal } from "@/server/auth/permissions";
import { getSupportAccess, grantSupportAccess, revokeSupportAccess } from "@/server/auth/support";
import { closeDb } from "@/server/db/client";
import { JOURNAL_PAGE_SIZE, listJournal } from "@/modules/audit/journal";
import { addDefaultLevels, listLevels } from "@/modules/settings/levels";
import { activateYear, createYear } from "@/modules/settings/years";
import { preEnroll, validateEnrollment } from "@/modules/students/enrollments";
import { createStudent } from "@/modules/students/students";
import { adminQuery, createSchoolWithDirector, createSuperadmin, resetDatabase } from "./helpers";

const PASSWORD = "Bonjour-Brazza-2026";
type School = { schoolId: string; directorId: string };
let superadminId: string;
let a: School;
let b: School;
const director = (s: School): Principal => ({
  userId: s.directorId,
  schoolId: s.schoolId,
  roles: ["director"],
  isSuperadmin: false,
});

beforeAll(async () => {
  await resetDatabase();
  superadminId = await createSuperadmin();
  await adminQuery(
    "update users set name = 'Équipe Support', email = $2, password_hash = $3 where id = $1",
    [superadminId, "support@plateforme.cg", await hashPassword(PASSWORD)],
  );
  a = await createSchoolWithDirector(superadminId, "jrn");
  b = await createSchoolWithDirector(superadminId, "autre");
});

afterAll(async () => {
  await closeDb();
});

describe("Accès du support (écran du directeur)", () => {
  it("au départ : aucun accès ; le compte Support est proposé (nom seulement)", async () => {
    expect(await getSupportAccess(director(a))).toEqual({
      accounts: [{ userId: superadminId, name: "Équipe Support" }],
      grants: [],
    });
  });

  it("accordé : en cours, avec sa fin et le directeur qui l'a accordé ; retiré : terminé", async () => {
    const now = new Date();
    const until = await grantSupportAccess(director(a), superadminId, 8, now);
    expect((await getSupportAccess(director(a), now)).grants).toEqual([
      {
        userId: superadminId,
        name: "Équipe Support",
        expiresAt: until,
        active: true,
        grantedBy: "Directeur jrn",
      },
    ]);
    // L'autre école ne voit rien.
    expect((await getSupportAccess(director(b))).grants).toEqual([]);

    const r = await login({
      schoolCode: "jrn",
      identifier: "support@plateforme.cg",
      password: PASSWORD,
    });
    expect(r.ok).toBe(true);

    await revokeSupportAccess(director(a), superadminId);
    expect((await getSupportAccess(director(a))).grants[0].active).toBe(false);
  });

  it("seul le directeur voit cet écran", async () => {
    await expect(getSupportAccess({ ...director(a), roles: ["secretary"] })).rejects.toThrow(
      ForbiddenError,
    );
  });
});

describe("Journal des opérations", () => {
  it("le plus récent d'abord, avec l'auteur et le libellé ; connexion du support tracée", async () => {
    const { entries } = await listJournal(director(a), { category: "support" });
    expect(entries.map((e) => [e.label, e.actor, e.actorIsSupport])).toEqual([
      ["Accès du support retiré", "Directeur jrn", false],
      ["Connexion du support", "Équipe Support", true],
      ["Accès du support accordé", "Directeur jrn", false],
    ]);
    expect(entries[2].details[0]).toMatch(/^Jusqu'au \d\d\/\d\d\/\d{4} \d\d:\d\d$/);
  });

  it("l'élève concerné est nommé ; le thème filtre ; une autre école ne voit rien", async () => {
    await addDefaultLevels(director(a), "college");
    const level = (await listLevels(director(a)))[0].id;
    const year = await createYear(director(a), {
      label: "2026-2027",
      startDate: "2026-10-01",
      endDate: "2027-06-30",
      periodKind: "trimester",
    });
    await activateYear(director(a), year);
    const s = await createStudent(director(a), {
      student: {
        lastName: "MAVOUNGOU",
        firstNames: "Grâce",
        sex: "F",
        birthDate: "",
        birthPlace: "",
        nationality: "",
        previousSchool: "",
      },
      guardian: { fullName: "Parent", phone: "06 640 00 01", otherPhone: "", relationship: "" },
    });
    const enrollment = await preEnroll(director(a), {
      studentId: s.id,
      academicYearId: year,
      levelId: level,
    });
    await validateEnrollment(director(a), enrollment);

    const students = await listJournal(director(a), { category: "students" });
    expect(students.entries[0]).toMatchObject({
      label: "Inscription validée",
      subject: "MAVOUNGOU Grâce",
    });
    expect(students.entries.every((e) => e.action.startsWith("enrollment."))).toBe(true);
    const all = await listJournal(director(a));
    expect(all.entries.map((e) => e.action)).toEqual(
      expect.arrayContaining(["enrollment.validate", "support.grant", "year.activate"]),
    );
    expect((await listJournal(director(b))).entries).toEqual([]);
  });

  it("page par page ; réservé au directeur", async () => {
    await adminQuery(
      `insert into audit_logs (school_id, actor_user_id, action, entity_type, created_at)
       select $1, $2, 'cash.close', 'cash_closure', now() - make_interval(mins => g)
       from generate_series(1, ${JOURNAL_PAGE_SIZE + 5}) g`,
      [b.schoolId, b.directorId],
    );
    const first = await listJournal(director(b));
    expect(first).toMatchObject({ page: 1, hasMore: true });
    expect(first.entries).toHaveLength(JOURNAL_PAGE_SIZE);
    const second = await listJournal(director(b), { page: 2 });
    expect(second).toMatchObject({ page: 2, hasMore: false });
    expect(second.entries).toHaveLength(5);
    expect(second.entries[0].createdAt < first.entries.at(-1)!.createdAt).toBe(true);

    for (const role of ["secretary", "accountant", "teacher", "support"] as const) {
      await expect(listJournal({ ...director(a), roles: [role] })).rejects.toThrow(ForbiddenError);
    }
  });
});
