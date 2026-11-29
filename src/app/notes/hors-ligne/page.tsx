import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@/i18n";
import { OfflineApp } from "./offline-app";

export const metadata: Metadata = { title: t("offline.title") };

/**
 * Saisie des notes sans réseau (3c). Page statique, gardée sur le téléphone par le service worker et
 * ouverte à sa place quand une page ne peut pas se charger : elle ne lit que les données du téléphone.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <nav className="flex flex-wrap gap-4">
        <Link href="/accueil" className="text-brand underline">
          {t("nav.home")}
        </Link>
        <Link href="/notes" className="text-brand underline">
          {t("offline.onlineNotes")}
        </Link>
      </nav>
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("offline.title")}</h1>
      <OfflineApp />
    </main>
  );
}
