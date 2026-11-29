import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@/i18n";
import { getSetupStatus, SETUP_LINKS } from "@/modules/settings/setup-status";
import { requireAction } from "@/server/auth/session";

export const metadata: Metadata = { title: t("setup.title") };

export default function SetupPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("setup.title")}</h1>
      <p>{t("setup.intro")}</p>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const { principal } = await requireAction("settings:read");
  const status = await getSetupStatus(principal);
  const doneCount = status.steps.filter((s) => s.done).length;
  return (
    <>
      <p className="font-medium">
        {t("setup.progress", { faites: doneCount, total: status.steps.length })}
      </p>
      {status.next ? (
        <Link
          href={SETUP_LINKS[status.next]}
          className="bg-brand flex h-12 items-center justify-center rounded-md px-4 font-semibold text-white"
        >
          {t("setup.continue", { etape: t(`setup.steps.${status.next}`) })}
        </Link>
      ) : (
        <p role="status" className="bg-ok-soft text-ok rounded-md p-3">
          {t("setup.allDone")}
        </p>
      )}
      <ol className="flex flex-col gap-2">
        {status.steps.map(({ step, done }, i) => (
          <li key={step}>
            <Link
              href={SETUP_LINKS[step]}
              className="border-line flex items-center justify-between gap-3 rounded-md border bg-white p-3"
            >
              <span>
                {i + 1}. {t(`setup.steps.${step}`)}
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium ${
                  done ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"
                }`}
              >
                {done ? t("setup.done") : t("setup.todo")}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
