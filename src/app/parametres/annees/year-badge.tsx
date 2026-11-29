import { t } from "@/i18n";
import type { YearStatus } from "@/modules/settings/years";

const BADGE: Record<YearStatus, string> = {
  active: "bg-ok-soft text-ok",
  upcoming: "bg-brand-soft text-brand",
  archived: "bg-track text-ink-soft",
};

export function YearStatusBadge({ status }: { status: YearStatus }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${BADGE[status]}`}>
      {t(`years.status.${status}`)}
    </span>
  );
}
