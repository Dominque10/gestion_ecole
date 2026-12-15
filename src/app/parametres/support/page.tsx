import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@/i18n";
import { formatDateTime } from "@/lib/dates";
import { requireAction } from "@/server/auth/session";
import { getSupportAccess, SUPPORT_DEFAULT_HOURS, SUPPORT_DURATIONS } from "@/server/auth/support";
import { GrantSupportForm, RevokeSupportForm } from "./support-forms";

export const metadata: Metadata = { title: t("supportAccess.title") };

export default function SupportAccessPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("supportAccess.title")}</h1>
      <p>{t("supportAccess.intro")}</p>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const { principal } = await requireAction("support:grant");
  const { accounts, grants } = await getSupportAccess(principal);
  const active = grants.filter((g) => g.active);
  const ended = grants.filter((g) => !g.active);
  return (
    <>
      {active.length === 0 ? (
        <p className="bg-brand-soft rounded-md p-3">{t("supportAccess.none")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {active.map((g) => (
            <li
              key={g.userId}
              className="bg-warn-soft border-warn-line flex flex-col gap-3 rounded-md border p-4"
            >
              <p className="font-medium">
                {t("supportAccess.active", {
                  nom: g.name,
                  date: formatDateTime(g.expiresAt),
                  par: g.grantedBy ?? "—",
                })}
              </p>
              <RevokeSupportForm userId={g.userId} name={g.name} />
            </li>
          ))}
        </ul>
      )}
      {ended.map((g) => (
        <p key={g.userId} className="text-muted text-sm">
          {t("supportAccess.ended", { nom: g.name, date: formatDateTime(g.expiresAt) })}
        </p>
      ))}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("supportAccess.grantTitle")}</h2>
        {accounts.length === 0 ? (
          <p>{t("supportAccess.noAccount")}</p>
        ) : (
          <GrantSupportForm
            accounts={accounts}
            durations={SUPPORT_DURATIONS}
            defaultHours={SUPPORT_DEFAULT_HOURS}
          />
        )}
      </section>
      <Link href="/journal?theme=support" className="text-brand underline">
        {t("supportAccess.history")}
      </Link>
    </>
  );
}
