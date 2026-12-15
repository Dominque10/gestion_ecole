import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { menuFor } from "@/components/shell/menu";
import { t } from "@/i18n";
import { getSetupStatus } from "@/modules/settings/setup-status";
import { can } from "@/server/auth/permissions";
import { redirect } from "next/navigation";
import { requireSession } from "@/server/auth/session";
import { LogoutButton } from "./logout-button";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Welcome />
      </Suspense>
    </main>
  );
}

async function Welcome() {
  const { principal, userName } = await requireSession();
  // Compte qui n'est que parent dans cette école : son espace à lui.
  if (principal.roles.length > 0 && principal.roles.every((r) => r === "parent"))
    redirect("/parent");
  const roles = principal.roles.map((r) => t(`roles.${r}`)).join(", ");
  const groups = menuFor(principal);
  // Rappel du démarrage pour le directeur, tant que le paramétrage n'est pas terminé.
  const setup = can(principal, "settings:write") ? await getSetupStatus(principal) : null;
  const setupDone = setup?.steps.filter((s) => s.done).length ?? 0;
  return (
    <>
      <h1 className="text-2xl font-bold lg:text-[28px]">
        {t("session.welcome", { nom: userName })}
      </h1>
      <p>{principal.schoolId ? t("session.roles", { roles }) : t("session.platform")}</p>
      {setup?.next && (
        <div className="border-warn-line bg-warn-soft flex flex-col gap-3 rounded-md border p-4">
          <p>{t("setup.homeBanner", { faites: setupDone, total: setup.steps.length })}</p>
          <Link
            href="/parametres/demarrage"
            className="bg-brand flex h-12 items-center justify-center rounded-md px-4 font-semibold text-white"
          >
            {t("setup.homeLink")}
          </Link>
        </div>
      )}
      {groups.length > 0 && (
        <nav aria-label={t("session.menu")} className="grid gap-4 lg:grid-cols-2">
          {groups.map((g) => (
            <section
              key={g.label}
              className="border-line flex flex-col rounded-lg border bg-white p-2"
            >
              <h2 className="text-brand flex items-center gap-3 p-3 font-semibold">
                <Icon name={g.icon} />
                {t(g.label)}
              </h2>
              {g.items.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="hover:bg-subtle flex min-h-12 items-center justify-between rounded-md px-3 font-medium"
                >
                  {t(link.label)}
                  <span aria-hidden="true" className="text-muted">
                    ›
                  </span>
                </Link>
              ))}
            </section>
          ))}
        </nav>
      )}
      <div className="flex flex-col items-start gap-3 lg:hidden">
        <Link href="/mot-de-passe" className="text-brand underline">
          {t("passwordChange.link")}
        </Link>
        <LogoutButton />
      </div>
    </>
  );
}
