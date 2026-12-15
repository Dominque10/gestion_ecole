// École pilote primaire, étapes Pa et Pb : barème par matière (H169), moyenne en points (H170),
// matière non notée (H175), appréciations automatiques (H171), de la grille jusqu'au bulletin.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Principal } from "@/server/auth/permissions";
import { closeDb } from "@/server/db/client";
import {
  createAssessment,
  getCourse,
  listCourses,
  saveGrades,
} from "@/modules/grading/assessments";
import { getBulletins } from "@/modules/grading/bulletins";
import { GradingError } from "@/modules/grading/errors";
import { getClassResults } from "@/modules/grading/results";
import { DEFAULT_GRADING_RULES, PRIMARY_APPRECIATIONS } from "@/modules/grading/rules";
import { updateGradingRules } from "@/modules/grading/settings";
import { createClass } from "@/modules/settings/classes";
import { addDefaultGrid, getGrid, saveGrid } from "@/modules/settings/coefficients";
import { addDefaultLevels, listLevels, listSubjects } from "@/modules/settings/levels";
import { activateYear, createYear } from "@/modules/settings/years";
import { assignClass, preEnroll, validateEnrollment } from "@/modules/students/enrollments";
import { createStudent } from "@/modules/students/students";
import { adminQuery, createSchoolWithDirector, createSuperadmin, resetDatabase } from "./helpers";

let school: { schoolId: string; directorId: string };
const director = (): Principal => ({
  userId: school.directorId,
  schoolId: school.schoolId,
  roles: ["director"],
  isSuperadmin: false,
});

let year: string;
let ce2: string;
let ce2Class: string;
let t1: string;
let key: { academicYearId: string; levelId: string; series: string };
const subject: Record<string, string> = {};
const pupil: Record<string, string> = {};

async function enrolled(lastName: string, phone: string) {
  const student = await createStudent(director(), {
    student: {
      lastName,
      firstNames: "Test",
      sex: "M",
      birthDate: "",
      birthPlace: "",
      nationality: "",
      previousSchool: "",
    },
    guardian: { fullName: "Parent", phone, otherPhone: "", relationship: "" },
  });
  const enrollment = await preEnroll(director(), {
    studentId: student.id,
    academicYearId: year,
    levelId: ce2,
  });
  await validateEnrollment(director(), enrollment);
  await assignClass(director(), enrollment, ce2Class);
  return enrollment;
}

async function evaluate(subjectName: string, maxScore: number, values: Record<string, string>) {
  const id = await createAssessment(director(), ce2Class, subject[subjectName], {
    periodId: t1,
    kind: "homework",
    title: subjectName,
    date: "2026-11-05",
    maxScore,
  });
  await saveGrades(
    director(),
    id,
    Object.entries(values).map(([name, value]) => ({
      enrollmentId: pupil[name],
      expected: "",
      value,
    })),
  );
}

beforeAll(async () => {
  await resetDatabase();
  const superadminId = await createSuperadmin();
  school = await createSchoolWithDirector(superadminId, "primaire");
  await updateGradingRules(director(), {
    ...DEFAULT_GRADING_RULES,
    primaryScale: 10,
    subjectAverage: "allEqual",
    mentions: [],
  });
  await addDefaultLevels(director(), "primary");
  ce2 = (await listLevels(director())).find((l) => l.name === "CE2")!.id;
  year = await createYear(director(), {
    label: "2026-2027",
    startDate: "2026-10-01",
    endDate: "2027-06-30",
    periodKind: "trimester",
  });
  key = { academicYearId: year, levelId: ce2, series: "" };
  await addDefaultGrid(director(), key);
  for (const s of await listSubjects(director())) subject[s.name] = s.id;
  // Français sur 10 ; Mathématiques sur 20, compte pour deux ; Dessin affiché sans note.
  await saveGrid(director(), key, [
    { subjectId: subject["Français"], coefficient: 1 },
    { subjectId: subject["Mathématiques"], coefficient: 2, maxScore: 20 },
    { subjectId: subject["Dessin"], coefficient: 1, graded: false, optional: true },
  ]);
  ce2Class = await createClass(director(), year, {
    levelId: ce2,
    series: "",
    name: "CE2",
    capacity: "",
    headTeacherId: "",
  });
  await activateYear(director(), year);
  const { rows } = await adminQuery<{ id: string }>(
    "select id from periods where academic_year_id = $1 order by position",
    [year],
  );
  t1 = rows[0].id;
  pupil.ADA = await enrolled("ADA", "06 700 40 01");
  pupil.BOB = await enrolled("BOB", "06 700 40 02");
  await evaluate("Français", 10, { ADA: "6", BOB: "8" });
  await evaluate("Mathématiques", 20, { ADA: "15", BOB: "9" });
});

afterAll(async () => {
  await closeDb();
});

describe("Grille : barème par matière et matière non notée", () => {
  it("enregistre le barème et « non notée » ; une matière non notée n'est jamais facultative", async () => {
    const grid = Object.fromEntries(
      (await getGrid(director(), key)).map((r) => [
        r.subjectId,
        [r.maxScore, r.graded, r.optional],
      ]),
    );
    expect(grid).toEqual({
      [subject["Français"]]: [null, true, false],
      [subject["Mathématiques"]]: [20, true, false],
      [subject["Dessin"]]: [null, false, false],
    });
  });

  it("refuse un barème hors 1-100", async () => {
    await expect(
      saveGrid(director(), key, [{ subjectId: subject["Français"], coefficient: 1, maxScore: 0 }]),
    ).rejects.toThrow();
    await expect(
      adminQuery("update level_subjects set max_score = 101 where level_id = $1", [ce2]),
    ).rejects.toThrow(/level_subjects_max_score/);
  });
});

describe("Notes d'une matière non notée ou à barème propre", () => {
  it("la matière non notée n'apparaît pas dans les matières à noter et refuse une évaluation", async () => {
    const names = (await listCourses(director())).map((c) => c.subjectName);
    expect(names).toContain("Mathématiques");
    expect(names).not.toContain("Dessin");
    await expect(
      createAssessment(director(), ce2Class, subject["Dessin"], {
        periodId: t1,
        kind: "homework",
        title: "",
        date: "2026-11-05",
        maxScore: 10,
      }),
    ).rejects.toSatisfy((e: unknown) => e instanceof GradingError && e.code === "subjectNotGraded");
  });

  it("une nouvelle évaluation propose le barème de la matière", async () => {
    expect((await getCourse(director(), ce2Class, subject["Mathématiques"])).defaultMaxScore).toBe(
      20,
    );
    expect((await getCourse(director(), ce2Class, subject["Français"])).defaultMaxScore).toBe(10);
  });
});

describe("Résultats", () => {
  it("par défaut (pondérée) : Mathématiques ramenée sur 10, coefficient 2", async () => {
    const results = await getClassResults(director(), ce2Class, t1);
    expect(results.subjects.map((s) => [s.maxScore, s.graded])).toEqual([
      [20, true],
      [null, true],
      [null, false],
    ]);
    // ADA : (7,5 × 2 + 6) / 3 = 7 ; BOB : (4,5 × 2 + 8) / 3 = 5,67
    expect(
      results.students.map((s) => [s.lastName, s.subjects.map((x) => x.average), s.average]),
    ).toEqual([
      ["ADA", [15, 6, null], 7],
      ["BOB", [9, 8, null], 5.67],
    ]);
  });

  it("en points : total des points ÷ nombre de matières (H170)", async () => {
    await updateGradingRules(director(), {
      ...DEFAULT_GRADING_RULES,
      primaryScale: 10,
      subjectAverage: "allEqual",
      generalAverage: "points",
      mentions: [],
    });
    const results = await getClassResults(director(), ce2Class, t1);
    // ADA : (15 + 6) / 3 = 7 ; BOB : (9 + 8) / 3 = 5,67 — même résultat, une matière sur 20 comptant pour 2.
    expect(
      results.students.map((s) => [s.lastName, s.totalPoints, s.totalCoefficients, s.average]),
    ).toEqual([
      ["ADA", 21, 3, 7],
      ["BOB", 17, 3, 5.67],
    ]);
  });
});

describe("Appréciations automatiques (H171)", () => {
  it("une par matière (grille de son barème) et une pour la moyenne générale, jusqu'au bulletin", async () => {
    await updateGradingRules(director(), {
      ...DEFAULT_GRADING_RULES,
      primaryScale: 10,
      subjectAverage: "allEqual",
      generalAverage: "points",
      mentions: [],
      appreciations: PRIMARY_APPRECIATIONS,
    });
    const results = await getClassResults(director(), ce2Class, t1);
    // ADA : Mathématiques 15 sur 20 (grille sur 20), Français 6 sur 10, moyenne 7 sur 10.
    // BOB : Mathématiques 9 sur 20, Français 8 sur 10, moyenne 5,67 sur 10.
    expect(
      results.students.map((s) => [
        s.lastName,
        s.subjects.map((x) => x.appreciation),
        s.appreciation,
      ]),
    ).toEqual([
      ["ADA", ["Très bien", "Assez bien", null], "Bien"],
      ["BOB", ["Insuffisant", "Bien", null], "Passable"],
    ]);

    const set = await getBulletins(director(), ce2Class, t1);
    const ada = set.bulletins.find((b) => b.student.lastName === "ADA")!;
    expect(ada.appreciation).toBe("Bien");
    expect(ada.subjects.map((x) => [x.name, x.appreciation])).toEqual([
      ["Mathématiques", "Très bien"],
      ["Français", "Assez bien"],
      ["Dessin", null],
    ]);
  });
});
