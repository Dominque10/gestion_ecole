// Panneau des pages d'erreur (page introuvable, panne) : simple, en français, aux couleurs Tambwisa.
// Sans crochet React : utilisable par une page serveur comme par les pages d'erreur (composants client).
import type { ReactNode } from "react";
import { Logo } from "./logo";

export function ErrorPanel({
  title,
  text,
  code,
  children,
}: {
  title: string;
  text: string;
  /** Référence technique de l'erreur, à donner au support. */
  code?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 p-6">
      <Logo />
      <h1 className="text-2xl font-bold">{title}</h1>
      <p>{text}</p>
      {code && <p className="text-muted text-sm">{code}</p>}
      <div className="flex flex-col gap-3">{children}</div>
    </main>
  );
}

/** Styles des actions d'une page d'erreur (bouton ou lien). */
export const primaryAction =
  "bg-brand flex min-h-12 items-center justify-center rounded-md px-4 font-semibold text-white";
export const secondaryAction =
  "border-line-strong flex min-h-12 items-center justify-center rounded-md border bg-white px-4 font-medium";
