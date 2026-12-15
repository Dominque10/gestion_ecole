import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { t } from "@/i18n";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import { requireSession } from "@/server/auth/session";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: t("passwordChange.pageTitle") };

export default function PasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const session = await requireSession({ allowPasswordChange: true });
  // Un parent se connecte par code SMS : il n'a pas de mot de passe.
  if (session.principal.roles.length > 0 && session.principal.roles.every((r) => r === "parent")) {
    redirect("/parent");
  }
  const provisional = session.mustChangePassword;
  return (
    <>
      {!provisional && (
        <Link href="/accueil" className="text-brand underline">
          {t("passwordChange.back")}
        </Link>
      )}
      <h1 className="text-2xl font-bold lg:text-[28px]">
        {t(provisional ? "passwordChange.title" : "passwordChange.titleVoluntary")}
      </h1>
      <p>{t(provisional ? "passwordChange.intro" : "passwordChange.introVoluntary")}</p>
      <PasswordForm minLength={PASSWORD_MIN_LENGTH} provisional={provisional} />
    </>
  );
}
