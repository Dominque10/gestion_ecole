import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/i18n";
import { formatDay } from "@/lib/dates";
import { listClosures } from "@/modules/finance/closures";
import { requireAction } from "@/server/auth/session";
import { ReopenClosureForm } from "../cash-forms";
import { ClosureDetails } from "../closure-details";

export const metadata: Metadata = { title: t("closure.listTitle") };

type Props = Pick<PageProps<"/caisse/clotures">, "searchParams">;

export default function ClosuresPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("closure.listTitle")}</h1>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: Props) {
  const { principal } = await requireAction("cash:reopen");
  const reopened = (await searchParams).rouverte === "1";
  const closures = await listClosures(principal);
  return (
    <>
      {reopened && (
        <p role="status" className="bg-ok-soft text-ok rounded-md p-3">
          {t("closure.reopened")}
        </p>
      )}
      {closures.length === 0 ? (
        <p>{t("closure.historyEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {closures.map((c) => (
            <li
              key={c.id}
              className="border-line flex flex-col gap-2 rounded-md border bg-white p-3"
            >
              <p className="flex flex-wrap items-center justify-between gap-2 font-medium">
                <span>
                  {t("closure.listLine", { date: formatDay(c.day), caissier: c.cashierName })}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-sm ${
                    c.status === "closed" ? "bg-ok-soft text-ok" : "bg-track text-ink-soft"
                  }`}
                >
                  {c.status === "closed" ? t("closure.closedBadge") : t("closure.reopenedBadge")}
                </span>
              </p>
              <ClosureDetails closure={c} />
              {c.status === "closed" && <ReopenClosureForm closureId={c.id} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
