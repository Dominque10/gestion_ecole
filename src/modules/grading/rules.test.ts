import { describe, expect, it } from "vitest";
import { DEFAULT_GRADING_RULES, PRIMARY_APPRECIATIONS, readGradingRules } from "./rules";
import { gradingRulesFromForm } from "./rules-form";

const formFields = (overrides: Record<string, string> = {}) => ({
  primaryScale: "20",
  subjectAverage: "continuousAndComposition",
  compositionWeight: "1",
  rounding: "hundredth",
  ranking: "competition",
  optionalSubjects: "bonusAboveHalf",
  absence: "excluded",
  annualAverage: "periodsMean",
  generalAverageBase: "roundedSubjects",
  missingPart: "useAvailable",
  emptySubject: "excluded",
  generalAverage: "weighted",
  "mention-0": "Félicitations",
  "seuil-0": "16",
  "mention-1": "Encouragements",
  "seuil-1": "14",
  "mention-2": "Tableau d'honneur",
  "seuil-2": "12",
  ...overrides,
});

describe("Règles par défaut (décision D10)", () => {
  it("sont celles choisies par le porteur du projet", () => {
    expect(DEFAULT_GRADING_RULES).toMatchObject({
      primaryScale: 20,
      subjectAverage: "continuousAndComposition",
      compositionWeight: 1,
      rounding: "hundredth",
      ranking: "competition",
      optionalSubjects: "bonusAboveHalf",
      absence: "excluded",
      annualAverage: "periodsMean",
      generalAverageBase: "roundedSubjects",
      missingPart: "useAvailable",
      emptySubject: "excluded",
    });
    expect(DEFAULT_GRADING_RULES.mentions.map((m) => m.minAverage)).toEqual([16, 14, 12]);
  });
});

describe("readGradingRules", () => {
  it("rien d'enregistré ou contenu illisible : règles par défaut", () => {
    expect(readGradingRules(null)).toEqual(DEFAULT_GRADING_RULES);
    expect(readGradingRules("n'importe quoi")).toEqual(DEFAULT_GRADING_RULES);
    expect(readGradingRules({ rounding: "au hasard" })).toEqual(DEFAULT_GRADING_RULES);
  });

  it("une règle absente (ajoutée plus tard) prend sa valeur par défaut", () => {
    expect(readGradingRules({ rounding: "tenth", ranking: "dense" })).toEqual({
      ...DEFAULT_GRADING_RULES,
      rounding: "tenth",
      ranking: "dense",
    });
  });

  it("range les mentions du seuil le plus haut au plus bas", () => {
    const rules = readGradingRules({
      mentions: [
        { label: "Tableau d'honneur", minAverage: 12 },
        { label: "Félicitations", minAverage: 16 },
      ],
    });
    expect(rules.mentions.map((m) => m.label)).toEqual(["Félicitations", "Tableau d'honneur"]);
  });
});

describe("gradingRulesFromForm", () => {
  it("lit les choix et les mentions ; seuil avec virgule ; lignes vides ignorées", () => {
    const rules = gradingRulesFromForm(
      formFields({
        primaryScale: "10",
        compositionWeight: "2",
        "mention-2": "",
        "seuil-2": "",
        "mention-4": "Tableau d'honneur",
        "seuil-4": "12,5",
      }),
    );
    expect(rules).toMatchObject({ primaryScale: 10, compositionWeight: 2 });
    expect(rules?.mentions).toEqual([
      { label: "Félicitations", minAverage: 16 },
      { label: "Encouragements", minAverage: 14 },
      { label: "Tableau d'honneur", minAverage: 12.5 },
    ]);
  });

  it("aucune mention : accepté", () => {
    const empty = { "mention-0": "", "seuil-0": "", "mention-1": "", "seuil-1": "" };
    const rules = gradingRulesFromForm(formFields({ ...empty, "mention-2": "", "seuil-2": "" }));
    expect(rules?.mentions).toEqual([]);
  });

  it.each([
    ["choix inconnu", { rounding: "au hasard" }],
    ["barème hors 10/20", { primaryScale: "15" }],
    ["poids de composition hors 1-3", { compositionWeight: "4" }],
    ["mention sans seuil", { "seuil-0": "" }],
    ["seuil sans mention", { "mention-0": "" }],
    ["seuil au-dessus de 20", { "seuil-0": "21" }],
    ["seuil illisible", { "seuil-0": "seize" }],
    ["deux mentions du même nom", { "mention-1": "félicitations" }],
  ])("refuse : %s", (_label, overrides) => {
    expect(gradingRulesFromForm(formFields(overrides))).toBeNull();
  });
});

describe("Moyenne générale en points (H170)", () => {
  it("réglage lu dans le formulaire ; absent des règles enregistrées = pondérée", () => {
    expect(gradingRulesFromForm(formFields({ generalAverage: "points" }))?.generalAverage).toBe(
      "points",
    );
    expect(gradingRulesFromForm(formFields({ generalAverage: "autre" }))).toBeNull();
    expect(readGradingRules({ primaryScale: 10 }).generalAverage).toBe("weighted");
  });
});

describe("Grilles d'appréciation (H171)", () => {
  it("vides par défaut ; absentes des règles déjà enregistrées = vides", () => {
    expect(DEFAULT_GRADING_RULES.appreciations).toEqual({ on10: [], on20: [] });
    expect(readGradingRules({ primaryScale: 10 }).appreciations).toEqual({ on10: [], on20: [] });
  });

  it("grilles du primaire : 9 niveaux chacune, enregistrables", () => {
    expect(PRIMARY_APPRECIATIONS.on10).toHaveLength(9);
    expect(PRIMARY_APPRECIATIONS.on20).toHaveLength(9);
    expect(readGradingRules({ appreciations: PRIMARY_APPRECIATIONS }).appreciations).toEqual(
      PRIMARY_APPRECIATIONS,
    );
  });

  it("lues dans le formulaire, rangées du seuil le plus haut au plus bas", () => {
    const rules = gradingRulesFromForm(
      formFields({
        "appr10-0": "Passable",
        "apprmin10-0": "5",
        "appr10-1": "Bien",
        "apprmin10-1": "7",
        "appr10-2": "",
        "apprmin10-2": "",
        "appr20-0": "Bien",
        "apprmin20-0": "13,5",
      }),
    );
    expect(rules?.appreciations).toEqual({
      on10: [
        { label: "Bien", minScore: 7 },
        { label: "Passable", minScore: 5 },
      ],
      on20: [{ label: "Bien", minScore: 13.5 }],
    });
  });

  it.each([
    ["ligne à moitié remplie", { "appr10-0": "Bien", "apprmin10-0": "" }],
    ["seuil illisible", { "appr10-0": "Bien", "apprmin10-0": "sept" }],
    ["seuil au-dessus de 10 dans la grille sur 10", { "appr10-0": "Bien", "apprmin10-0": "12" }],
    [
      "deux lignes au même seuil",
      { "appr20-0": "Bien", "apprmin20-0": "13", "appr20-1": "Très bien", "apprmin20-1": "13" },
    ],
  ])("refusées : %s", (_, overrides) => {
    expect(gradingRulesFromForm(formFields(overrides))).toBeNull();
  });
});

describe("Rang alphabétique et seuils de décision (H173, H174)", () => {
  it("par défaut : pas de proposition ; règles anciennes complétées", () => {
    expect(DEFAULT_GRADING_RULES.decisionThresholds).toEqual({
      promotedFrom: null,
      buybackFrom: null,
    });
    expect(readGradingRules({ ranking: "dense" }).decisionThresholds.promotedFrom).toBeNull();
  });

  it("lus dans le formulaire (sur 20, virgule acceptée) ; rang alphabétique", () => {
    const rules = gradingRulesFromForm(
      formFields({ ranking: "alphabetical", passage: "10", rachat: "9" }),
    );
    expect(rules?.ranking).toBe("alphabetical");
    expect(rules?.decisionThresholds).toEqual({ promotedFrom: 10, buybackFrom: 9 });
    expect(
      gradingRulesFromForm(formFields({ passage: "10,5", rachat: "" }))?.decisionThresholds,
    ).toEqual({ promotedFrom: 10.5, buybackFrom: null });
  });

  it.each([
    ["seuil illisible", { passage: "dix" }],
    ["rachat sans seuil de passage", { passage: "", rachat: "9" }],
    ["rachat au-dessus du passage", { passage: "10", rachat: "10" }],
  ])("refusés : %s", (_, overrides) => {
    expect(gradingRulesFromForm(formFields(overrides))).toBeNull();
  });
});
