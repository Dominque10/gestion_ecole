"use client";

import { useActionState } from "react";
import { FormMessage, inputClass, SubmitButton } from "@/components/form-fields";
import { t } from "@/i18n";
import { idleFormState } from "@/lib/form-state";
import { addDefaultGridAction, saveGridAction } from "./actions";

type Key = { annee: string; niveau: string; serie: string };

function KeyFields({ gridKey }: { gridKey: Key }) {
  return (
    <>
      <input type="hidden" name="annee" value={gridKey.annee} />
      <input type="hidden" name="niveau" value={gridKey.niveau} />
      <input type="hidden" name="serie" value={gridKey.serie} />
    </>
  );
}

export function GridForm({
  gridKey,
  subjects,
  grid,
  optional,
  scales,
  ungraded,
  readOnly,
}: {
  gridKey: Key;
  subjects: { id: string; name: string }[];
  /** Coefficient par matière enseignée. */
  grid: Record<string, number>;
  /** Matières facultatives de la grille. */
  optional: string[];
  /** Barème propre de chaque matière (absent = barème de l'école). */
  scales: Record<string, number>;
  /** Matières non notées. */
  ungraded: string[];
  readOnly: boolean;
}) {
  const [state, formAction] = useActionState(saveGridAction, idleFormState);
  return (
    // La clé suit la grille enregistrée : les cases se remettent à jour après un ajout par défaut.
    <form
      key={JSON.stringify([grid, optional, scales, ungraded])}
      action={formAction}
      className="flex flex-col gap-4"
      noValidate
    >
      <KeyFields gridKey={gridKey} />
      <ul className="divide-line border-line flex flex-col divide-y rounded-md border bg-white px-4">
        {subjects.map((subject) => {
          const taught = subject.id in grid;
          return (
            <li key={subject.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <label className="flex min-h-11 flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  name="on"
                  value={subject.id}
                  defaultChecked={taught}
                  disabled={readOnly}
                  aria-label={t("coefficients.taught", { matiere: subject.name })}
                  className="size-5"
                />
                {subject.name}
              </label>
              <div className="flex items-center gap-2">
                <span className="text-muted text-sm" aria-hidden>
                  {t("coefficients.coefShort")}
                </span>
                <input
                  type="number"
                  name={`coef-${subject.id}`}
                  inputMode="numeric"
                  min={1}
                  max={20}
                  step={1}
                  defaultValue={grid[subject.id] ?? 1}
                  disabled={readOnly}
                  aria-label={t("coefficients.coefficient", { matiere: subject.name })}
                  className={`${inputClass} w-20 text-center`}
                />
                <span className="text-muted text-sm" aria-hidden>
                  {t("coefficients.scaleShort")}
                </span>
                <input
                  type="number"
                  name={`bareme-${subject.id}`}
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  defaultValue={scales[subject.id] ?? ""}
                  placeholder={t("coefficients.scaleDefault")}
                  disabled={readOnly}
                  aria-label={t("coefficients.scale", { matiere: subject.name })}
                  className={`${inputClass} w-20 text-center`}
                />
              </div>
              <div className="flex w-full flex-wrap gap-x-6 pl-8">
                <label className="text-muted flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name={`fac-${subject.id}`}
                    defaultChecked={optional.includes(subject.id)}
                    disabled={readOnly}
                    className="size-5"
                  />
                  {t("coefficients.optional", { matiere: subject.name })}
                </label>
                <label className="text-muted flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name={`nonnotee-${subject.id}`}
                    defaultChecked={ungraded.includes(subject.id)}
                    disabled={readOnly}
                    className="size-5"
                  />
                  {t("coefficients.ungraded", { matiere: subject.name })}
                </label>
              </div>
            </li>
          );
        })}
      </ul>
      <FormMessage status={state.status} message={state.message} />
      {!readOnly && <SubmitButton label={t("coefficients.save")} />}
    </form>
  );
}

export function AddDefaultGridButton({ gridKey }: { gridKey: Key }) {
  const [state, formAction] = useActionState(addDefaultGridAction, idleFormState);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <KeyFields gridKey={gridKey} />
      <SubmitButton label={t("coefficients.addDefaults")} variant="secondary" />
      <FormMessage status={state.status} message={state.message} />
    </form>
  );
}
