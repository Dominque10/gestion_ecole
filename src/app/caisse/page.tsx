import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { inputClass } from "@/components/styles";
import { t } from "@/i18n";
import { brazzavilleDayRange, formatTime, todayInBrazzaville } from "@/lib/dates";
import { formatXAF } from "@/lib/money";
import { listInvoices } from "@/modules/finance/invoices";
import { listCashierPayments } from "@/modules/finance/payments";
import { listStudentEnrollments } from "@/modules/students/enrollments";
import { getStudent, searchStudents } from "@/modules/students/students";
import type { Principal } from "@/server/auth/permissions";
import { requireAction } from "@/server/auth/session";
import { CollectPaymentForm } from "./cash-forms";

export const metadata: Metadata = { title: t("cash.title") };

type Props = Pick<PageProps<"/caisse">, "searchParams">;

export default function CashPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-6xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("cash.title")}</h1>
      <Link
        href="/caisse/cloture"
        className="border-line-strong flex h-12 items-center justify-center rounded-md border bg-white px-4 font-medium"
      >
        {t("nav.closure")}
      </Link>
      <p>{t("cash.intro")}</p>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Content({ searchParams }: Props) {
  const { principal } = await requireAction("payments:collect");
  const query = await searchParams;
  const q = first(query.q) ?? "";
  const studentId = first(query.eleve);
  const results = q && !studentId ? await searchStudents(principal, q) : [];

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[3fr_2fr] lg:items-start">
      <div className="flex flex-col gap-6">
        <form method="get" role="search" className="flex flex-col gap-2">
          <label htmlFor="cash-search" className="font-medium">
            {t("cash.search")}
          </label>
          <div className="flex gap-2">
            <input
              id="cash-search"
              name="q"
              type="search"
              defaultValue={q}
              aria-describedby="cash-search-help"
              className={inputClass}
            />
            <button
              type="submit"
              className="border-line-strong h-12 shrink-0 rounded-md border bg-white px-4 font-medium"
            >
              {t("cash.searchSubmit")}
            </button>
          </div>
          <p id="cash-search-help" className="text-muted text-sm">
            {t("cash.searchHelp")}
          </p>
        </form>

        {q && !studentId && results.length === 0 && <p>{t("cash.noResult")}</p>}
        {results.length > 0 && (
          <ul className="divide-line border-line flex flex-col divide-y rounded-md border bg-white">
            {results.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 p-3">
                <span>
                  <span className="font-medium">
                    {s.lastName} {s.firstNames}
                  </span>
                  <span className="text-muted block text-sm">{s.matricule}</span>
                </span>
                <Link
                  href={`/caisse?eleve=${s.id}`}
                  className="bg-brand flex h-11 items-center rounded-md px-4 font-semibold text-white"
                >
                  {t("cash.pick")}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {studentId && <CollectSection principal={principal} studentId={studentId} />}
      </div>
      <TodaySection principal={principal} />
    </div>
  );
}

async function CollectSection({
  principal,
  studentId,
}: {
  principal: Principal;
  studentId: string;
}) {
  const student = await getStudent(principal, studentId);
  const enrollments = (await listStudentEnrollments(principal, studentId)).filter(
    (e) => e.yearStatus !== "archived",
  );
  const withDue = (
    await Promise.all(
      enrollments.map(async (e) => {
        const invoices = await listInvoices(principal, e.id);
        return { enrollment: e, remaining: invoices.reduce((sum, i) => sum + i.remaining, 0) };
      }),
    )
  ).filter((x) => x.remaining > 0);

  return (
    <section className="border-line flex flex-col gap-4 rounded-lg border bg-white p-4 lg:p-6">
      <h2 className="text-xl font-semibold">
        {t("cash.collectTitle", { nom: `${student.lastName} ${student.firstNames}` })}
      </h2>
      {withDue.length === 0 && <p>{t("cash.noEnrollment")}</p>}
      {withDue.map(({ enrollment, remaining }) => (
        <div key={enrollment.id} className="flex flex-col gap-3">
          <p className="font-medium">
            {t("cash.yearLine", { annee: enrollment.yearLabel, niveau: enrollment.levelName })}
            {" · "}
            {t("cash.remaining", { montant: formatXAF(remaining) })}
          </p>
          <CollectPaymentForm enrollmentId={enrollment.id} />
        </div>
      ))}
    </section>
  );
}

async function TodaySection({ principal }: { principal: Principal }) {
  const rows = await listCashierPayments(principal, brazzavilleDayRange(todayInBrazzaville()));
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  return (
    <section className="border-line flex flex-col gap-3 rounded-lg border bg-white p-4">
      <h2 className="text-lg font-semibold">{t("cash.todayTitle")}</h2>
      {rows.length === 0 ? (
        <p className="text-muted">{t("cash.todayEmpty")}</p>
      ) : (
        <>
          <ul className="divide-line flex flex-col divide-y text-sm">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  <span className="font-medium">{r.studentName}</span>
                  <span className="text-muted block">
                    {formatTime(r.paidAt)} · {t(`finance.methods.${r.method}`)}
                    {r.receiptNumber && ` · ${r.receiptNumber}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`font-semibold ${r.amount < 0 ? "text-danger" : ""}`}>
                    {formatXAF(r.amount)}
                  </span>
                  {r.kind === "payment" && (
                    <Link href={`/caisse/recus/${r.id}`} className="text-brand underline">
                      {t("finance.seeReceipt")}
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="font-semibold">{t("cash.todayTotal", { montant: formatXAF(total) })}</p>
        </>
      )}
    </section>
  );
}
