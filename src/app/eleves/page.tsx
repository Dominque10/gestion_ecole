import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { inputClass } from "@/components/styles";
import { t } from "@/i18n";
import { searchStudents } from "@/modules/students/students";
import { can } from "@/server/auth/permissions";
import { requireAction } from "@/server/auth/session";

export const metadata: Metadata = { title: t("students.title") };

type Props = Pick<PageProps<"/eleves">, "searchParams">;

export default function StudentsPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-6xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("students.title")}</h1>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: Props) {
  const { principal } = await requireAction("students:read");
  const raw = (await searchParams).q;
  const query = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const results = await searchStudents(principal, query);
  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row">
        {can(principal, "students:write") && (
          <Link
            href="/eleves/nouveau"
            className="bg-brand flex h-12 items-center justify-center rounded-md px-4 font-semibold text-white"
          >
            {t("students.new")}
          </Link>
        )}
        {can(principal, "students:write") && (
          <Link
            href="/eleves/import"
            className="border-line-strong flex h-12 items-center justify-center rounded-md border bg-white px-4 font-medium"
          >
            {t("studentImport.link")}
          </Link>
        )}
      </div>
      {/* Recherche : simple formulaire GET (fonctionne même avant le chargement du script). */}
      <form method="get" role="search" className="flex flex-col gap-2">
        <label htmlFor="student-search" className="font-medium">
          {t("students.search")}
        </label>
        <div className="flex gap-2">
          <input
            id="student-search"
            name="q"
            type="search"
            defaultValue={query}
            aria-describedby="student-search-help"
            className={inputClass}
          />
          <button
            type="submit"
            className="border-line-strong h-12 shrink-0 rounded-md border bg-white px-4 font-medium"
          >
            {t("students.searchSubmit")}
          </button>
        </div>
        <p id="student-search-help" className="text-muted text-sm">
          {t("students.searchHelp")}
        </p>
      </form>

      <p className="text-sm font-medium" aria-live="polite">
        {query ? t("students.results", { n: results.length }) : t("students.recent")}
      </p>
      {results.length === 0 ? (
        <p>{query ? t("students.noResult") : t("students.empty")}</p>
      ) : (
        <ul className="divide-line border-line flex flex-col divide-y rounded-md border bg-white">
          {results.map((s) => (
            <li key={s.id}>
              <Link href={`/eleves/${s.id}`} className="flex items-center gap-3 p-3">
                <span
                  aria-hidden="true"
                  className="bg-brand-soft text-brand flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                >
                  {s.lastName[0]}
                  {s.firstNames[0]}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">
                    {s.lastName} {s.firstNames}
                  </span>
                  <span className="text-muted text-sm">
                    {s.matricule}
                    {s.primaryGuardianPhone && ` · ${s.primaryGuardianPhone}`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
