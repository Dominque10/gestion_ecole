import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DownloadPdfButton } from "@/components/download-pdf-button";
import { Icon } from "@/components/icons";
import { t } from "@/i18n";
import { formatDay } from "@/lib/dates";
import { formatXAF } from "@/lib/money";
import {
  getChildAccount,
  getChildAttendance,
  getChildBulletins,
  getChildSummary,
  type ChildAccount,
  type ChildAttendance,
  type ChildBulletins,
} from "@/modules/parents/child";
import { requireAction } from "@/server/auth/session";
import { onlinePaymentEnabled } from "@/server/env";
import {
  getChildAnnouncements,
  type ChildAnnouncement,
} from "@/modules/announcements/announcements";

export const metadata: Metadata = { title: t("parent.loginTitle") };

type Props = Pick<PageProps<"/parent/enfant/[enrollmentId]">, "params">;

/**
 * Page d'un enfant pour son parent (4b) : une seule page, légère, lisible sur un petit téléphone.
 * L'essentiel en haut (reste à payer, bulletins, absences), le détail en dessous.
 */
export default function ChildPage({ params }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 p-4 pb-24">
      <Link href="/parent" className="text-brand underline">
        {t("parent.backToChildren")}
      </Link>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: Props) {
  const { principal } = await requireAction("parent:view");
  const { enrollmentId } = await params;
  const child = await getChildSummary(principal, enrollmentId);
  // Enfant d'une autre école (ou d'un autre parent) : retour à la liste, qui sait basculer la session.
  if (!child) redirect("/parent");
  const [account, bulletins, attendance, news] = await Promise.all([
    getChildAccount(principal, enrollmentId),
    getChildBulletins(principal, enrollmentId),
    getChildAttendance(principal, enrollmentId),
    getChildAnnouncements(principal, enrollmentId),
  ]);
  return (
    <>
      <section className="bg-brand flex flex-col gap-1 rounded-lg p-4 text-white">
        <h1 className="text-2xl font-bold lg:text-[28px]">
          {child.lastName} {child.firstNames}
        </h1>
        <p>
          {t("parent.childLine", {
            classe: child.className ?? t("parent.noClass"),
            ecole: child.schoolName,
          })}
        </p>
        <p className="text-brand-pale text-sm">
          {child.yearLabel} · {child.matricule}
        </p>
      </section>
      <Fees account={account} enrollmentId={enrollmentId} />
      <Bulletins data={bulletins} />
      <Absences data={attendance} />
      <News items={news} />
      <nav
        aria-label={t("menu.shortcuts")}
        className="border-line fixed inset-x-0 bottom-0 flex h-16 border-t bg-white"
      >
        {(
          [
            ["/parent", "home", "nav.home"],
            ["#frais", "cash", "parentSpace.tabFees"],
            ["#bulletins", "document", "parentSpace.tabBulletins"],
            ...(news.length > 0
              ? ([["#annonces", "message", "parentSpace.tabNews"]] as const)
              : []),
          ] as const
        ).map(([href, icon, label]) => (
          <a
            key={href}
            href={href}
            className="text-muted flex flex-1 flex-col items-center justify-center gap-1 text-xs font-medium"
          >
            <Icon name={icon} />
            {t(label)}
          </a>
        ))}
      </nav>
    </>
  );
}

function Fees({ account, enrollmentId }: { account: ChildAccount; enrollmentId: string }) {
  const receipts = account.payments.filter((p) => p.kind === "payment");
  return (
    <section id="frais" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t("parentSpace.feesTitle")}</h2>
      <div
        className={`rounded-lg border p-4 ${account.remaining === 0 ? "border-ok bg-ok-soft" : account.overdue > 0 ? "border-danger-line bg-white" : "border-line bg-white"}`}
      >
        {account.remaining === 0 ? (
          <p className="text-ok text-lg font-semibold">{t("parentSpace.allPaid")}</p>
        ) : (
          <>
            <p>{t("parentSpace.remaining")}</p>
            <p className="text-3xl font-bold tabular-nums">{formatXAF(account.remaining)}</p>
            {account.overdue > 0 && (
              <p className="text-danger font-semibold">
                {t("parentSpace.overdue", { montant: formatXAF(account.overdue) })}
              </p>
            )}
            {onlinePaymentEnabled() ? (
              <Link
                href={`/parent/enfant/${enrollmentId}/payer`}
                className="bg-brand mt-3 flex min-h-12 items-center justify-center rounded-md px-4 text-center font-semibold text-white"
              >
                {t("online.payButton")}
              </Link>
            ) : (
              <p className="text-muted mt-3">{t("online.payAtSchool")}</p>
            )}
          </>
        )}
      </div>
      {account.invoices.length > 0 && (
        <details className="border-line rounded-lg border bg-white">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 font-medium">
            {t("parentSpace.installments", { n: account.invoices.length })}
          </summary>
          <ul className="divide-line border-line divide-y border-t">
            {account.invoices.map((i) => (
              <li key={i.id} className="flex flex-col px-4 py-2">
                <span className="font-medium">
                  {i.installmentCount > 1
                    ? t("parentSpace.installmentLabel", {
                        frais: i.feeName,
                        n: i.installmentNumber,
                        total: i.installmentCount,
                      })
                    : i.feeName}
                </span>
                <span className="text-muted text-sm">
                  {t("parentSpace.installmentLine", {
                    date: formatDay(i.dueDate),
                    montant: formatXAF(i.due),
                  })}
                </span>
                <span
                  className={`text-sm font-medium ${i.remaining === 0 ? "text-ok" : "text-danger"}`}
                >
                  {i.remaining === 0
                    ? t("parentSpace.paid")
                    : t("parentSpace.toPay", { montant: formatXAF(i.remaining) })}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {receipts.length > 0 && (
        <details className="border-line rounded-lg border bg-white">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 font-medium">
            {t("parentSpace.receipts", { n: receipts.length })}
          </summary>
          <ul className="border-line flex flex-col gap-3 border-t p-4">
            {receipts.map((p) => (
              <li key={p.id} className="flex flex-col gap-2">
                <span>
                  {t("parentSpace.receiptLine", {
                    numero: p.receiptNumber ?? "",
                    date: formatDay(p.paidAt.toISOString().slice(0, 10)),
                    montant: formatXAF(p.amount),
                  })}
                  {p.reversed && <span className="text-danger"> {t("parentSpace.cancelled")}</span>}
                </span>
                <DownloadPdfButton
                  request={{ kind: "receipt", paymentId: p.id, format: "A5" }}
                  label={t("parentSpace.downloadReceipt")}
                  variant="secondary"
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Bulletins({ data }: { data: ChildBulletins }) {
  return (
    <section id="bulletins" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t("parentSpace.bulletinsTitle")}</h2>
      {data.blocked ? (
        <p className="bg-warn-soft rounded-lg p-4">{t("parentSpace.bulletinsBlocked")}</p>
      ) : data.bulletins.length === 0 ? (
        <p className="text-muted">{t("parentSpace.noBulletin")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.bulletins.map((b) => (
            <li
              key={b.reportCardId}
              className="border-line flex flex-col gap-2 rounded-lg border bg-white p-4"
            >
              <span className="font-medium">
                {t("parentSpace.bulletinOf", { periode: b.label })}
              </span>
              <DownloadPdfButton
                request={{ kind: "bulletin", reportCardId: b.reportCardId }}
                label={t("parentSpace.downloadBulletin")}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Absences({ data }: { data: ChildAttendance }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t("parentSpace.absencesTitle")}</h2>
      <p>
        {t("parentSpace.absencesSummary", {
          absences: data.absences,
          nonjustifiees: data.unjustified,
          retards: data.lates,
        })}
      </p>
      {data.unjustified > 0 && (
        <p className="text-danger text-sm">{t("parentSpace.justifyHint")}</p>
      )}
      {data.recent.length > 0 && (
        <ul className="divide-line border-line divide-y rounded-lg border bg-white">
          {data.recent.map((r, i) => (
            <li key={`${r.date}-${i}`} className="flex flex-col px-4 py-2 text-sm">
              <span className="font-medium">
                {formatDay(r.date)} — {r.slotLabel} :{" "}
                {t(r.status === "absent" ? "parentSpace.absent" : "parentSpace.late")}
              </span>
              <span className={r.justified ? "text-ok" : "text-danger"}>
                {r.justified
                  ? t("parentSpace.justified", { motif: r.reason ?? "" })
                  : t("parentSpace.notJustified")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function News({ items }: { items: ChildAnnouncement[] }) {
  if (items.length === 0) return null;
  return (
    <section id="annonces" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t("announcements.parentTitle")}</h2>
      <ul className="flex flex-col gap-2">
        {items.slice(0, 3).map((a) => (
          <li
            key={a.id}
            className="border-brand bg-brand-soft flex flex-col gap-1 rounded-lg border-l-4 p-3"
          >
            <span className="font-semibold">{a.title}</span>
            <span>{a.body}</span>
            <span className="text-muted text-sm">
              {formatDay(a.createdAt.toISOString().slice(0, 10))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
