"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { t } from "@/i18n";
import { formatDateTime } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import { requireAction } from "@/server/auth/session";
import {
  grantSupportAccess,
  revokeSupportAccess,
  SUPPORT_DURATIONS,
  SupportGrantError,
} from "@/server/auth/support";
import { refusalMessage } from "@/server/forms";

const state = (status: "success" | "error", message: string): FormState => ({
  status,
  message,
  fieldErrors: {},
  values: {},
});

const GrantSchema = z.object({
  account: z.uuid(),
  hours: z.coerce.number().refine((h) => (SUPPORT_DURATIONS as readonly number[]).includes(h)),
});

function failure(error: unknown): FormState {
  if (error instanceof SupportGrantError) return state("error", error.message);
  return state("error", refusalMessage(error));
}

export async function grantSupportAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { principal } = await requireAction("support:grant");
  const parsed = GrantSchema.safeParse({
    account: formData.get("account"),
    hours: formData.get("hours"),
  });
  if (!parsed.success) return state("error", t("supportAccess.invalid"));
  try {
    const until = await grantSupportAccess(principal, parsed.data.account, parsed.data.hours);
    refresh();
    return state("success", t("supportAccess.granted", { date: formatDateTime(until) }));
  } catch (error) {
    return failure(error);
  }
}

export async function revokeSupportAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { principal } = await requireAction("support:grant");
  const account = z.uuid().safeParse(formData.get("account"));
  if (!account.success) return state("error", t("supportAccess.invalid"));
  try {
    await revokeSupportAccess(principal, account.data);
    refresh();
    return state("success", t("supportAccess.revoked"));
  } catch (error) {
    return failure(error);
  }
}
