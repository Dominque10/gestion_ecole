import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthFrame, AuthTitle } from "@/components/auth-frame";
import { t } from "@/i18n";
import { DEMO_PARENT, DEMO_PASSWORD, DEMO_SCHOOL, DEMO_STAFF } from "@/modules/demo/accounts";
import { isDemoSite } from "@/server/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t("login.title") };

export default function LoginPage() {
  return (
    <AuthFrame>
      <AuthTitle title={t("login.welcome")} intro={t("login.audience")} />
      <Suspense fallback={null}>
        <DemoAccounts />
      </Suspense>
      <LoginForm />
      <p className="text-muted before:bg-line after:bg-line flex items-center gap-3 text-sm before:h-px before:flex-1 after:h-px after:flex-1">
        {t("login.parentQuestion")}
      </p>
      <Link
        href="/parent/connexion"
        prefetch={false}
        className="border-line-strong text-brand hover:bg-subtle flex min-h-12 items-center justify-center rounded-md border bg-white font-semibold"
      >
        {t("parent.staffLink")}
      </Link>
    </AuthFrame>
  );
}

/** Site de démonstration seulement (DEMO_SITE=true) : comptes partagés de l'école fictive. */
async function DemoAccounts() {
  await connection();
  if (!isDemoSite()) return null;
  return (
    <details className="border-warn-line bg-warn-soft rounded-md border px-4 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">
        {t("demo.accountsTitle")}
      </summary>
      <div className="flex flex-col gap-2 pb-4">
        <p>{t("demo.accountsIntro", { code: DEMO_SCHOOL.code, password: DEMO_PASSWORD })}</p>
        <ul className="flex flex-col gap-1">
          {DEMO_STAFF.map((s) => (
            <li key={s.role}>
              <span className="font-medium">{t(`demo.roles.${s.role}`)}</span> : {s.identifier}
            </li>
          ))}
        </ul>
        <p>{t("demo.parentAccount", { phone: DEMO_PARENT.phone })}</p>
      </div>
    </details>
  );
}
