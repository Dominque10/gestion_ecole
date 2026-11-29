import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@/i18n";
import { getYear, listYears } from "@/modules/settings/years";
import { can } from "@/server/auth/permissions";
import { requireAction } from "@/server/auth/session";
import { YearStatusBadge } from "../year-badge";
import {
  ActivateYearForm,
  CopyStructureForm,
  DeleteYearForm,
  EditYearForm,
  PeriodsForm,
} from "../year-forms";

export const metadata: Metadata = { title: t("years.title") };

export default function YearPage({ params, searchParams }: PageProps<"/parametres/annees/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <Link href="/parametres/annees" className="text-brand underline">
        {t("years.back")}
      </Link>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({
  params,
  searchParams,
}: Pick<PageProps<"/parametres/annees/[id]">, "params" | "searchParams">) {
  const { principal } = await requireAction("settings:read");
  const { id } = await params;
  const query = await searchParams;
  const isNew = query.nouvelle === "1";
  const justActivated = query.activee === "1";
  const year = await getYear(principal, id);
  const canEdit = can(principal, "settings:write");
  const readOnly = !canEdit || year.status === "archived";
  const allYears = await listYears(principal);
  const current = allYears.find((y) => y.status === "active");
  const copySources = allYears
    .filter((y) => y.id !== year.id)
    .map((y) => ({ id: y.id, label: y.label }));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold lg:text-[28px]">
          {t("years.yearTitle", { nom: year.label })}
        </h1>
        <YearStatusBadge status={year.status} />
      </div>
      {isNew && (
        <p role="status" className="bg-ok-soft text-ok rounded-md p-3">
          {t("years.created", { nom: year.label })}
        </p>
      )}
      {justActivated && year.status === "active" && (
        <p role="status" className="bg-ok-soft text-ok rounded-md p-3">
          {t("years.activated", { nom: year.label })}
        </p>
      )}
      {year.status === "archived" && (
        <p className="bg-fill rounded-md p-3">{t("years.archivedNotice")}</p>
      )}

      <h2 className="text-xl font-semibold">{t("years.periodsTitle")}</h2>
      {!readOnly && <p>{t("years.periodsHelp")}</p>}
      <PeriodsForm year={year} readOnly={readOnly} />

      <h2 className="text-xl font-semibold">{t("years.editTitle")}</h2>
      <EditYearForm year={year} readOnly={readOnly} />

      {canEdit && year.status === "upcoming" && (
        <>
          {copySources.length > 0 && <CopyStructureForm year={year} sources={copySources} />}
          <ActivateYearForm year={year} currentLabel={current?.label ?? null} />
          <DeleteYearForm year={year} />
        </>
      )}
    </>
  );
}
