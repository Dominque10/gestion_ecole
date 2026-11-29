import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame, AuthTitle } from "@/components/auth-frame";
import { t } from "@/i18n";
import { ParentLoginForm } from "./parent-login-form";

export const metadata: Metadata = { title: t("parent.loginTitle") };

export default function ParentLoginPage() {
  return (
    <AuthFrame>
      <AuthTitle title={t("parent.loginTitle")} intro={t("parent.tagline")} />
      <p>{t("parent.loginIntro")}</p>
      <ParentLoginForm />
      <p className="text-muted text-center text-sm">{t("parent.noPassword")}</p>
      <Link href="/connexion" prefetch={false} className="text-muted text-center text-sm underline">
        {t("parent.staffSide")}
      </Link>
    </AuthFrame>
  );
}
