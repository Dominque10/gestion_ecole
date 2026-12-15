import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LogoutButton } from "@/app/accueil/logout-button";
import { Logo } from "@/components/logo";
import { t } from "@/i18n";
import { getSchoolLabel } from "@/modules/settings/school-label";
import { isSupportOnly } from "@/server/auth/permissions";
import { getSession } from "@/server/auth/session";
import { menuFor, shortcutsFor } from "./menu";
import { BottomLinks, SideLinks } from "./nav-links";

/**
 * Cadre des pages du personnel : menu à gauche sur ordinateur, barre en bas sur téléphone. Posé par le
 * `layout.tsx` de chaque rubrique, jamais à la racine : la page hors connexion (`/notes/hors-ligne`)
 * est gardée sur le téléphone et ne doit contenir aucune donnée de session.
 */
export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1">
      <Suspense fallback={<div className="hidden w-62 shrink-0 lg:block" />}>
        <SideMenu />
      </Suspense>
      <div className="staff-content flex min-w-0 flex-1 flex-col pb-20 lg:pb-0 print:pb-0">
        <Suspense fallback={null}>
          <SupportBanner />
        </Suspense>
        {children}
      </div>
      <Suspense fallback={null}>
        <BottomMenu />
      </Suspense>
    </div>
  );
}

async function currentSession() {
  const session = await getSession();
  return session && !session.mustChangePassword ? session : null;
}

/** Accès Support (A7) : rappel permanent de la lecture seule et du journal. */
async function SupportBanner() {
  const session = await currentSession();
  if (!session || !isSupportOnly(session.principal)) return null;
  return (
    <p
      role="status"
      className="bg-warn-soft border-warn-line border-b px-5 py-2.5 text-sm print:hidden"
    >
      {t("supportAccess.banner")}
    </p>
  );
}

async function SideMenu() {
  const session = await currentSession();
  if (!session) return null;
  const { principal, userName } = session;
  const school = await getSchoolLabel(principal);
  const groups = menuFor(principal).map((g) => ({
    label: t(g.label),
    icon: g.icon,
    items: g.items.map((i) => ({ href: i.href, label: t(i.label) })),
  }));
  const initials = userName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <aside className="border-line hidden w-62 shrink-0 border-r bg-white lg:block print:hidden">
      <div className="sticky top-0 flex max-h-screen min-h-[80vh] flex-col gap-5 overflow-y-auto px-3.5 py-5">
        <Link href="/accueil" className="px-1.5">
          <Logo />
        </Link>
        {school && (
          <div className="border-line bg-subtle flex flex-col gap-0.5 rounded-md border px-3 py-2.5">
            <span className="text-sm font-semibold">{school.name}</span>
            {school.year && (
              <span className="text-muted text-xs">{t("menu.year", { annee: school.year })}</span>
            )}
          </div>
        )}
        <nav aria-label={t("session.menu")} className="flex flex-col gap-0.5">
          <SideLinks groups={groups} />
        </nav>
        <div className="border-fill mt-auto flex flex-col gap-3 border-t px-1.5 pt-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="bg-brand-soft text-brand flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold"
            >
              {initials}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{userName}</span>
              <span className="text-muted text-xs">
                {principal.roles.map((r) => t(`roles.${r}`)).join(", ")}
              </span>
            </span>
          </div>
          <Link href="/mot-de-passe" className="text-brand text-sm underline">
            {t("passwordChange.link")}
          </Link>
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}

async function BottomMenu() {
  const session = await currentSession();
  if (!session) return null;
  return (
    <nav
      aria-label={t("menu.shortcuts")}
      className="border-line fixed inset-x-0 bottom-0 z-10 flex h-16 border-t bg-white lg:hidden print:hidden"
    >
      <BottomLinks
        items={[
          { href: "/accueil", label: t("nav.home"), icon: "home" as const },
          ...shortcutsFor(session.principal).map((s) => ({ ...s, label: t(s.label) })),
        ]}
      />
    </nav>
  );
}
