import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FullLogo, Logo } from "@/components/logo";
import { t } from "@/i18n";
import { DEMO_PARENT, DEMO_PASSWORD, DEMO_SCHOOL, DEMO_STAFF } from "@/modules/demo/accounts";
import { isDemoSite } from "@/server/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t("login.title") };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col lg:flex-row">
      <div className="bg-brand flex flex-col gap-8 p-5 text-white lg:flex-1 lg:justify-between lg:p-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <FullLogo className="hidden w-56 lg:block" />
        <div className="hidden max-w-lg flex-col gap-3.5 lg:flex">
          <p className="text-[34px] leading-tight font-bold tracking-tight">{t("login.pitch")}</p>
          <p className="text-brand-pale">{t("login.pitchDetail")}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- image fixe, non téléchargée sur téléphone (masquée et « lazy ») */}
        <img
          src="/brand/connexion.webp"
          alt=""
          width={1080}
          height={589}
          loading="lazy"
          className="hidden h-auto w-full max-w-[640px] rounded-2xl lg:block"
        />
        <ul className="text-brand-pale hidden flex-col gap-2.5 text-[15px] lg:flex">
          {(["login.pitchOffline", "login.pitchSchools"] as const).map((key) => (
            <li key={key} className="flex items-center gap-2.5">
              <span aria-hidden="true" className="bg-accent size-2 rounded-full" />
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-1 items-center justify-center p-5 lg:p-12">
        <div className="border-line flex w-full max-w-[420px] flex-col gap-5 rounded-2xl border bg-white p-6 lg:p-9">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[26px] font-bold">{t("login.title")}</h1>
            <p className="text-muted text-[15px]">{t("login.audience")}</p>
          </div>
          <Suspense fallback={null}>
            <DemoAccounts />
          </Suspense>
          <LoginForm />
          <Link
            href="/parent/connexion"
            className="border-fill text-brand flex min-h-12 items-center justify-center border-t pt-3 text-center text-sm font-semibold"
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
    <section
      aria-labelledby="demo-accounts"
      className="border-warn-line bg-warn-soft flex flex-col gap-2 rounded-md border-2 p-4 text-sm"
    >
      <h2 id="demo-accounts" className="text-base font-semibold">
        {t("demo.accountsTitle")}
      </h2>
      <p>{t("demo.accountsIntro", { code: DEMO_SCHOOL.code, password: DEMO_PASSWORD })}</p>
      <ul className="flex flex-col gap-1">
        {DEMO_STAFF.map((s) => (
          <li key={s.role}>
            <span className="font-medium">{t(`demo.roles.${s.role}`)}</span> : {s.identifier}
          </li>
        ))}
      </ul>
      <p>{t("demo.parentAccount", { phone: DEMO_PARENT.phone })}</p>
    </section>
  );
}
