import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@/i18n";
import { getGradingRules } from "@/modules/grading/settings";
import { can } from "@/server/auth/permissions";
import { requireAction } from "@/server/auth/session";
import { GradingRulesForm } from "./rules-form";

export const metadata: Metadata = { title: t("gradingRules.title") };

export default function GradingRulesPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("gradingRules.title")}</h1>
      <p>{t("gradingRules.intro")}</p>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const { principal } = await requireAction("settings:read");
  const rules = await getGradingRules(principal);
  const readOnly = !can(principal, "settings:write");
  return (
    <>
      {readOnly && <p className="bg-fill rounded-md p-3">{t("gradingRules.readOnly")}</p>}
      <GradingRulesForm rules={rules} readOnly={readOnly} />
    </>
  );
}
