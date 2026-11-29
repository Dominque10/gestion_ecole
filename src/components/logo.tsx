import { t } from "@/i18n";

/** Logo Tambwisa : « t » et point jaune. Décoratif : le nom est toujours écrit à côté ou dans le titre. */
export function LogoMark({ size = 36, inverted = false }: { size?: number; inverted?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" className="shrink-0">
      <rect width="56" height="56" rx="14" className={inverted ? "fill-white" : "fill-brand"} />
      <text
        x="28"
        y="38"
        textAnchor="middle"
        fontSize="30"
        fontWeight="700"
        className={inverted ? "fill-brand" : "fill-white"}
      >
        t
      </text>
      <circle cx="41" cy="15" r="5" className="fill-accent" />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-[19px] font-bold">
      <LogoMark inverted={inverted} />
      {t("app.name")}
    </span>
  );
}
