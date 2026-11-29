/* eslint-disable @next/next/no-img-element -- images de marque fixes, déjà à leur taille et compressées */
import { t } from "@/i18n";

/** Symbole Tambwisa sur son carré vert. Décoratif : le nom est toujours écrit à côté ou dans le titre. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <img src="/brand/mark.webp" alt="" width={size} height={size} className="shrink-0 rounded-md" />
  );
}

/** Symbole et nom, pour le menu et les bandeaux étroits. */
export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[19px] font-bold">
      <LogoMark />
      {t("app.name")}
    </span>
  );
}

/** Logo complet (symbole, nom, devise), blanc et doré : seulement sur fond vert foncé. */
export function FullLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/brand/logo.webp"
      srcSet="/brand/logo-380.webp 380w, /brand/logo.webp 640w"
      sizes="(min-width: 64rem) 330px, 190px"
      alt={t("app.name")}
      width={640}
      height={452}
      className={`h-auto ${className}`}
    />
  );
}
