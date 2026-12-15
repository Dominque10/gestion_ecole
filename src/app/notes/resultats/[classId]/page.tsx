import type { Metadata } from "next";
import Link from "next/link";
import { ExportButtons } from "@/components/export-card";
import { Suspense } from "react";
import { inputClass } from "@/components/styles";
import { t } from "@/i18n";
import { formatDateTime, formatMonth } from "@/lib/dates";
import type { Stats } from "@/modules/grading/averages";
import { GradingError } from "@/modules/grading/errors";
import {
  getAnnualResults,
  getClassResults,
  type AnnualResults,
  type ClassResults,
} from "@/modules/grading/results";
import { can, type Principal } from "@/server/auth/permissions";
import { requireAction } from "@/server/auth/session";
import { refusalMessage } from "@/server/forms";
import { ClosePeriodForm, ReopenPeriodForm } from "../closure-forms";
import { PublishBulletinsForm } from "../../council-forms";
import { DownloadPdfButton } from "@/components/download-pdf-button";
import { monthPublication } from "@/modules/grading/bulletins";

export const metadata: Metadata = { title: t("results.title") };

type Props = Pick<PageProps<"/notes/resultats/[classId]">, "params" | "searchParams">;

const ANNUAL = "annee";

export default function ClassResultsPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-6xl lg:p-8">
      <Link href="/notes/resultats" className="text-brand underline">
        {t("results.backToClasses")}
      </Link>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** 12,7 → « 12,70 » ; null → « — ». */
const num = (value: number | null) => (value === null ? "—" : value.toFixed(2).replace(".", ","));
const rankText = (rank: number | null, tied: boolean) =>
  rank === null
    ? t("results.unranked")
    : t(tied ? "results.rankTied" : "results.rank", { n: rank, suffixe: rank === 1 ? "er" : "e" });

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function Content({ params, searchParams }: Props) {
  const { principal } = await requireAction("grades:write");
  const { classId } = await params;
  const query = await searchParams;
  const choice = first(query.periode);
  const month = first(query.mois);
  let data: { annual: AnnualResults } | { period: ClassResults };
  try {
    data =
      choice === ANNUAL
        ? { annual: await getAnnualResults(principal, classId) }
        : { period: await getClassResults(principal, classId, choice, month) };
  } catch (error) {
    if (error instanceof GradingError) return <p role="alert">{refusalMessage(error)}</p>;
    throw error;
  }
  if ("annual" in data) {
    return (
      <>
        <Header
          classId={classId}
          className={data.annual.className}
          periods={data.annual.periods}
          choice={ANNUAL}
        />
        <Link
          href={`/notes/resultats/${classId}/conseil?periode=annee`}
          className="bg-brand flex min-h-12 items-center rounded-md px-4 font-semibold text-white"
        >
          {t("council.annualLink")}
        </Link>
        <AnnualView results={data.annual} />
        <ExportButtons request={{ list: "results", classId, periodKey: "annee" }} />
      </>
    );
  }
  const results = data.period;
  return (
    <>
      <Header
        classId={classId}
        className={results.className}
        periods={results.periods}
        choice={results.period.id}
      />
      <MonthsNav results={results} />
      {results.month === null ? (
        <>
          <ClosureBox results={results} principal={principal} />
          <Link
            href={`/notes/resultats/${results.classId}/conseil?periode=${results.period.id}`}
            className="bg-brand flex min-h-12 items-center rounded-md px-4 font-semibold text-white"
          >
            {t("council.link")}
          </Link>
        </>
      ) : (
        <>
          <p className="text-muted text-sm">
            {t("results.monthHelp", { mois: formatMonth(results.month) })}
          </p>
          <MonthBulletins
            results={results as ClassResults & { month: string }}
            principal={principal}
            publishedAt={await monthPublication(
              principal,
              results.classId,
              results.period.id,
              results.month,
            )}
          />
        </>
      )}
      <PeriodView results={results} />
      {results.month === null && (
        <ExportButtons
          request={{ list: "results", classId: results.classId, periodKey: results.period.id }}
        />
      )}
    </>
  );
}

function Header({
  classId,
  className,
  periods,
  choice,
}: {
  classId: string;
  className: string;
  periods: { id: string; label: string }[];
  choice: string;
}) {
  return (
    <>
      <h1 className="text-2xl font-bold lg:text-[28px]">
        {t("results.classTitle", { classe: className })}
      </h1>
      <form method="get" action={`/notes/resultats/${classId}`} className="flex items-end gap-3">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="results-period" className="font-medium">
            {t("grading.period")}
          </label>
          <select
            id="results-period"
            name="periode"
            defaultValue={choice}
            className={`${inputClass} bg-white`}
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value={ANNUAL}>{t("results.annual")}</option>
          </select>
        </div>
        <button
          type="submit"
          className="border-line-strong h-12 rounded-md border bg-white px-4 font-medium"
        >
          {t("grading.showPeriod")}
        </button>
      </form>
    </>
  );
}

/** Liens vers les mois de la période (notes hors composition, H164) et vers la période entière. */
function MonthsNav({ results }: { results: ClassResults }) {
  if (results.months.length === 0) return null;
  const base = `/notes/resultats/${results.classId}?periode=${results.period.id}`;
  const links = [
    {
      key: "periode",
      href: base,
      label: t("results.wholePeriod"),
      current: results.month === null,
    },
    ...results.months.map((m) => ({
      key: m,
      href: `${base}&mois=${m}`,
      label: formatMonth(m),
      current: results.month === m,
    })),
  ];
  return (
    <nav aria-label={t("results.monthsNav")} className="flex flex-wrap gap-2">
      {links.map((l) => (
        <Link
          key={l.key}
          href={l.href}
          aria-current={l.current ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-full border px-4 ${
            l.current ? "bg-brand border-brand text-white" : "border-line bg-white"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Bulletins mensuels (H168) : sans conseil de classe, publiés par la direction. */
function MonthBulletins({
  results,
  principal,
  publishedAt,
}: {
  results: ClassResults & { month: string };
  principal: Principal;
  publishedAt: Date | null;
}) {
  const label = formatMonth(results.month);
  return (
    <section className="border-line flex flex-col gap-3 rounded-md border bg-white p-4">
      <h2 className="text-lg font-semibold">{t("bulletins.monthTitle", { mois: label })}</h2>
      <p>
        {publishedAt
          ? t("bulletins.monthPublished", { date: formatDateTime(publishedAt) })
          : t("bulletins.monthDraft")}
      </p>
      {results.yearStatus !== "archived" && can(principal, "reportcards:publish") && (
        <PublishBulletinsForm
          hidden={{ classe: results.classId, periode: results.period.id, mois: results.month }}
          className={results.className}
          label={t(publishedAt ? "bulletins.monthRepublish" : "bulletins.monthPublish")}
          confirm={t("bulletins.monthPublishConfirm", {
            classe: results.className,
            mois: label,
          })}
        />
      )}
      <DownloadPdfButton
        request={{
          kind: "bulletins",
          classId: results.classId,
          periodKey: results.period.id,
          month: results.month,
        }}
        label={t(publishedAt ? "bulletins.download" : "bulletins.downloadDraft")}
        variant={publishedAt ? "primary" : "secondary"}
      />
    </section>
  );
}

function ClosureBox({ results, principal }: { results: ClassResults; principal: Principal }) {
  const { closure, period } = results;
  const writable = results.yearStatus !== "archived";
  const formProps = {
    classId: results.classId,
    periodId: period.id,
    className: results.className,
    periodLabel: period.label,
  };
  return (
    <section
      className={`flex flex-col gap-3 rounded-md p-4 ${
        closure.state === "closed" ? "bg-fill" : "border-line border bg-white"
      }`}
    >
      <h2 className="text-lg font-semibold">{t("results.closureTitle")}</h2>
      <p>
        {closure.state === "closed"
          ? t("results.stateClosed", {
              date: formatDateTime(closure.closedAt as Date),
              nom: closure.closedByName ?? "",
            })
          : closure.state === "reopened"
            ? t("results.stateReopened", {
                date: formatDateTime(closure.reopenedAt as Date),
                motif: closure.reopenReason ?? "",
              })
            : t("results.stateOpen")}
      </p>
      {writable && closure.state !== "closed" && can(principal, "periods:close") && (
        <ClosePeriodForm {...formProps} />
      )}
      {writable && closure.state === "closed" && can(principal, "grades:unlock") && (
        <ReopenPeriodForm {...formProps} />
      )}
    </section>
  );
}

function StatsLine({ stats }: { stats: Stats }) {
  return (
    <p className="bg-brand-soft rounded-md p-3">
      {t("results.classStats", {
        moyenne: num(stats.average),
        haut: num(stats.highest),
        bas: num(stats.lowest),
      })}
    </p>
  );
}

/** Précision après le nom d'une matière : barème propre, facultative ou non notée. */
function SubjectNote({ subject }: { subject: ClassResults["subjects"][number] }) {
  const notes = [
    subject.maxScore !== null ? t("results.scaleOf", { n: subject.maxScore }) : null,
    subject.optional ? t("results.optional") : null,
    subject.graded ? null : t("results.ungraded"),
  ].filter(Boolean);
  if (notes.length === 0) return null;
  return <span className="text-muted"> {notes.join(" ")}</span>;
}

function PeriodView({ results }: { results: ClassResults }) {
  if (results.students.length === 0) return <p>{t("grading.noStudents")}</p>;
  const ordered = [...results.students].sort(
    (x, y) => (x.rank ?? Infinity) - (y.rank ?? Infinity) || x.lastName.localeCompare(y.lastName),
  );
  return (
    <>
      <StatsLine stats={results.classStats} />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("results.studentsTitle")}</h2>
        <ol className="flex flex-col gap-2">
          {ordered.map((s) => (
            <li key={s.enrollmentId} className="border-line rounded-md border bg-white">
              <details>
                <summary className="flex min-h-12 cursor-pointer flex-wrap items-center gap-x-3 px-3 py-2">
                  <span className="text-muted w-24 text-sm">{rankText(s.rank, s.tied)}</span>
                  <span className="flex-1 font-medium">
                    {s.lastName} {s.firstNames}
                  </span>
                  <span className="font-semibold">{num(s.average)}</span>
                  {(s.appreciation || s.mention) && (
                    <span className="text-brand w-full text-sm">
                      {[s.appreciation, s.mention].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </summary>
                <table className="border-line w-full border-t text-sm">
                  <thead>
                    <tr className="text-muted text-left">
                      <th className="px-3 py-1 font-medium">{t("results.subject")}</th>
                      <th className="px-1 py-1 text-right font-medium">{t("results.average")}</th>
                      <th className="px-1 py-1 text-right font-medium">{t("results.coef")}</th>
                      <th className="px-3 py-1 text-right font-medium">{t("results.points")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.subjects.map((subject, i) => (
                      <tr key={subject.subjectId} className="border-line border-t">
                        <td className="px-3 py-1">
                          {subject.name}
                          <SubjectNote subject={subject} />
                          {s.subjects[i].appreciation && (
                            <span className="text-brand block text-xs">
                              {s.subjects[i].appreciation}
                            </span>
                          )}
                        </td>
                        <td className="px-1 py-1 text-right">
                          {s.subjects[i].average === null
                            ? t("results.notGraded")
                            : num(s.subjects[i].average)}
                        </td>
                        <td className="px-1 py-1 text-right">{subject.coefficient}</td>
                        <td className="px-3 py-1 text-right">{num(s.subjects[i].points)}</td>
                      </tr>
                    ))}
                    <tr className="border-line border-t font-medium">
                      <td className="px-3 py-1">{t("results.total")}</td>
                      <td />
                      <td className="px-1 py-1 text-right">{s.totalCoefficients}</td>
                      <td className="px-3 py-1 text-right">{num(s.totalPoints)}</td>
                    </tr>
                  </tbody>
                </table>
              </details>
            </li>
          ))}
        </ol>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("results.subjectsTitle")}</h2>
        <div className="border-line overflow-x-auto rounded-lg border bg-white px-4 py-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted text-left">
                <th className="py-1 font-medium">{t("results.subject")}</th>
                <th className="py-1 text-right font-medium">{t("results.classAverage")}</th>
                <th className="py-1 text-right font-medium">{t("results.highest")}</th>
                <th className="py-1 text-right font-medium">{t("results.lowest")}</th>
              </tr>
            </thead>
            <tbody>
              {results.subjects.map((subject, i) => (
                <tr key={subject.subjectId} className="border-line border-t">
                  <td className="py-1">
                    {subject.name}
                    <SubjectNote subject={subject} />
                  </td>
                  <td className="py-1 text-right">{num(results.subjectStats[i].average)}</td>
                  <td className="py-1 text-right">{num(results.subjectStats[i].highest)}</td>
                  <td className="py-1 text-right">{num(results.subjectStats[i].lowest)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function AnnualView({ results }: { results: AnnualResults }) {
  if (results.students.length === 0) return <p>{t("grading.noStudents")}</p>;
  const ordered = [...results.students].sort(
    (x, y) => (x.rank ?? Infinity) - (y.rank ?? Infinity) || x.lastName.localeCompare(y.lastName),
  );
  return (
    <>
      <p className="text-muted text-sm">{t("results.annualHelp")}</p>
      <StatsLine stats={results.classStats} />
      <ol className="flex flex-col gap-2">
        {ordered.map((s) => (
          <li
            key={s.enrollmentId}
            className="border-line flex flex-col gap-1 rounded-md border bg-white px-3 py-2"
          >
            <div className="flex flex-wrap items-center gap-x-3">
              <span className="text-muted w-24 text-sm">{rankText(s.rank, s.tied)}</span>
              <span className="flex-1 font-medium">
                {s.lastName} {s.firstNames}
              </span>
              <span className="font-semibold">{num(s.average)}</span>
            </div>
            <p className="text-muted text-sm">
              {results.periods.map((p, i) => `${p.label} : ${num(s.periods[i])}`).join(" · ")}
            </p>
            {(s.appreciation || s.mention) && (
              <p className="text-brand text-sm">
                {[s.appreciation, s.mention].filter(Boolean).join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
