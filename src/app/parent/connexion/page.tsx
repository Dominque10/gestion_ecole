import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { t } from "@/i18n";
import { ParentLoginForm } from "./parent-login-form";

export const metadata: Metadata = { title: t("parent.loginTitle") };

export default function ParentLoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3.5 text-center">
        <LogoMark size={64} />
        <h1 className="text-2xl font-bold lg:text-[28px]">{t("parent.loginTitle")}</h1>
        <p className="text-muted text-[15px]">{t("parent.tagline")}</p>
      </div>
      <p>{t("parent.loginIntro")}</p>
      <ParentLoginForm />
      <p className="text-muted text-center text-sm">{t("parent.noPassword")}</p>
      <Link href="/connexion" className="text-muted text-center text-sm underline">
        {t("parent.staffSide")}
      </Link>
    </main>
  );
}
