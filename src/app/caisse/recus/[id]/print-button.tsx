"use client";

import { t } from "@/i18n";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="bg-brand h-12 rounded-md px-4 font-semibold text-white"
    >
      {t("receipt.print")}
    </button>
  );
}
