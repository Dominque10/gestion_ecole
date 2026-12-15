"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ErrorPanel, primaryAction, secondaryAction } from "@/components/error-panel";
import { t } from "@/i18n";

/** Panne imprévue dans une page : message simple, nouvel essai, référence pour le support. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <ErrorPanel
      title={t("errorPages.errorTitle")}
      text={t("errorPages.errorText")}
      code={digest ? t("errorPages.code", { code: digest }) : undefined}
    >
      <button type="button" onClick={() => retry()} className={primaryAction}>
        {t("errorPages.retry")}
      </button>
      <Link href="/accueil" className={secondaryAction}>
        {t("errorPages.home")}
      </Link>
    </ErrorPanel>
  );
}
