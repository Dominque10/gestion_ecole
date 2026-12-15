// Journal des opérations (M1, traçabilité) : lecture réservée au directeur, page par page.
import { sql } from "drizzle-orm";
import { authorize, type Principal } from "@/server/auth/permissions";
import { withSchool } from "@/server/db/client";
import { AUDIT_CATEGORIES, actionLabel, auditDetails, type AuditCategory } from "./describe";

export const JOURNAL_PAGE_SIZE = 50;

export type JournalEntry = {
  id: string;
  createdAt: Date;
  action: string;
  label: string;
  /** Nom de l'auteur ; null = opération automatique (tâche de fond). */
  actor: string | null;
  actorIsSupport: boolean;
  /** Élève ou classe concernés, quand l'entrée en désigne un. */
  subject: string | null;
  details: string[];
};

type Row = {
  id: string;
  created_at: Date | string;
  action: string;
  entity_type: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  actor: string | null;
  actor_is_support: boolean | null;
  student: string | null;
  class_name: string | null;
};

const UUID = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

/**
 * Entrées du journal de l'école, de la plus récente à la plus ancienne, éventuellement d'un seul thème.
 * `page` commence à 1 ; `hasMore` indique une page suivante.
 */
export async function listJournal(
  principal: Principal,
  options: { category?: AuditCategory; page?: number } = {},
): Promise<{ entries: JournalEntry[]; page: number; hasMore: boolean }> {
  authorize(principal, "audit:read");
  const schoolId = principal.schoolId;
  if (!schoolId) return { entries: [], page: 1, hasMore: false };
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const filter = options.category
    ? sql`and (${sql.join(
        AUDIT_CATEGORIES[options.category].map((p) => sql`a.action like ${p}`),
        sql` or `,
      )})`
    : sql``;

  const rows = await withSchool({ schoolId, userId: principal.userId }, async (tx) => {
    const result = await tx.execute<Row>(sql`
      with page as (
        select a.id, a.created_at, a.action, a.entity_type, a.entity_id, a.before, a.after,
               a.actor_user_id
        from audit_logs a
        where a.school_id = ${schoolId}
          ${filter}
        order by a.created_at desc, a.id desc
        limit ${JOURNAL_PAGE_SIZE + 1} offset ${(page - 1) * JOURNAL_PAGE_SIZE}
      )
      select p.id, p.created_at, p.action, p.entity_type, p.before, p.after,
             u.name as actor, u.is_superadmin as actor_is_support,
             coalesce(se.last_name || ' ' || se.first_names, sp.last_name || ' ' || sp.first_names)
               as student,
             c.name as class_name
      from page p
      left join users u on u.id = p.actor_user_id
      left join enrollments e on p.entity_type = 'enrollment' and p.entity_id ~ ${UUID}
        and e.id = (case when p.entity_type = 'enrollment' and p.entity_id ~ ${UUID}
                         then p.entity_id::uuid end)
      left join students se on se.id = e.student_id
      left join payments pay on p.entity_type = 'payment' and p.entity_id ~ ${UUID}
        and pay.id = (case when p.entity_type = 'payment' and p.entity_id ~ ${UUID}
                           then p.entity_id::uuid end)
      left join enrollments pe on pe.id = pay.enrollment_id
      left join students sp on sp.id = pe.student_id
      left join classes c on c.id = (case
        when p.entity_type = 'class' and p.entity_id ~ ${UUID} then p.entity_id::uuid
        when p.entity_type = 'period_closure' and coalesce(p.after, p.before) ->> 'classId' ~ ${UUID}
          then (coalesce(p.after, p.before) ->> 'classId')::uuid
        end)
      order by p.created_at desc, p.id desc
    `);
    return result.rows;
  });

  const entries = rows.slice(0, JOURNAL_PAGE_SIZE).map((r): JournalEntry => ({
    id: r.id,
    createdAt: new Date(r.created_at),
    action: r.action,
    label: actionLabel(r.action),
    actor: r.actor,
    actorIsSupport: r.actor_is_support === true,
    subject: r.student ?? r.class_name,
    details: auditDetails({
      action: r.action,
      entityType: r.entity_type,
      before: r.before,
      after: r.after,
    }),
  }));
  return { entries, page, hasMore: rows.length > JOURNAL_PAGE_SIZE };
}
