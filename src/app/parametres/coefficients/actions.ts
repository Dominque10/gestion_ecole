"use server";

import { refresh } from "next/cache";
import { t } from "@/i18n";
import type { FormState } from "@/lib/form-state";
import { addDefaultGrid, saveGrid, type GridKey } from "@/modules/settings/coefficients";
import { requireAction } from "@/server/auth/session";
import { refusalMessage } from "@/server/forms";

const result = (status: "success" | "error", message: string): FormState => ({
  status,
  message,
  fieldErrors: {},
  values: {},
});

function readKey(formData: FormData): GridKey {
  return {
    academicYearId: String(formData.get("annee") ?? ""),
    levelId: String(formData.get("niveau") ?? ""),
    series: String(formData.get("serie") ?? ""),
  };
}

/** Barème saisi : vide = barème de l'école (null) ; illisible = NaN (refusé plus bas). */
function readScale(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").trim();
  if (text === "") return null;
  const n = Number(text);
  return Number.isInteger(n) ? n : Number.NaN;
}

export async function saveGridAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { principal } = await requireAction("settings:write");
  // Cases cochées : champ « on » (valeur = id de la matière) ; coefficient : champ « coef-<id> » ;
  // matière facultative : case « fac-<id> » ; barème propre : champ « bareme-<id> » (vide = barème
  // de l'école) ; matière non notée : case « nonnotee-<id> ».
  const entries = formData
    .getAll("on")
    .map(String)
    .map((subjectId) => ({
      subjectId,
      coefficient: Number(formData.get(`coef-${subjectId}`) ?? ""),
      optional: formData.get(`fac-${subjectId}`) === "on",
      maxScore: readScale(formData.get(`bareme-${subjectId}`)),
      graded: formData.get(`nonnotee-${subjectId}`) !== "on",
    }));
  if (
    entries.some(
      (e) =>
        !Number.isInteger(e.coefficient) ||
        e.coefficient < 1 ||
        e.coefficient > 20 ||
        Number.isNaN(e.maxScore) ||
        (e.maxScore !== null && (e.maxScore < 1 || e.maxScore > 100)),
    )
  ) {
    return result("error", t("settings.errors.gridInvalid"));
  }
  try {
    await saveGrid(principal, readKey(formData), entries);
    refresh();
    return result("success", t("coefficients.saved"));
  } catch (error) {
    return result("error", refusalMessage(error));
  }
}

export async function addDefaultGridAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { principal } = await requireAction("settings:write");
  try {
    const added = await addDefaultGrid(principal, readKey(formData));
    refresh();
    return result(
      "success",
      added > 0 ? t("coefficients.addedDefaults", { n: added }) : t("coefficients.nothingToAdd"),
    );
  } catch (error) {
    return result("error", refusalMessage(error));
  }
}
