import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FullLogo } from "@/components/logo";
import { t } from "@/i18n";
import { DEMO_PARENT, DEMO_PASSWORD, DEMO_SCHOOL, DEMO_STAFF } from "@/modules/demo/accounts";
import { isDemoSite } from "@/server/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t("login.title") };

export default function LoginPage() {
  return (
    <main className="lg:bg-canvas flex flex-1 flex-col bg-white lg:flex-row">
      {/* Téléphone : bandeau avec le logo. Ordinateur : panneau à droite, logo fondu dans la photo. */}
      <div className="bg-brand relative flex flex-col overflow-hidden pt-6 pb-11 lg:order-2 lg:m-5 lg:ml-0 lg:flex-[1.1] lg:rounded-[28px] lg:p-0">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[url(/brand/puzzle.svg)] bg-center opacity-5"
        />
        <div className="relative flex items-center justify-center lg:flex-1 lg:py-8">
          <FullLogo className="w-[190px] lg:w-[330px]" />
        </div>
        <div className="relative hidden lg:block lg:h-[52%]">
          {/* eslint-disable-next-line @next/next/no-img-element -- image fixe, non téléchargée sur téléphone (masquée et « lazy ») */}
          <img
            src="/brand/connexion.webp"
            alt=""
            width={1080}
            height={589}
            loading="lazy"
            className="absolute inset-0 size-full object-cover object-[60%_60%]"
          />
          <div className="from-brand via-brand/25 absolute inset-0 bg-linear-to-b via-30% to-transparent to-60%" />
        </div>
      </div>
      <div className="relative -mt-6 flex flex-1 justify-center rounded-t-3xl bg-white px-6 py-8 lg:order-1 lg:mt-0 lg:items-center lg:rounded-none lg:bg-transparent lg:p-12">
        <div className="flex w-full max-w-[400px] flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[26px] font-bold lg:text-3xl">{t("login.welcome")}</h1>
            <p className="text-muted text-[15px]">{t("login.audience")}</p>
          </div>
          <Suspense fallback={null}>
            <DemoAccounts />
          </Suspense>
          <LoginForm />
          <p className="text-muted before:bg-line after:bg-line flex items-center gap-3 text-sm before:h-px before:flex-1 after:h-px after:flex-1">
            {t("login.parentQuestion")}
          </p>
          <Link
            href="/parent/connexion"
            className="border-line-strong text-brand flex min-h-12 items-center justify-center rounded-md border bg-white font-semibold"
          >
            {t("parent.staffLink")}
          </Link>
        </div>
      </div>
    </main>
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
