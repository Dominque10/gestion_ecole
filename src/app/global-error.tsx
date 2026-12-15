"use client";

import { useEffect } from "react";
import { ErrorPanel, primaryAction, secondaryAction } from "@/components/error-panel";
import { t } from "@/i18n";
import "./globals.css";

/**
 * Panne de la mise en page générale elle-même : cette page remplace tout le document (ses propres
 * balises html et body, ses styles). Lien simple vers l'accueil : rechargement complet.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>{t("errorPages.errorTitle")}</title>
        <ErrorPanel
          title={t("errorPages.errorTitle")}
          text={t("errorPages.errorText")}
          code={digest ? t("errorPages.code", { code: digest }) : undefined}
        >
          <button type="button" onClick={() => retry()} className={primaryAction}>
            {t("errorPages.retry")}
          </button>
          <a href="/accueil" className={secondaryAction}>
            {t("errorPages.home")}
          </a>
        </ErrorPanel>
      </body>
    </html>
  );
}
