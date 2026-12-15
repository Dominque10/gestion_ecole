// Bulletins (M4, sous-étape 3g) : construits à partir des résultats et du conseil de classe ; publiés
// par le directeur après la validation du conseil. La publication garde une photographie de chaque
// bulletin : une correction ultérieure demande de rouvrir (tracé) puis de publier à nouveau.
import { and, eq, inArray, sql } from "drizzle-orm";
import { authorize, type Principal } from "@/server/auth/permissions";
import { withSchool, type Tx } from "@/server/db/client";
import {
  academicYears,
  auditLogs,
  classSubjects,
  enrollments,
  levels,
  reportCards,
  students,
  users,
} from "@/server/db/schema";
import { dbGuardCode } from "@/modules/settings/errors";
import { attendanceTotals, type AttendanceTotals } from "@/modules/attendance/totals";
import type { Stats } from "./averages";
import {
  ANNUAL,
  commentOf,
  compute,
  cardKindFilter,
  ensureCard,
  loadCards,
  type Computed,
  type Decision,
} from "./council";
import { GradingError } from "./errors";
import { scheduleNotice } from "@/modules/notifications/notices";
import { resultsContext, type Ctx } from "./results";

export type BulletinSubject = {
  name: string;
  coefficient: number;
  optional: boolean;
  /** Barème propre de la matière (absent dans les bulletins publiés avant l'étape Pa). */
  maxScore?: number | null;
  /** false : matière affichée sans note (absent = notée). */
  graded?: boolean;
  teacherName: string | null;
  average: number | null;
  points: number | null;
  classAverage: number | null;
  highest: number | null;
  lowest: number | null;
  /** Appréciation automatique (H171 ; absente dans les bulletins publiés avant l'étape Pb). */
  appreciation?: string | null;
  /** Observation libre de l'enseignant. */
  comment: string;
};

/** Contenu d'un bulletin (aussi gardé tel quel à la publication). */
export type Bulletin = {
  version: 1;
  enrollmentId: string;
  yearLabel: string;
  className: string;
  levelName: string;
  headTeacherName: string | null;
  classSize: number;
  annual: boolean;
  periodLabel: string;
  /** Bulletin mensuel : son mois, « AAAA-MM » (absent pour les autres, H168). */
  month?: string | null;
  scale: number;
  student: {
    matricule: string;
    lastName: string;
    firstNames: string;
    sex: "M" | "F";
    birthDate: string | null;
  };
  /** Bulletin de période : les matières. */
  subjects: BulletinSubject[];
  totalCoefficients: number;
  totalPoints: number;
  /** Bulletin annuel : la moyenne générale de chaque période. */
  periods: { label: string; average: number | null; rank: number | null; tied: boolean }[];
  average: number | null;
  rank: number | null;
  tied: boolean;
  mention: string;
  /** Appréciation automatique de la moyenne générale (absente avant l'étape Pb). */
  appreciation?: string | null;
  classStats: Stats;
  generalComment: string;
  attendance: AttendanceTotals;
  decision: Decision | null;
  councilDate: string | null;
};

export type BulletinSet = {
  className: string;
  periodLabel: string;
  annual: boolean;
  /** Bulletins d'un mois (« AAAA-MM »), sinon null. */
  month: string | null;
  /** Tous publiés : ce sont les photographies ; sinon, un projet calculé à l'instant. */
  published: boolean;
  publishedAt: Date | null;
  councilValidated: boolean;
  bulletins: Bulletin[];
};

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (dbGuardCode(error) === "GS001") throw new GradingError("yearArchived");
    throw error;
  }
}

/** Bulletins calculés à l'instant, à partir des résultats et des fiches du conseil. */
async function build(tx: Tx, ctx: Ctx, k: Computed): Promise<Bulletin[]> {
  const ids = k.setup.roster.map((r) => r.enrollmentId);
  const periodId = k.period?.id ?? null;
  const cards = await loadCards(tx, ids, periodId, k.month);
  const totals = await attendanceTotals(tx, ids, k.from, k.to);
  const [info] = await tx
    .select({ yearLabel: academicYears.label, levelName: levels.name, headTeacherName: users.name })
    .from(academicYears)
    .innerJoin(levels, eq(levels.id, k.c.levelId))
    .leftJoin(users, k.c.headTeacherId ? eq(users.id, k.c.headTeacherId) : sql`false`)
    .where(eq(academicYears.id, k.c.academicYearId));
  const identity = new Map(
    (
      await tx
        .select({
          enrollmentId: enrollments.id,
          sex: students.sex,
          birthDate: students.birthDate,
        })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .where(ids.length ? inArray(enrollments.id, ids) : sql`false`)
    ).map((r) => [r.enrollmentId, r]),
  );
  const teachers = new Map(
    (
      await tx
        .select({ subjectId: classSubjects.subjectId, name: users.name })
        .from(classSubjects)
        .innerJoin(users, eq(users.id, classSubjects.teacherId))
        .where(eq(classSubjects.classId, k.c.classId))
    ).map((r) => [r.subjectId, r.name]),
  );
  const classStats = k.results
    ? k.results.classStats
    : statsOf([...k.proposals.values()].map((p) => p.average));

  return k.setup.roster.map((r) => {
    const card = cards.get(r.enrollmentId);
    const proposal = k.proposals.get(r.enrollmentId);
    const result = k.results?.students.find((s) => s.enrollmentId === r.enrollmentId);
    const who = identity.get(r.enrollmentId);
    return {
      version: 1,
      enrollmentId: r.enrollmentId,
      yearLabel: info?.yearLabel ?? "",
      className: k.c.className,
      levelName: info?.levelName ?? "",
      headTeacherName: info?.headTeacherName ?? null,
      classSize: k.setup.roster.length,
      annual: k.period === null,
      periodLabel: k.period?.label ?? "",
      month: k.month,
      scale: k.setup.scale,
      student: {
        matricule: r.matricule,
        lastName: r.lastName,
        firstNames: r.firstNames,
        sex: who?.sex ?? "M",
        birthDate: who?.birthDate ?? null,
      },
      subjects: result
        ? k.setup.subjects.map((s, i) => ({
            name: s.name,
            coefficient: s.coefficient,
            optional: s.optional,
            maxScore: s.maxScore,
            graded: s.graded,
            teacherName: teachers.get(s.subjectId) ?? null,
            average: result.subjects[i].average,
            points: result.subjects[i].points,
            classAverage: k.results!.subjectStats[i].average,
            highest: k.results!.subjectStats[i].highest,
            lowest: k.results!.subjectStats[i].lowest,
            appreciation: result.subjects[i].appreciation,
            comment: commentOf(card?.subjectComments, s.subjectId),
          }))
        : [],
      totalCoefficients: result?.totalCoefficients ?? 0,
      totalPoints: result?.totalPoints ?? 0,
      periods: k.perPeriod.map((res, i) => {
        const s = res.students.find((x) => x.enrollmentId === r.enrollmentId);
        return {
          label: k.list[i].label,
          average: s?.average ?? null,
          rank: s?.rank ?? null,
          tied: s?.tied ?? false,
        };
      }),
      average: proposal?.average ?? null,
      rank: proposal?.rank ?? null,
      tied: proposal?.tied ?? false,
      mention: card?.mention ?? proposal?.mention ?? "",
      appreciation: proposal?.appreciation ?? null,
      classStats,
      generalComment: card?.generalComment ?? "",
      attendance: totals.get(r.enrollmentId)!,
      decision: card?.decision ?? null,
      councilDate: card?.councilValidatedAt ? card.councilValidatedAt.toISOString() : null,
    };
  });
}

function statsOf(values: (number | null)[]): Stats {
  const known = values.filter((v): v is number => v !== null);
  if (known.length === 0) return { average: null, highest: null, lowest: null };
  const avg = known.reduce((a, b) => a + b, 0) / known.length;
  return {
    average: Math.round(Number((avg * 100).toPrecision(12))) / 100,
    highest: Math.max(...known),
    lowest: Math.min(...known),
  };
}

/**
 * Bulletins d'une classe (directeur, professeur principal) : les photographies s'ils sont publiés,
 * sinon un projet calculé à l'instant (imprimé avec la mention « Projet »).
 */
export async function getBulletins(
  principal: Principal,
  classId: string,
  periodKey: string,
  month?: string,
): Promise<BulletinSet> {
  const ctx = resultsContext(principal);
  return withSchool(ctx, async (tx) => {
    const k = await compute(tx, ctx, classId, periodKey, month);
    const periodId = k.period?.id ?? null;
    const ids = k.setup.roster.map((r) => r.enrollmentId);
    const rows = ids.length
      ? await tx
          .select({
            enrollmentId: reportCards.enrollmentId,
            publishedAt: reportCards.publishedAt,
            snapshot: reportCards.snapshot,
            councilValidatedAt: reportCards.councilValidatedAt,
          })
          .from(reportCards)
          .where(and(inArray(reportCards.enrollmentId, ids), cardKindFilter(periodId, k.month)))
      : [];
    const byId = new Map(rows.map((r) => [r.enrollmentId, r]));
    const published = ids.length > 0 && ids.every((id) => byId.get(id)?.publishedAt);
    const councilValidated = ids.length > 0 && ids.every((id) => byId.get(id)?.councilValidatedAt);
    const bulletins = published
      ? ids.map((id) => byId.get(id)!.snapshot as Bulletin)
      : await build(tx, ctx, k);
    return {
      className: k.c.className,
      periodLabel: k.period?.label ?? "",
      annual: k.period === null,
      month: k.month,
      published,
      publishedAt: published ? (byId.get(ids[0])!.publishedAt as Date) : null,
      councilValidated,
      bulletins,
    };
  });
}

/**
 * Publie les bulletins de la classe (directeur) : chaque bulletin est photographié tel qu'il est à cet
 * instant et devient disponible pour l'espace parents (M6). Période ou année : une fois le conseil
 * validé. Mois (H168) : sans conseil, dès que la classe a des notes ce mois-là ; publier à nouveau
 * remplace la photographie (correction) sans prévenir une seconde fois les familles.
 */
export async function publishBulletins(
  principal: Principal,
  classId: string,
  periodKey: string,
  month?: string,
): Promise<number> {
  authorize(principal, "reportcards:publish");
  const ctx = resultsContext(principal);
  const { count, newlyPublished } = await guarded(() =>
    withSchool(ctx, async (tx) => {
      const k = await compute(tx, ctx, classId, periodKey, month);
      const periodId = k.period?.id ?? null;
      const ids = k.setup.roster.map((r) => r.enrollmentId);
      for (const id of ids) await ensureCard(tx, k.c, ctx.schoolId, id, periodId, k.month);
      const cards = await loadCards(tx, ids, periodId, k.month);
      if (ids.length === 0) throw new GradingError("councilNotValidated");
      if (k.month === null && ids.some((id) => !cards.get(id)?.councilValidatedAt)) {
        throw new GradingError("councilNotValidated");
      }
      const bulletins = await build(tx, ctx, k);
      const now = new Date();
      const fresh: { id: string; enrollmentId: string }[] = [];
      for (const b of bulletins) {
        const [row] = await tx
          .update(reportCards)
          .set({ snapshot: b, publishedAt: now, publishedBy: ctx.userId, updatedAt: now })
          .where(
            and(eq(reportCards.enrollmentId, b.enrollmentId), cardKindFilter(periodId, k.month)),
          )
          .returning({ id: reportCards.id });
        if (!cards.get(b.enrollmentId)?.publishedAt) {
          fresh.push({ id: row.id, enrollmentId: b.enrollmentId });
        }
      }
      await tx.insert(auditLogs).values({
        schoolId: ctx.schoolId,
        actorUserId: ctx.userId,
        action: "bulletins.publish",
        entityType: "class",
        entityId: classId,
        before: null,
        after: {
          periodKey: periodId ?? ANNUAL,
          ...(k.month ? { month: k.month } : {}),
          bulletins: bulletins.length,
        },
      });
      return { count: bulletins.length, newlyPublished: fresh };
    }),
  );
  // Message « bulletin disponible » à chaque famille (4d), après la première publication seulement.
  const ctx2 = { schoolId: principal.schoolId as string, userId: principal.userId };
  for (const card of newlyPublished) {
    await scheduleNotice({
      type: "bulletin",
      ...ctx2,
      enrollmentId: card.enrollmentId,
      reportCardId: card.id,
    }).catch((error: unknown) =>
      console.error("Message de bulletin non programmé :", (error as Error).message),
    );
  }
  return count;
}

/** Date de publication des bulletins d'un mois pour la classe (tous publiés), sinon null. */
export async function monthPublication(
  principal: Principal,
  classId: string,
  periodId: string,
  month: string,
): Promise<Date | null> {
  const ctx = resultsContext(principal);
  return withSchool(ctx, async (tx) => {
    const k = await compute(tx, ctx, classId, periodId, month);
    const ids = k.setup.roster.map((r) => r.enrollmentId);
    const cards = await loadCards(tx, ids, k.period?.id ?? null, k.month);
    if (ids.length === 0 || ids.some((id) => !cards.get(id)?.publishedAt)) return null;
    return cards.get(ids[0])!.publishedAt;
  });
}
