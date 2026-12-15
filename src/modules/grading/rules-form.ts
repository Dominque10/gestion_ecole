// Lecture du formulaire « Règles de calcul » (champs texte) en règles validées.
import {
  APPRECIATION_LEVELS,
  GradingRulesSchema,
  sortMentions,
  type AppreciationLevel,
  type GradingRules,
} from "./rules";

/** Nombre de lignes de mention proposées à l'écran. */
export const MENTION_ROWS = 6;

/** Seuil saisi « 12 », « 12,5 » ou « 12.5 » ; null si illisible. */
function parseThreshold(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(normalized)) return null;
  return Number(normalized);
}

/** Grilles d'appréciation à l'écran : champs `appr<grille>-<i>` (libellé) et `apprmin<grille>-<i>` (seuil). */
export const APPRECIATION_GRIDS = ["10", "20"] as const;
export type AppreciationGrid = (typeof APPRECIATION_GRIDS)[number];
export const appreciationField = (grid: AppreciationGrid, i: number) => `appr${grid}-${i}`;
export const appreciationMinField = (grid: AppreciationGrid, i: number) => `apprmin${grid}-${i}`;

/** Seuils de la décision proposée (sur 20) ; vides = pas de proposition. */
export const PROMOTED_FIELD = "passage";
export const BUYBACK_FIELD = "rachat";

/** Noms de tous les champs libres du formulaire (gardés pour les réafficher après une erreur). */
export function freeFieldNames(): string[] {
  const names: string[] = [];
  for (let i = 0; i < MENTION_ROWS; i++) names.push(`mention-${i}`, `seuil-${i}`);
  names.push(PROMOTED_FIELD, BUYBACK_FIELD);
  for (const grid of APPRECIATION_GRIDS) {
    for (let i = 0; i < APPRECIATION_LEVELS; i++) {
      names.push(appreciationField(grid, i), appreciationMinField(grid, i));
    }
  }
  return names;
}

/** Une grille d'appréciation lue dans le formulaire ; null si une ligne est à moitié remplie ou illisible. */
function readGrid(
  fields: Record<string, string>,
  grid: AppreciationGrid,
): AppreciationLevel[] | null {
  const levels: AppreciationLevel[] = [];
  for (let i = 0; i < APPRECIATION_LEVELS; i++) {
    const label = (fields[appreciationField(grid, i)] ?? "").trim();
    const threshold = (fields[appreciationMinField(grid, i)] ?? "").trim();
    if (label === "" && threshold === "") continue;
    const minScore = parseThreshold(threshold);
    if (label === "" || minScore === null) return null;
    levels.push({ label, minScore });
  }
  return levels;
}

/** Règles lues dans les champs du formulaire, ou null si un choix ou une mention est invalide. */
export function gradingRulesFromForm(fields: Record<string, string>): GradingRules | null {
  const mentions: { label: string; minAverage: number }[] = [];
  for (let i = 0; i < MENTION_ROWS; i++) {
    const label = (fields[`mention-${i}`] ?? "").trim();
    const threshold = (fields[`seuil-${i}`] ?? "").trim();
    if (label === "" && threshold === "") continue;
    const minAverage = parseThreshold(threshold);
    if (label === "" || minAverage === null) return null;
    mentions.push({ label, minAverage });
  }
  const on10 = readGrid(fields, "10");
  const on20 = readGrid(fields, "20");
  if (!on10 || !on20) return null;
  const optionalThreshold = (name: string): number | null | undefined => {
    const text = (fields[name] ?? "").trim();
    return text === "" ? null : (parseThreshold(text) ?? undefined);
  };
  const promotedFrom = optionalThreshold(PROMOTED_FIELD);
  const buybackFrom = optionalThreshold(BUYBACK_FIELD);
  if (promotedFrom === undefined || buybackFrom === undefined) return null;
  const parsed = GradingRulesSchema.safeParse({
    primaryScale: Number(fields.primaryScale),
    subjectAverage: fields.subjectAverage,
    compositionWeight: Number(fields.compositionWeight),
    rounding: fields.rounding,
    ranking: fields.ranking,
    optionalSubjects: fields.optionalSubjects,
    absence: fields.absence,
    annualAverage: fields.annualAverage,
    generalAverageBase: fields.generalAverageBase,
    missingPart: fields.missingPart,
    emptySubject: fields.emptySubject,
    generalAverage: fields.generalAverage,
    mentions,
    appreciations: { on10, on20 },
    decisionThresholds: { promotedFrom, buybackFrom },
  });
  return parsed.success ? sortMentions(parsed.data) : null;
}
