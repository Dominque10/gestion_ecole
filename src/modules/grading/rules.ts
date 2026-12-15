// Règles de calcul des moyennes, propres à chaque école (CLAUDE.md §7, décision D10).
// Les valeurs par défaut sont celles tranchées par le porteur du projet ; chaque école peut les changer.
import { z } from "zod";

/** Barème du primaire et du préscolaire ; collège et lycée sont toujours sur 20 (hypothèse H69). */
export const PRIMARY_SCALES = [10, 20] as const;
/**
 * Moyenne d'une matière : (devoirs + composition × poids) / (1 + poids), toutes les notes égales, ou
 * (mois 1 + mois 2 + composition × poids) / (2 + poids), chaque mois étant la moyenne de ses notes
 * hors composition (primaire, H164 à H166).
 */
export const SUBJECT_AVERAGE_MODES = [
  "continuousAndComposition",
  "allEqual",
  "monthsAndComposition",
] as const;
export const ROUNDING_MODES = ["hundredth", "tenth", "hundredthTruncated"] as const;
/**
 * competition : 1, 2, 2, 4 ; dense : 1, 2, 2, 3 ; tiebreak : départage sur la moyenne non arrondie ;
 * alphabetical : à moyenne égale, ordre alphabétique (nom, puis prénoms), jamais d'ex æquo (H173).
 */
export const RANKING_MODES = ["competition", "dense", "tiebreak", "alphabetical"] as const;
export const OPTIONAL_SUBJECT_MODES = ["bonusAboveHalf", "normal", "excluded"] as const;
export const ABSENCE_MODES = ["excluded", "zero"] as const;
export const ANNUAL_AVERAGE_MODES = ["periodsMean", "lastDouble"] as const;
/** Moyenne générale calculée avec les moyennes de matière arrondies, ou exactes (décision D13). */
export const GENERAL_AVERAGE_BASES = ["roundedSubjects", "exactSubjects"] as const;
/** Pas de composition (ou pas de devoirs) dans la matière : ce qui existe, ou 0 (décision D13). */
export const MISSING_PART_MODES = ["useAvailable", "countZero"] as const;
/** Élève sans aucune note dans une matière notée : matière exclue, comptée 0, ou non classé (D13). */
export const EMPTY_SUBJECT_MODES = ["excluded", "zero", "unranked"] as const;
/**
 * Moyenne générale : weighted = moyennes de matière ramenées au barème de l'école, pondérées par les
 * coefficients ; points = total des points (chaque matière sur son barème) ÷ somme des coefficients,
 * le coefficient valant alors le nombre de matières que compte la ligne (primaire, H170).
 */
export const GENERAL_AVERAGE_MODES = ["weighted", "points"] as const;

export const MentionSchema = z.object({
  label: z.string().trim().min(1).max(40),
  /** Seuil sur 20 (ramené à la moitié pour un barème sur 10, hypothèse H72). */
  minAverage: z.number().min(0).max(20),
});

/** Nombre de niveaux au plus dans une grille d'appréciation. */
export const APPRECIATION_LEVELS = 10;

/** Un niveau d'une grille d'appréciation : « à partir de minScore » (sur 10 ou sur 20). */
export const AppreciationLevelSchema = z.object({
  label: z.string().trim().min(1).max(40),
  minScore: z.number().min(0).max(20),
});
export type AppreciationLevel = z.infer<typeof AppreciationLevelSchema>;

const appreciationGrid = (max: number) =>
  z
    .array(AppreciationLevelSchema)
    .max(APPRECIATION_LEVELS)
    .refine((list) => list.every((l) => l.minScore <= max))
    .refine((list) => new Set(list.map((l) => l.minScore)).size === list.length);

/**
 * Appréciations automatiques (H171) : une grille sur 10 et une sur 20, vides par défaut (aucune
 * appréciation). Une moyenne prend la grille la plus proche de son barème (sur 12 → sur 10).
 */
export const AppreciationsSchema = z.object({
  on10: appreciationGrid(10),
  on20: appreciationGrid(20),
});
export type Appreciations = z.infer<typeof AppreciationsSchema>;

/**
 * Décision de fin d'année proposée au conseil selon la moyenne annuelle (H174) : seuils sur 20 (divisés
 * par 2 pour un barème sur 10), null = aucune proposition. Le conseil confirme ou change.
 */
export const DecisionThresholdsSchema = z
  .object({
    promotedFrom: z.number().min(0).max(20).nullable(),
    buybackFrom: z.number().min(0).max(20).nullable(),
  })
  .refine(
    (d) => d.buybackFrom === null || (d.promotedFrom !== null && d.buybackFrom < d.promotedFrom),
  );
export type DecisionThresholds = z.infer<typeof DecisionThresholdsSchema>;

export const GradingRulesSchema = z.object({
  primaryScale: z.union([z.literal(10), z.literal(20)]),
  subjectAverage: z.enum(SUBJECT_AVERAGE_MODES),
  /** Poids de la composition face à la moyenne des interrogations et devoirs (1 = moitié). */
  compositionWeight: z.number().int().min(1).max(3),
  rounding: z.enum(ROUNDING_MODES),
  ranking: z.enum(RANKING_MODES),
  optionalSubjects: z.enum(OPTIONAL_SUBJECT_MODES),
  absence: z.enum(ABSENCE_MODES),
  annualAverage: z.enum(ANNUAL_AVERAGE_MODES),
  generalAverageBase: z.enum(GENERAL_AVERAGE_BASES),
  missingPart: z.enum(MISSING_PART_MODES),
  emptySubject: z.enum(EMPTY_SUBJECT_MODES),
  generalAverage: z.enum(GENERAL_AVERAGE_MODES),
  /** Mentions automatiques, de la plus haute à la plus basse (avertissement, blâme : conseil de classe). */
  mentions: z
    .array(MentionSchema)
    .max(8)
    .refine((list) => new Set(list.map((m) => m.label.toLowerCase())).size === list.length),
  appreciations: AppreciationsSchema,
  decisionThresholds: DecisionThresholdsSchema,
});
export type GradingRules = z.infer<typeof GradingRulesSchema>;

export const DEFAULT_GRADING_RULES: GradingRules = {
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
  generalAverage: "weighted",
  mentions: [
    { label: "Félicitations", minAverage: 16 },
    { label: "Encouragements", minAverage: 14 },
    { label: "Tableau d'honneur", minAverage: 12 },
  ],
  appreciations: { on10: [], on20: [] },
  decisionThresholds: { promotedFrom: null, buybackFrom: null },
};

/**
 * Grilles usuelles du primaire (école pilote n° 1, H171), proposées en un clic dans les réglages.
 * Les seuils sont « à partir de » : 8,67 sur 10 donne « Bien » (partie entière 8).
 */
export const PRIMARY_APPRECIATIONS: Appreciations = {
  on10: [
    { label: "Excellent", minScore: 10 },
    { label: "Très bien", minScore: 9 },
    { label: "Bien", minScore: 7 },
    { label: "Assez bien", minScore: 6 },
    { label: "Passable", minScore: 5 },
    { label: "Insuffisant", minScore: 3 },
    { label: "Faible", minScore: 2 },
    { label: "Très faible", minScore: 1 },
    { label: "Nul", minScore: 0 },
  ],
  on20: [
    { label: "Excellent", minScore: 20 },
    { label: "Très bien", minScore: 15 },
    { label: "Bien", minScore: 13 },
    { label: "Assez bien", minScore: 12 },
    { label: "Passable", minScore: 10 },
    { label: "Insuffisant", minScore: 5 },
    { label: "Faible", minScore: 3 },
    { label: "Très faible", minScore: 1 },
    { label: "Nul", minScore: 0 },
  ],
};

/**
 * Règles enregistrées pour une école : complétées par les valeurs par défaut pour toute règle absente
 * (règles ajoutées plus tard) ; un contenu illisible donne les règles par défaut.
 */
export function readGradingRules(stored: unknown): GradingRules {
  if (stored === null || typeof stored !== "object" || Array.isArray(stored)) {
    return DEFAULT_GRADING_RULES;
  }
  const merged = { ...DEFAULT_GRADING_RULES, ...stored };
  const parsed = GradingRulesSchema.safeParse(merged);
  return parsed.success ? sortMentions(parsed.data) : DEFAULT_GRADING_RULES;
}

/** Mentions et appréciations rangées du seuil le plus haut au plus bas : la première atteinte s'applique. */
export function sortMentions(rules: GradingRules): GradingRules {
  const desc = (list: AppreciationLevel[]) => [...list].sort((a, b) => b.minScore - a.minScore);
  return {
    ...rules,
    mentions: [...rules.mentions].sort((a, b) => b.minAverage - a.minAverage),
    appreciations: {
      on10: desc(rules.appreciations.on10),
      on20: desc(rules.appreciations.on20),
    },
  };
}

/** Barème de l'école pour un cycle : sur 20, ou sur 10 au primaire et au préscolaire si choisi (H69). */
export function scaleFor(
  cycle: "preschool" | "primary" | "college" | "lycee",
  rules: Pick<GradingRules, "primaryScale">,
): number {
  return cycle === "primary" || cycle === "preschool" ? rules.primaryScale : 20;
}
