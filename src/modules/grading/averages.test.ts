import { describe, expect, it } from "vitest";
import {
  annualAverage,
  appreciationFor,
  computeAnnualResults,
  computeMonthResults,
  computePeriodResults,
  mentionFor,
  monthsOf,
  proposeDecision,
  rankAverages,
  roundAverage,
  subjectAverage,
  type AssessmentInfo,
  type StudentGrades,
} from "./averages";
import type { GradeValue } from "./grade-input";
import { DEFAULT_GRADING_RULES, PRIMARY_APPRECIATIONS, type GradingRules } from "./rules";

const rules = (overrides: Partial<GradingRules> = {}): GradingRules => ({
  ...DEFAULT_GRADING_RULES,
  ...overrides,
});
const s = (score: number): GradeValue => ({ status: "scored", score });
const ABSENT: GradeValue = { status: "absent" };
const EXCUSED: GradeValue = { status: "excused" };
const a = (
  id: string,
  kind: AssessmentInfo["kind"],
  maxScore = 20,
  subjectId = "m",
  date = "2026-10-15",
): AssessmentInfo => ({
  id,
  subjectId,
  kind,
  maxScore,
  date,
});

describe("Arrondi", () => {
  it("au centième, au dixième, ou tronqué ; sans erreur de virgule flottante", () => {
    expect(roundAverage(12.345, "hundredth")).toBe(12.35);
    expect(roundAverage(1.005, "hundredth")).toBe(1.01);
    expect(roundAverage(12.344, "hundredth")).toBe(12.34);
    expect(roundAverage(12.35, "tenth")).toBe(12.4);
    expect(roundAverage(12.349, "hundredthTruncated")).toBe(12.34);
    expect(roundAverage(13.7222, "hundredth")).toBe(13.72);
  });
});

describe("Moyenne d'une matière", () => {
  const list = [a("i1", "quiz"), a("d1", "homework", 10), a("c1", "composition")];

  it("(moyenne des interrogations et devoirs + composition) / 2 ; notes ramenées sur 20", () => {
    // 14 et 7/10 (= 14) → 14 ; composition 11 → (14 + 11) / 2 = 12,5
    expect(subjectAverage(rules(), 20, list, { i1: s(14), d1: s(7), c1: s(11) })).toBe(12.5);
  });

  it("poids de la composition réglable", () => {
    // (14 + 2 × 11) / 3 = 12
    expect(
      subjectAverage(rules({ compositionWeight: 2 }), 20, list, { i1: s(14), d1: s(7), c1: s(11) }),
    ).toBe(12);
  });

  it("absent : non compté, ou 0 selon la règle ; dispensé : jamais compté", () => {
    const grades = { i1: ABSENT, d1: s(5), c1: s(9) }; // devoirs : 10 seul
    expect(subjectAverage(rules(), 20, list, grades)).toBe(9.5);
    expect(subjectAverage(rules({ absence: "zero" }), 20, list, grades)).toBe(7);
    expect(
      subjectAverage(rules({ absence: "zero" }), 20, list, { i1: EXCUSED, d1: s(5), c1: s(9) }),
    ).toBe(9.5);
  });

  it("élève sans la composition (absent non compté) : ses devoirs seuls", () => {
    expect(subjectAverage(rules(), 20, list, { i1: s(12), d1: s(8), c1: ABSENT })).toBe(14);
  });

  it("classe sans composition : ce qui existe, ou la partie manquante à 0 (règle de l'école)", () => {
    const noComposition = [a("i1", "quiz")];
    expect(subjectAverage(rules(), 20, noComposition, { i1: s(15) })).toBe(15);
    expect(
      subjectAverage(rules({ missingPart: "countZero" }), 20, noComposition, { i1: s(15) }),
    ).toBe(7.5);
    const onlyComposition = [a("c1", "composition")];
    expect(
      subjectAverage(rules({ missingPart: "countZero" }), 20, onlyComposition, { c1: s(15) }),
    ).toBe(7.5);
  });

  it("toutes les notes comptent autant (règle de l'école)", () => {
    expect(
      subjectAverage(rules({ subjectAverage: "allEqual" }), 20, list, {
        i1: s(14),
        d1: s(7),
        c1: s(11),
      }),
    ).toBe(13);
  });

  it("aucune note : non notée", () => {
    expect(subjectAverage(rules(), 20, list, { i1: ABSENT, c1: EXCUSED })).toBeNull();
  });

  it("barème de l'école sur 10 (primaire)", () => {
    expect(subjectAverage(rules(), 10, [a("c1", "composition")], { c1: s(15) })).toBe(7.5);
  });
});

describe("Rang", () => {
  const items = [
    { key: "a", average: 15, exact: 15 },
    { key: "b", average: 12, exact: 12.004 },
    { key: "c", average: 12, exact: 11.996 },
    { key: "d", average: 10, exact: 10 },
    { key: "e", average: null, exact: null },
  ];
  const ranks = (mode: GradingRules["ranking"]) =>
    Object.fromEntries(
      [...rankAverages(items, mode)].map(([k, v]) => [k, `${v.rank}${v.tied ? " ex" : ""}`]),
    );

  it("ex æquo : 1er, 2e ex, 2e ex, 4e (décision D10) ; un non classé n'a pas de rang", () => {
    expect(ranks("competition")).toEqual({ a: "1", b: "2 ex", c: "2 ex", d: "4" });
  });
  it("variante 1, 2, 2, 3", () => {
    expect(ranks("dense")).toEqual({ a: "1", b: "2 ex", c: "2 ex", d: "3" });
  });
  it("variante : départage par la moyenne exacte", () => {
    expect(ranks("tiebreak")).toEqual({ a: "1", b: "2", c: "3", d: "4" });
  });
});

describe("Mentions", () => {
  it("seuils sur 20, divisés par 2 pour un barème sur 10 (hypothèse H72)", () => {
    expect(mentionFor(rules(), 20, 16)).toBe("Félicitations");
    expect(mentionFor(rules(), 20, 13.99)).toBe("Tableau d'honneur");
    expect(mentionFor(rules(), 20, 11.99)).toBeNull();
    expect(mentionFor(rules(), 10, 7)).toBe("Encouragements");
    expect(mentionFor(rules(), 20, null)).toBeNull();
  });
});

describe("Moyenne générale", () => {
  // Maths 12,345 (coef 4) et Français 10,005 (coef 3), toutes notes égales.
  const subjects = [
    { subjectId: "m", coefficient: 4, optional: false },
    { subjectId: "f", coefficient: 3, optional: false },
  ];
  const assessments = [
    a("m1", "quiz"),
    a("m2", "quiz"),
    a("f1", "quiz", 20, "f"),
    a("f2", "quiz", 20, "f"),
  ];
  const student = {
    enrollmentId: "x",
    grades: { m1: s(12.34), m2: s(12.35), f1: s(10), f2: s(10.01) },
  };
  const compute = (r: GradingRules) =>
    computePeriodResults({ rules: r, scale: 20, subjects, assessments, students: [student] })
      .students[0];

  it("à partir des moyennes de matière arrondies (décision D13) : 79,43 / 7 = 11,35", () => {
    const result = compute(rules({ subjectAverage: "allEqual" }));
    expect(result.subjects.map((x) => x.average)).toEqual([12.35, 10.01]);
    expect(result.totalPoints).toBeCloseTo(79.43, 10);
    expect(result.totalCoefficients).toBe(7);
    expect(result.average).toBe(11.35);
  });

  it("ou des moyennes exactes (réglage) : 79,395 / 7 = 11,34", () => {
    expect(
      compute(rules({ subjectAverage: "allEqual", generalAverageBase: "exactSubjects" })).average,
    ).toBe(11.34);
  });

  describe("matière facultative", () => {
    const withOptional = [...subjects, { subjectId: "d", coefficient: 2, optional: true }];
    const base = [
      a("m1", "composition"),
      a("f1", "composition", 20, "f"),
      a("d1", "composition", 20, "d"),
    ];
    const grades = (drawing: number) => ({
      enrollmentId: "x",
      grades: { m1: s(12), f1: s(10), d1: s(drawing) },
    });
    const run = (r: GradingRules, drawing: number) =>
      computePeriodResults({
        rules: r,
        scale: 20,
        subjects: withOptional,
        assessments: base,
        students: [grades(drawing)],
      }).students[0];

    it("seuls les points au-dessus de 10 s'ajoutent ; elle ne fait jamais baisser la moyenne (D10)", () => {
      // (48 + 30 + (14 − 10) × 2) / 7 = 86 / 7 = 12,29
      expect(run(rules(), 14).average).toBe(12.29);
      expect(run(rules(), 14).subjects[2].points).toBe(8);
      // Dessin 6 : aucun point, aucune baisse : 78 / 7 = 11,14
      expect(run(rules(), 6).average).toBe(11.14);
    });
    it("variantes : comptée normalement, ou hors moyenne", () => {
      expect(run(rules({ optionalSubjects: "normal" }), 6).average).toBe(10); // (48 + 30 + 12) / 9
      expect(run(rules({ optionalSubjects: "excluded" }), 18).average).toBe(11.14);
    });
  });

  describe("élève sans aucune note dans une matière notée", () => {
    const list = [a("m1", "composition"), a("f1", "composition", 20, "f")];
    const pupils: StudentGrades[] = [
      { enrollmentId: "x", grades: { m1: s(12) } },
      { enrollmentId: "y", grades: { m1: s(10), f1: s(10) } },
    ];
    const run = (mode: GradingRules["emptySubject"]) =>
      computePeriodResults({
        rules: rules({ emptySubject: mode }),
        scale: 20,
        subjects,
        assessments: list,
        students: pupils,
      }).students[0];

    it("matière exclue (décision D13) : 12, et l'élève reste classé", () => {
      expect(run("excluded")).toMatchObject({ average: 12, rank: 1 });
      expect(run("excluded").subjects[1]).toMatchObject({ average: null, points: null });
    });
    it("variantes : comptée 0, ou non classé", () => {
      expect(run("zero").average).toBe(6.86); // 48 / 7
      expect(run("unranked")).toMatchObject({ average: null, rank: null, mention: null });
    });
    it("une matière jamais évaluée dans la classe est ignorée pour tous", () => {
      const onlyMaths = [a("m1", "composition")];
      const result = computePeriodResults({
        rules: rules({ emptySubject: "zero" }),
        scale: 20,
        subjects,
        assessments: onlyMaths,
        students: [{ enrollmentId: "x", grades: { m1: s(12) } }],
      });
      expect(result.students[0]).toMatchObject({ average: 12, totalCoefficients: 4 });
    });
  });
});

describe("Cas de référence construit (en attendant ceux du porteur du projet)", () => {
  // 6e, règles par défaut. Maths coef 4 ; Français coef 3 ; Anglais coef 2 ; Dessin facultatif coef 1.
  const subjects = [
    { subjectId: "maths", coefficient: 4, optional: false },
    { subjectId: "francais", coefficient: 3, optional: false },
    { subjectId: "anglais", coefficient: 2, optional: false },
    { subjectId: "dessin", coefficient: 1, optional: true },
  ];
  const assessments = [
    a("m-i1", "quiz", 20, "maths"),
    a("m-d1", "homework", 10, "maths"),
    a("m-c", "composition", 20, "maths"),
    a("f-d1", "homework", 20, "francais"),
    a("f-c", "composition", 40, "francais"),
    a("an-i1", "quiz", 20, "anglais"),
    a("de-d1", "homework", 20, "dessin"),
  ];
  const students: StudentGrades[] = [
    {
      // Maths (14 + 14)/2 = 14 → (14 + 11)/2 = 12,5 ; Français (12 + 13)/2 = 12,5 ; Anglais 15 ;
      // Dessin 16 → +6 points. (50 + 37,5 + 30 + 6) / 9 = 13,72
      enrollmentId: "ADA",
      grades: {
        "m-i1": s(14),
        "m-d1": s(7),
        "m-c": s(11),
        "f-d1": s(12),
        "f-c": s(26),
        "an-i1": s(15),
        "de-d1": s(16),
      },
    },
    {
      // Maths : absent à l'interrogation → 10 → (10 + 9)/2 = 9,5 ; Français : dispensé du devoir → 15 ;
      // Anglais 11 ; Dessin 6 → 0 point. (38 + 45 + 22) / 9 = 11,67
      enrollmentId: "BOB",
      grades: {
        "m-i1": ABSENT,
        "m-d1": s(5),
        "m-c": s(9),
        "f-d1": EXCUSED,
        "f-c": s(30),
        "an-i1": s(11),
        "de-d1": s(6),
      },
    },
    {
      // Maths (13 + 13)/2 = 13 → (13 + 12,5)/2 = 12,75 ; Français (13 + 12,25)/2 = 12,625 → 12,63 ;
      // Anglais : absente → non notée, exclue. (51 + 37,89) / 7 = 12,70
      enrollmentId: "CHLOE",
      grades: {
        "m-i1": s(13),
        "m-d1": s(6.5),
        "m-c": s(12.5),
        "f-d1": s(13),
        "f-c": s(24.5),
        "an-i1": ABSENT,
      },
    },
  ];
  const results = computePeriodResults({
    rules: rules(),
    scale: 20,
    subjects,
    assessments,
    students,
  });
  const by = (id: string) => results.students.find((r) => r.enrollmentId === id)!;

  it("moyennes par matière", () => {
    expect(by("ADA").subjects.map((x) => x.average)).toEqual([12.5, 12.5, 15, 16]);
    expect(by("BOB").subjects.map((x) => x.average)).toEqual([9.5, 15, 11, 6]);
    expect(by("CHLOE").subjects.map((x) => x.average)).toEqual([12.75, 12.63, null, null]);
  });

  it("moyennes générales, rangs et mentions", () => {
    expect(results.students.map((r) => [r.enrollmentId, r.average, r.rank, r.mention])).toEqual([
      ["ADA", 13.72, 1, "Tableau d'honneur"],
      ["BOB", 11.67, 3, null],
      ["CHLOE", 12.7, 2, "Tableau d'honneur"],
    ]);
  });

  it("moyenne de la classe, plus forte et plus faible ; statistiques par matière", () => {
    expect(results.classStats).toEqual({ average: 12.7, highest: 13.72, lowest: 11.67 });
    expect(results.subjectStats[0]).toEqual({
      subjectId: "maths",
      average: 11.58,
      highest: 12.75,
      lowest: 9.5,
    });
    expect(results.subjectStats[2]).toEqual({
      subjectId: "anglais",
      average: 13,
      highest: 15,
      lowest: 11,
    });
  });
});

describe("Moyenne annuelle", () => {
  it("moyenne des trimestres, chacun pèse autant (D10) ; un trimestre sans moyenne est laissé de côté", () => {
    expect(annualAverage(rules(), [12, 14, 13])).toBe(13);
    expect(annualAverage(rules(), [12, null, 13])).toBe(12.5);
    expect(annualAverage(rules(), [null, null])).toBeNull();
  });
  it("variante : le dernier compte double", () => {
    expect(annualAverage(rules({ annualAverage: "lastDouble" }), [12, 14, 13])).toBe(13);
    expect(annualAverage(rules({ annualAverage: "lastDouble" }), [10, 10, 16])).toBe(13);
  });
  it("rang et mention annuels", () => {
    const result = computeAnnualResults({
      rules: rules(),
      scale: 20,
      students: [
        { enrollmentId: "x", periods: [13.72, 14.1, 12.5] },
        { enrollmentId: "y", periods: [11.67, 12, 12.01] },
      ],
    });
    expect(result.students.map((r) => [r.average, r.rank, r.mention])).toEqual([
      [13.44, 1, "Tableau d'honneur"],
      [11.89, 2, null],
    ]);
    expect(result.classStats).toEqual({ average: 12.67, highest: 13.44, lowest: 11.89 });
  });
});

describe("Barème par matière et moyenne en points (école pilote primaire, H169, H170, H175)", () => {
  // Primaire sur 10 : Dictée sur 10, Calcul écrit sur 20 (compte pour 2), Expression écrite sur 12,
  // Anglais non noté.
  const subjects = [
    { subjectId: "dictee", coefficient: 1, optional: false },
    { subjectId: "calcul", coefficient: 2, optional: false, maxScore: 20 },
    { subjectId: "expression", coefficient: 1, optional: false, maxScore: 12 },
    { subjectId: "anglais", coefficient: 1, optional: false, graded: false },
  ];
  const assessments = [
    a("d1", "quiz", 10, "dictee"),
    a("c1", "quiz", 20, "calcul"),
    a("e1", "quiz", 12, "expression"),
    a("x1", "quiz", 10, "anglais"),
  ];
  const student = { enrollmentId: "x", grades: { d1: s(6), c1: s(14), e1: s(9), x1: s(10) } };
  const run = (r: GradingRules) =>
    computePeriodResults({ rules: r, scale: 10, subjects, assessments, students: [student] })
      .students[0];

  it("chaque matière garde son barème ; la matière non notée reste vide", () => {
    const result = run(rules({ subjectAverage: "allEqual" }));
    expect(result.subjects.map((x) => x.average)).toEqual([6, 14, 9, null]);
    expect(result.subjects[3].points).toBeNull();
  });

  it("mode « points » : total des points ÷ nombre de matières = (6 + 14 + 9) / 4 = 7,25", () => {
    const result = run(rules({ subjectAverage: "allEqual", generalAverage: "points" }));
    expect(result.totalPoints).toBe(29);
    expect(result.totalCoefficients).toBe(4);
    expect(result.average).toBe(7.25);
  });

  it("mode pondéré (par défaut) : chaque moyenne ramenée sur 10 : (6 + 7 × 2 + 7,5) / 4 = 6,88", () => {
    const result = run(rules({ subjectAverage: "allEqual" }));
    expect(result.totalPoints).toBe(27.5);
    expect(result.average).toBe(6.88);
  });

  it("CP : 7 matières sur 10, total ÷ 7 ; la moyenne (5) est atteinte avec 35 points", () => {
    const cp = Array.from({ length: 7 }, (_, i) => ({
      subjectId: `m${i}`,
      coefficient: 1,
      optional: false,
    }));
    const list = cp.map((m) => a(`${m.subjectId}-1`, "quiz", 10, m.subjectId));
    const grades = Object.fromEntries(list.map((x) => [x.id, s(5)]));
    const result = computePeriodResults({
      rules: rules({ subjectAverage: "allEqual", generalAverage: "points" }),
      scale: 10,
      subjects: cp,
      assessments: list,
      students: [{ enrollmentId: "x", grades }],
    }).students[0];
    expect(result.totalPoints).toBe(35);
    expect(result.average).toBe(5);
  });

  it("une matière sans barème propre suit le barème de l'école : résultats inchangés", () => {
    const plain = [{ subjectId: "m", coefficient: 3, optional: false }];
    const result = computePeriodResults({
      rules: rules({ subjectAverage: "allEqual" }),
      scale: 20,
      subjects: plain,
      assessments: [a("m1", "quiz", 10)],
      students: [{ enrollmentId: "x", grades: { m1: s(7) } }],
    }).students[0];
    expect(result.subjects[0].average).toBe(14);
    expect(result.average).toBe(14);
  });
});

describe("Appréciations automatiques (école pilote primaire, H171)", () => {
  const primary = rules({ appreciations: PRIMARY_APPRECIATIONS });
  const on10 = (value: number) => appreciationFor(primary, 10, value);
  const on20 = (value: number) => appreciationFor(primary, 20, value);

  it("exemples du directeur : 7,50 et 8,67 sur 10 donnent « Bien » (partie entière)", () => {
    expect(on10(7.5)).toBe("Bien");
    expect(on10(8.67)).toBe("Bien");
  });

  it("grille sur 10 : chaque niveau à sa limite basse et juste en dessous", () => {
    expect(on10(10)).toBe("Excellent");
    expect(on10(9.99)).toBe("Très bien");
    expect(on10(9)).toBe("Très bien");
    expect(on10(6)).toBe("Assez bien");
    expect(on10(5)).toBe("Passable");
    expect(on10(4.99)).toBe("Insuffisant");
    expect(on10(3)).toBe("Insuffisant");
    expect(on10(2)).toBe("Faible");
    expect(on10(1)).toBe("Très faible");
    expect(on10(0.5)).toBe("Nul");
    expect(on10(0)).toBe("Nul");
  });

  it("grille sur 20", () => {
    expect(on20(20)).toBe("Excellent");
    expect(on20(15)).toBe("Très bien");
    expect(on20(14.5)).toBe("Bien");
    expect(on20(12)).toBe("Assez bien");
    expect(on20(10)).toBe("Passable");
    expect(on20(9.99)).toBe("Insuffisant");
    expect(on20(4)).toBe("Faible");
    expect(on20(1)).toBe("Très faible");
    expect(on20(0)).toBe("Nul");
  });

  it("matière sur 12 : ramenée sur 10 (9 sur 12 = 7,5 → « Bien ») ; sur 40 : ramenée sur 20", () => {
    expect(appreciationFor(primary, 12, 9)).toBe("Bien");
    expect(appreciationFor(primary, 12, 12)).toBe("Excellent");
    expect(appreciationFor(primary, 40, 30)).toBe("Très bien");
  });

  it("pas de moyenne ou grilles vides : aucune appréciation ; une seule grille : elle sert pour tout", () => {
    expect(on10(null as unknown as number)).toBeNull();
    expect(appreciationFor(rules(), 10, 8)).toBeNull();
    const only20 = rules({ appreciations: { on10: [], on20: PRIMARY_APPRECIATIONS.on20 } });
    expect(appreciationFor(only20, 10, 6.5)).toBe("Bien"); // 13 sur 20
  });

  it("dans les résultats : une appréciation par matière (grille de son barème) et pour la moyenne", () => {
    const result = computePeriodResults({
      rules: rules({
        subjectAverage: "allEqual",
        generalAverage: "points",
        appreciations: PRIMARY_APPRECIATIONS,
      }),
      scale: 10,
      subjects: [
        { subjectId: "dictee", coefficient: 1, optional: false },
        { subjectId: "calcul", coefficient: 2, optional: false, maxScore: 20 },
        { subjectId: "anglais", coefficient: 1, optional: false, graded: false },
      ],
      assessments: [a("d1", "quiz", 10, "dictee"), a("c1", "quiz", 20, "calcul")],
      students: [{ enrollmentId: "x", grades: { d1: s(9), c1: s(11) } }],
    }).students[0];
    expect(result.subjects.map((x) => x.appreciation)).toEqual(["Très bien", "Passable", null]);
    // (9 + 11) / 3 = 6,67 sur 10
    expect(result.average).toBe(6.67);
    expect(result.appreciation).toBe("Assez bien");
  });

  it("règles par défaut : aucune appréciation, rien ne change pour les écoles existantes", () => {
    const result = computePeriodResults({
      rules: rules(),
      scale: 20,
      subjects: [{ subjectId: "m", coefficient: 1, optional: false }],
      assessments: [a("q", "quiz")],
      students: [{ enrollmentId: "x", grades: { q: s(15) } }],
    }).students[0];
    expect(result.appreciation).toBeNull();
    expect(result.subjects[0].appreciation).toBeNull();
  });

  it("moyenne annuelle : appréciation de la grille du barème de l'école", () => {
    const annual = computeAnnualResults({
      rules: rules({ appreciations: PRIMARY_APPRECIATIONS }),
      scale: 10,
      students: [{ enrollmentId: "x", periods: [5, 5, 5] }],
    });
    expect(annual.students[0].appreciation).toBe("Passable");
  });
});

describe("Rang sans ex æquo, départage alphabétique (H173)", () => {
  const item = (key: string, average: number | null, last: string, first = "Jean") => ({
    key,
    average,
    exact: average,
    name: [last, first] as const,
  });

  it("à moyenne égale : nom, puis prénoms ; accents et casse ignorés ; jamais d'ex æquo", () => {
    const ranks = rankAverages(
      [
        item("z", 7, "ZOLA"),
        item("e2", 7, "Ébéné", "Paul"),
        item("e1", 7, "EBENE", "Anne"),
        item("b", 8, "BOUKA"),
        item("n", null, "AAA"),
        item("d", 5, "DIATA"),
      ],
      "alphabetical",
    );
    expect(Object.fromEntries([...ranks].map(([k, v]) => [k, v.rank]))).toEqual({
      b: 1,
      e1: 2,
      e2: 3,
      z: 4,
      d: 5,
    });
    expect([...ranks.values()].some((r) => r.tied)).toBe(false);
  });

  it("homonymes parfaits : l'ordre d'arrivée départage", () => {
    const ranks = rankAverages([item("a", 6, "MBEMBA"), item("b", 6, "MBEMBA")], "alphabetical");
    expect([ranks.get("a")?.rank, ranks.get("b")?.rank]).toEqual([1, 2]);
  });

  it("dans les résultats de période : la moyenne arrondie compte d'abord", () => {
    const results = computePeriodResults({
      rules: rules({ ranking: "alphabetical" }),
      scale: 20,
      subjects: [{ subjectId: "m", coefficient: 1, optional: false }],
      assessments: [a("q", "quiz")],
      students: [
        { enrollmentId: "x", name: ["ZOLA", "Ana"], grades: { q: s(12) } },
        { enrollmentId: "y", name: ["ABALO", "Ben"], grades: { q: s(12) } },
        { enrollmentId: "w", name: ["YOKA", "Cé"], grades: { q: s(14) } },
      ],
    });
    expect(results.students.map((x) => [x.enrollmentId, x.rank, x.tied])).toEqual([
      ["x", 3, false],
      ["y", 2, false],
      ["w", 1, false],
    ]);
    expect(results.students[0]).not.toHaveProperty("name");
  });
});

describe("Décision proposée en fin d'année (H174)", () => {
  const pilot = rules({ decisionThresholds: { promotedFrom: 10, buybackFrom: 9 } });

  it("primaire sur 10 : 5 passe ; 4,50 à 4,99 passe avec rachat ; sinon redouble", () => {
    expect(proposeDecision(pilot, 10, 5)).toBe("promoted");
    expect(proposeDecision(pilot, 10, 4.99)).toBe("buyback");
    expect(proposeDecision(pilot, 10, 4.5)).toBe("buyback");
    expect(proposeDecision(pilot, 10, 4.49)).toBe("repeat");
    expect(proposeDecision(pilot, 10, null)).toBeNull();
  });

  it("sur 20 : seuils tels quels ; sans rachat, redouble sous le seuil de passage", () => {
    const college = rules({ decisionThresholds: { promotedFrom: 10, buybackFrom: null } });
    expect(proposeDecision(college, 20, 10)).toBe("promoted");
    expect(proposeDecision(college, 20, 9.99)).toBe("repeat");
  });

  it("par défaut : aucune proposition (le conseil choisit seul)", () => {
    expect(proposeDecision(rules(), 20, 15)).toBeNull();
  });

  it("dans les résultats annuels, sur la moyenne annuelle arrondie", () => {
    const annual = computeAnnualResults({
      rules: pilot,
      scale: 10,
      students: [
        { enrollmentId: "x", periods: [5, 5, 5] },
        { enrollmentId: "y", periods: [4.5, 4.5, 4.6] },
        { enrollmentId: "z", periods: [4, 4.5, 4.9] },
      ],
    });
    // y : 4,533 → 4,53 ; z : 4,466 → 4,47
    expect(annual.students.map((x) => x.proposedDecision)).toEqual([
      "promoted",
      "buyback",
      "repeat",
    ]);
  });
});

describe("Trimestre par mois : (mois 1 + mois 2 + composition) ÷ 3 (H164 à H166)", () => {
  const months = rules({ subjectAverage: "monthsAndComposition" });
  const list = [
    a("o1", "quiz", 10, "m", "2026-10-08"),
    a("o2", "homework", 10, "m", "2026-10-29"),
    a("n1", "quiz", 10, "m", "2026-11-12"),
    a("c", "composition", 10, "m", "2026-12-10"),
  ];
  const avg = (r: GradingRules, grades: Record<string, GradeValue>, l = list) =>
    subjectAverage(r, 10, l, grades);

  it("exemple du directeur : 5, 5 et 5 donnent 5", () => {
    expect(avg(months, { o1: s(5), o2: s(5), n1: s(5), c: s(5) })).toBe(5);
  });

  it("octobre (6 et 8 → 7), novembre 5, composition 9 : (7 + 5 + 9) ÷ 3 = 7", () => {
    const grades = { o1: s(6), o2: s(8), n1: s(5), c: s(9) };
    expect(avg(months, grades)).toBe(7);
    // Le mode « devoirs + composition » donnerait (6,33 + 9) ÷ 2 = 7,67 : le mode compte.
    expect(avg(rules(), grades)).toBeCloseTo(7.667, 3);
  });

  it("élève sans note un mois : ce qui existe pour lui, (7 + 9) ÷ 2 = 8", () => {
    expect(avg(months, { o1: s(6), o2: s(8), n1: ABSENT, c: s(9) })).toBe(8);
  });

  it("classe sans composition : ce qui existe (6), ou 0 selon la règle (4)", () => {
    const noComposition = list.filter((x) => x.kind !== "composition");
    const grades = { o1: s(6), o2: s(8), n1: s(5) };
    expect(avg(months, grades, noComposition)).toBe(6);
    expect(avg(rules({ ...months, missingPart: "countZero" }), grades, noComposition)).toBe(4);
  });

  it("poids de la composition 2 : (7 + 5 + 2 × 9) ÷ 4 = 7,5 ; aucune note : pas de moyenne", () => {
    const grades = { o1: s(6), o2: s(8), n1: s(5), c: s(9) };
    expect(avg(rules({ ...months, compositionWeight: 2 }), grades)).toBe(7.5);
    expect(avg(months, {})).toBeNull();
  });
});

describe("Résultats d'un mois (H165)", () => {
  const assessments = [
    a("o1", "quiz", 10, "fr", "2026-10-08"),
    a("o2", "quiz", 20, "ma", "2026-10-20"),
    a("n1", "quiz", 10, "fr", "2026-11-12"),
    a("c", "composition", 10, "fr", "2026-10-30"),
  ];

  it("les mois de la période : notes hors composition, dans l'ordre", () => {
    expect(monthsOf([...assessments].reverse())).toEqual(["2026-10", "2026-11"]);
  });

  it("seules les notes du mois comptent, compositions exclues ; rang et appréciation du mois", () => {
    const results = computeMonthResults({
      rules: rules({
        subjectAverage: "monthsAndComposition",
        generalAverage: "points",
        ranking: "alphabetical",
      }),
      scale: 10,
      month: "2026-10",
      subjects: [
        { subjectId: "fr", coefficient: 1, optional: false },
        { subjectId: "ma", coefficient: 2, optional: false, maxScore: 20 },
      ],
      assessments,
      students: [
        {
          enrollmentId: "x",
          name: ["ZOLA", "A"],
          grades: { o1: s(6), o2: s(15), n1: s(1), c: s(0) },
        },
        { enrollmentId: "y", name: ["ABALO", "B"], grades: { o1: s(9), o2: s(12), n1: s(10) } },
      ],
    });
    // x : (6 + 15) ÷ 3 = 7 ; y : (9 + 12) ÷ 3 = 7 → départage alphabétique.
    expect(results.students.map((r) => [r.enrollmentId, r.average, r.rank])).toEqual([
      ["x", 7, 2],
      ["y", 7, 1],
    ]);
  });
});
