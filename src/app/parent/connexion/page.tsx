import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { messageChannelEnabled } from "@/server/env";
import { AuthFrame, AuthTitle } from "@/components/auth-frame";
import { t } from "@/i18n";
import { ParentLoginForm } from "./parent-login-form";

export const metadata: Metadata = { title: t("parent.loginTitle") };

export default function ParentLoginPage() {
  return (
    <AuthFrame>
      <AuthTitle title={t("parent.loginTitle")} intro={t("parent.tagline")} />
      <Suspense fallback={null}>
        <LoginOrClosed />
      </Suspense>
      <Link href="/connexion" prefetch={false} className="text-muted text-center text-sm underline">
        {t("parent.staffSide")}
      </Link>
    </AuthFrame>
  );
}

/** Sans prestataire SMS (« none »), aucun code ne peut partir : l'espace parents est annoncé fermé. */
async function LoginOrClosed() {
  await connection();
  if (!messageChannelEnabled("sms")) {
    return (
      <p className="bg-warn-soft border-warn-line rounded-md border p-3">
        {t("parent.unavailable")}
      </p>
    );
  }
  return (
    <>
      <p>{t("parent.loginIntro")}</p>
      <ParentLoginForm />
      <p className="text-muted text-center text-sm">{t("parent.noPassword")}</p>
    </>
  );
}
