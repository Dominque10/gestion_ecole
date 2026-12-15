import type { Metadata } from "next";
import Link from "next/link";
import { ErrorPanel, primaryAction } from "@/components/error-panel";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t("errorPages.notFoundTitle") };

/** Adresse inconnue, ou fiche demandée qui n'existe pas (notFound()). */
export default function NotFound() {
  return (
    <ErrorPanel title={t("errorPages.notFoundTitle")} text={t("errorPages.notFoundText")}>
      <Link href="/accueil" className={primaryAction}>
        {t("errorPages.home")}
      </Link>
    </ErrorPanel>
  );
}
