// Journal des opérations : thèmes, libellés et résumé lisible d'une entrée (pur, testé).
import { fr } from "@/i18n/fr";
import { formatDateTime } from "@/lib/dates";
import { formatXAF } from "@/lib/money";

/** Thèmes du journal ; chaque motif est un `LIKE` sur le code de l'action. */
export const AUDIT_CATEGORIES = {
  money: [
    "payment.%",
    "payments.%",
    "cash.%",
    "invoice.%",
    "fee.%",
    "school.sibling_discount",
    "school.bulletin_blocking",
  ],
  grades: [
    "grade.%",
    "assessment.%",
    "period.%",
    "council.%",
    "bulletins.%",
    "school.grading_rules",
  ],
  students: ["enrollment.%", "students.%"],
  rights: ["staff.%", "support.grant", "support.revoke"],
  support: ["support.%"],
  settings: ["school.profile", "school.image", "school.notifications", "school.create", "year.%"],
} as const;

export type AuditCategory = keyof typeof AUDIT_CATEGORIES;
export const AUDIT_CATEGORY_NAMES = Object.keys(AUDIT_CATEGORIES) as AuditCategory[];

export function isAuditCategory(value: string | undefined): value is AuditCategory {
  return value !== undefined && (AUDIT_CATEGORY_NAMES as string[]).includes(value);
}

/** Libellé français d'une action (le code brut si l'action est inconnue). */
export function actionLabel(action: string): string {
  const labels: Record<string, string> = fr.journal.actions;
  return labels[action.split(".").join("_")] ?? action;
}

const ROLE_LABELS: Record<string, string> = fr.roles;

type Json = Record<string, unknown> | null;
const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const roles = (v: unknown) =>
  Array.isArray(v) ? v.map((r) => ROLE_LABELS[String(r)] ?? String(r)).join(", ") : null;

/**
 * Détails utiles d'une entrée, sans identifiant technique : reçu et montant, motif, note avant et
 * après, rôles, durée d'un accès Support, page consultée…
 */
export function auditDetails(entry: {
  action: string;
  entityType: string;
  before: Json;
  after: Json;
}): string[] {
  const b = entry.before ?? {};
  const a = entry.after ?? {};
  const out: string[] = [];
  const receipt = str(a.receiptNumber);
  const amount = num(a.amount);
  if (receipt) out.push(`${fr.journal.details.receipt} ${receipt}`);
  if (amount !== null) out.push(formatXAF(amount));
  if (entry.action === "grade.change_after_close") {
    out.push(`${fr.journal.details.grade} ${str(b.value) ?? "—"} → ${str(a.value) ?? "—"}`);
  }
  if (entry.action === "invoice.discount" && num(a.discountAmount) !== null) {
    out.push(
      `${fr.journal.details.discount} ${formatXAF(num(b.discountAmount) ?? 0)} → ${formatXAF(num(a.discountAmount)!)}`,
    );
  }
  const percent = num(a.percent);
  if (percent !== null) out.push(`${percent} %`);
  const name = str(a.name) ?? str(b.name);
  if (entry.action.startsWith("fee.") && name) out.push(name);
  if (entry.action.startsWith("staff.") && Array.isArray(a.roles)) {
    out.push(`${fr.journal.details.roles} ${roles(a.roles) || "—"}`);
  }
  const expires = str(a.expiresAt);
  if (entry.action === "support.grant" && expires) {
    out.push(`${fr.journal.details.until} ${formatDateTime(new Date(expires))}`);
  }
  if (entry.action === "support.read") {
    const pages: Record<string, string> = fr.journal.pages;
    const page = pages[entry.entityType.split(/[:.]/).join("_")] ?? entry.entityType;
    out.push(`${fr.journal.details.page} ${page}`);
  }
  const day = str(a.day);
  if (entry.action.startsWith("cash.") && day) out.push(day.split("-").reverse().join("/"));
  const label = str(a.active) ?? str(a.to);
  if (entry.action.startsWith("year.") && label) out.push(label);
  const count = num(a.bulletins) ?? num(a.students) ?? num(a.imported);
  if (count !== null) out.push(`${count} ${fr.journal.details.students}`);
  const reason = str(a.reason);
  if (reason) out.push(`${fr.journal.details.reason} ${reason}`);
  return out;
}
