// École pilote primaire, étapes Pa à Pe : barème par matière (H169), moyenne en points (H170),
// matière non notée (H175), appréciations automatiques (H171), rang alphabétique (H173) et décision
// proposée avec rachat (H174), trimestre par mois (H164 à H166), bulletin mensuel (H168), de la grille
// jusqu'au bulletin, au conseil de classe et à l'espace parents.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Principal } from "@/server/auth/permissions";
import { closeDb } from "@/server/db/client";
import {
  createAssessment,
  getCourse,
  listCourses,
  saveGrades,
} from "@/modules/grading/assessments";
import { getBulletins, monthPublication, publishBulletins } from "@/modules/grading/bulletins";
import { getChildBulletins, getPublishedBulletin } from "@/modules/parents/child";
import { requestParentCode, verifyParentCode } from "@/server/auth/parent";
import { FakeSmsProvider } from "@/server/sms";
import { ANNUAL, getCouncil, saveCouncil, validateCouncil } from "@/modules/grading/council";
import { GradingError } from "@/modules/grading/errors";
import { closePeriod, getClassResults } from "@/modules/grading/results";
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

async function evaluate(
  subjectName: string,
  maxScore: number,
  values: Record<string, string>,
  { date = "2026-11-05", kind = "homework" as "homework" | "composition" } = {},
) {
  const id = await createAssessment(director(), ce2Class, subject[subjectName], {
    periodId: t1,
    kind,
    title: subjectName,
    date,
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

describe("Rang sans ex æquo et décision proposée (H173, H174)", () => {
  const primaryRules = {
    ...DEFAULT_GRADING_RULES,
    primaryScale: 10 as const,
    subjectAverage: "allEqual" as const,
    generalAverage: "points" as const,
    mentions: [],
    appreciations: PRIMARY_APPRECIATIONS,
    ranking: "alphabetical" as const,
    decisionThresholds: { promotedFrom: 10, buybackFrom: 9 },
  };

  it("à moyenne égale, l'ordre alphabétique départage ; aucun ex æquo", async () => {
    // ZOE (nom plus loin dans l'alphabet) et CYD obtiennent la même moyenne que ADA (7).
    pupil.ZOE = await enrolled("ZOE", "06 700 40 03");
    pupil.CYD = await enrolled("CYD", "06 700 40 04");
    pupil.DAN = await enrolled("DAN", "06 700 40 05");
    await evaluate("Français", 10, { ZOE: "6", CYD: "4", DAN: "2" });
    await evaluate("Mathématiques", 20, { ZOE: "15", CYD: "10", DAN: "8" });
    await updateGradingRules(director(), primaryRules);

    const results = await getClassResults(director(), ce2Class, t1);
    const ranks = Object.fromEntries(
      results.students.map((s) => [s.lastName, [s.average, s.rank, s.tied]]),
    );
    expect(ranks).toEqual({
      ADA: [7, 1, false],
      ZOE: [7, 2, false],
      BOB: [5.67, 3, false],
      CYD: [4.67, 4, false],
      DAN: [3.33, 5, false],
    });
  });

  it("le conseil reçoit la décision proposée ; validé sans choix, elle est retenue", async () => {
    const council = await getCouncil(director(), ce2Class, ANNUAL);
    const proposed = Object.fromEntries(
      council.students.map((s) => [s.lastName, s.proposedDecision]),
    );
    // 5 et plus : passe ; 4,50 à 4,99 : passe avec rachat ; sinon redouble.
    expect(proposed).toEqual({
      ADA: "promoted",
      BOB: "promoted",
      ZOE: "promoted",
      CYD: "buyback",
      DAN: "repeat",
    });

    // Le conseil change une décision (rachat refusé), les autres restent celles proposées.
    await saveCouncil(director(), ce2Class, ANNUAL, [
      { enrollmentId: pupil.CYD, decision: "repeat" },
      { enrollmentId: pupil.DAN, decision: "buyback" },
    ]);
    const { rows: periods } = await adminQuery<{ id: string }>(
      "select id from periods where academic_year_id = $1 order by position",
      [year],
    );
    await closePeriod(director(), ce2Class, periods[periods.length - 1].id);
    await validateCouncil(director(), ce2Class, ANNUAL);

    const { rows } = await adminQuery<{ last_name: string; decision: string }>(
      `select s.last_name, rc.decision from report_cards rc
       join enrollments e on e.id = rc.enrollment_id join students s on s.id = e.student_id
       where rc.kind = 'annual' and e.class_id = $1 order by s.last_name`,
      [ce2Class],
    );
    expect(rows.map((r) => [r.last_name, r.decision])).toEqual([
      ["ADA", "promoted"],
      ["BOB", "promoted"],
      ["CYD", "repeat"],
      ["DAN", "buyback"],
      ["ZOE", "promoted"],
    ]);

    const set = await getBulletins(director(), ce2Class, ANNUAL);
    expect(set.bulletins.find((b) => b.student.lastName === "DAN")?.decision).toBe("buyback");
  });
});

describe("Trimestre par mois et résultats d'un mois (H164 à H166)", () => {
  it("(octobre + novembre + composition) ÷ 3, matière par matière ; résultats du seul mois d'octobre", async () => {
    await updateGradingRules(director(), {
      ...DEFAULT_GRADING_RULES,
      primaryScale: 10,
      subjectAverage: "monthsAndComposition",
      generalAverage: "points",
      mentions: [],
      ranking: "alphabetical",
    });
    // Français d'ADA : octobre 10, novembre 6 (note déjà saisie), composition de décembre 5.
    await evaluate("Français", 10, { ADA: "10" }, { date: "2026-10-12" });
    await evaluate("Français", 10, { ADA: "5" }, { date: "2026-12-10", kind: "composition" });

    const trimester = await getClassResults(director(), ce2Class, t1);
    expect(trimester.months).toEqual(["2026-10", "2026-11"]);
    expect(trimester.month).toBeNull();
    const ada = trimester.students.find((x) => x.lastName === "ADA")!;
    const french = trimester.subjects.findIndex((x) => x.name === "Français");
    // (10 + 6 + 5) ÷ 3 = 7
    expect(ada.subjects[french].average).toBe(7);

    const october = await getClassResults(director(), ce2Class, t1, "2026-10");
    expect(october.month).toBe("2026-10");
    // En octobre, seul le Français d'ADA est noté : 10 sur 10, 1re ; les autres sans moyenne.
    expect(
      october.students.map((x) => [x.lastName, x.subjects[french].average, x.average, x.rank]),
    ).toEqual([
      ["ADA", 10, 10, 1],
      ["BOB", null, null, null],
      ["CYD", null, null, null],
      ["DAN", null, null, null],
      ["ZOE", null, null, null],
    ]);

    // Un mois inconnu de la période : la période entière.
    expect((await getClassResults(director(), ce2Class, t1, "2027-05")).month).toBeNull();
  });
});

describe("Bulletin mensuel (H168)", () => {
  const bulletinNotices = async () =>
    (
      await adminQuery<{ n: number }>(
        "select count(*)::int as n from pgboss.job where name = 'notifications' and singleton_key like 'bulletin:%'",
      )
    ).rows[0].n;

  it("projet puis publication sans conseil ; publier à nouveau prévient à nouveau (H181)", async () => {
    const draft = await getBulletins(director(), ce2Class, t1, "2026-10");
    expect(draft.published).toBe(false);
    expect(draft.month).toBe("2026-10");
    const ada = draft.bulletins.find((b) => b.student.lastName === "ADA")!;
    expect([ada.month, ada.average, ada.rank]).toEqual(["2026-10", 10, 1]);
    expect(await monthPublication(director(), ce2Class, t1, "2026-10")).toBeNull();

    const before = await bulletinNotices();
    expect(await publishBulletins(director(), ce2Class, t1, "2026-10")).toBe(5);
    expect(await bulletinNotices()).toBe(before + 5);
    expect(await monthPublication(director(), ce2Class, t1, "2026-10")).toBeInstanceOf(Date);
    // Les premiers messages sont partis (le worker les a traités) ; la correction en programme d'autres.
    await adminQuery(
      "update pgboss.job set state = 'completed' where name = 'notifications' and singleton_key like 'bulletin:%'",
    );
    expect(await publishBulletins(director(), ce2Class, t1, "2026-10")).toBe(5);
    expect(await bulletinNotices()).toBe(before + 10);

    const { rows } = await adminQuery<{ kind: string; month: string; n: number }>(
      `select kind::text, month, count(*)::int as n from report_cards
       where month is not null and published_at is not null group by 1, 2`,
    );
    expect(rows).toEqual([{ kind: "month", month: "2026-10", n: 5 }]);
    const published = await getBulletins(director(), ce2Class, t1, "2026-10");
    expect(published.published).toBe(true);
  });

  it("mois sans note : refusé ; la fiche du trimestre reste distincte", async () => {
    await expect(publishBulletins(director(), ce2Class, t1, "2027-01")).rejects.toSatisfy(
      (e: unknown) => e instanceof GradingError && e.code === "monthNotFound",
    );
    // Le trimestre exige toujours le conseil validé.
    await expect(publishBulletins(director(), ce2Class, t1)).rejects.toSatisfy(
      (e: unknown) => e instanceof GradingError && e.code === "councilNotValidated",
    );
  });

  it("le parent voit le bulletin du mois de son enfant, jamais celui d'un autre", async () => {
    const sms = new FakeSmsProvider();
    const at = new Date("2026-11-23T08:00:00Z");
    await requestParentCode("06 700 40 01", sms, at);
    const login = await verifyParentCode("06 700 40 01", sms.sent[0].body.match(/\d{6}/)![0], at);
    if (!login.ok) throw new Error("connexion parent impossible");
    const parent = login.principal;

    const list = await getChildBulletins(parent, pupil.ADA);
    expect(list.bulletins.map((b) => b.label)).toEqual(["Bulletin du mois — octobre 2026"]);
    const mine = await getPublishedBulletin(parent, list.bulletins[0].reportCardId);
    expect(mine?.bulletin.student.lastName).toBe("ADA");

    const { rows } = await adminQuery<{ id: string }>(
      "select id from report_cards where enrollment_id = $1 and month = '2026-10'",
      [pupil.BOB],
    );
    expect(await getPublishedBulletin(parent, rows[0].id)).toBeNull();
  });
});
