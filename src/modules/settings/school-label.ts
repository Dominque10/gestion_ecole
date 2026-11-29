import { and, eq } from "drizzle-orm";
import type { Principal } from "@/server/auth/permissions";
import { withSchool } from "@/server/db/client";
import { academicYears, schools } from "@/server/db/schema";

/** Nom de l'école de la session et année active, pour le menu (rien pour une session de plateforme). */
export async function getSchoolLabel(
  principal: Principal,
): Promise<{ name: string; year: string | null } | null> {
  const { schoolId, userId } = principal;
  if (!schoolId) return null;
  return withSchool({ schoolId, userId }, async (tx) => {
    const [row] = await tx
      .select({ name: schools.name, year: academicYears.label })
      .from(schools)
      .leftJoin(
        academicYears,
        and(eq(academicYears.schoolId, schools.id), eq(academicYears.status, "active")),
      )
      .where(eq(schools.id, schoolId));
    return row ?? null;
  });
}
