import type { ReactNode } from "react";
import { FullLogo } from "./logo";

/**
 * Cadre des pages de connexion. Téléphone : bandeau avec le logo, formulaire en feuille blanche.
 * Ordinateur : formulaire à gauche, panneau à droite où le logo se fond dans la photo (jamais
 * téléchargée sur téléphone).
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="lg:bg-canvas flex flex-1 flex-col bg-white lg:flex-row">
      <div className="bg-brand relative flex flex-col overflow-hidden pt-6 pb-11 lg:order-2 lg:m-5 lg:ml-0 lg:flex-[1.1] lg:rounded-[28px] lg:p-0 lg:shadow-[0_24px_60px_-20px_rgba(16,38,26,0.55)]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[url(/brand/puzzle.svg)] bg-center opacity-5"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 52% 21% at 50% 22%, rgba(237, 195, 95, 0.14), transparent)",
          }}
        />
        <div className="relative flex items-center justify-center lg:flex-3 lg:py-8">
          <FullLogo className="w-[190px] lg:w-[340px]" />
        </div>
        <div className="relative hidden lg:block lg:flex-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- image fixe, masquée et « lazy » : non téléchargée sur téléphone */}
          <img
            src="/brand/connexion.webp"
            alt=""
            width={1264}
            height={848}
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
            style={{ objectPosition: "58% 80%" }}
          />
          <div className="from-brand via-brand/25 absolute inset-0 bg-linear-to-b via-30% to-transparent to-60%" />
        </div>
        <div
          aria-hidden="true"
          className="bg-accent absolute inset-x-0 bottom-0 hidden h-1.5 lg:block"
        />
      </div>
      <div className="relative -mt-6 flex flex-1 justify-center rounded-t-3xl bg-white px-6 py-8 lg:order-1 lg:mt-0 lg:items-center lg:rounded-none lg:bg-transparent lg:p-12">
        <div className="flex w-full max-w-[400px] flex-col gap-5">{children}</div>
      </div>
    </main>
  );
}

/** Titre d'une page de connexion, souligné du doré du logo. */
export function AuthTitle({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-[26px] font-bold lg:text-3xl">{title}</h1>
      <div aria-hidden="true" className="bg-accent h-1 w-12 rounded-full" />
      <p className="text-muted text-[15px]">{intro}</p>
    </div>
  );
}
