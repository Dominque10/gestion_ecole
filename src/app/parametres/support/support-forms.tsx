"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form-fields";
import { inputClass } from "@/components/styles";
import { t } from "@/i18n";
import { idleFormState } from "@/lib/form-state";
import { grantSupportAction, revokeSupportAction } from "./actions";

export function GrantSupportForm({
  accounts,
  durations,
  defaultHours,
}: {
  accounts: { userId: string; name: string }[];
  durations: readonly number[];
  defaultHours: number;
}) {
  const [state, formAction] = useActionState(grantSupportAction, idleFormState);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="support-account" className="font-medium">
          {t("supportAccess.account")}
        </label>
        <select
          id="support-account"
          name="account"
          defaultValue={accounts[0]?.userId}
          className={`${inputClass} bg-white`}
        >
          {accounts.map((a) => (
            <option key={a.userId} value={a.userId}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="support-hours" className="font-medium">
          {t("supportAccess.duration")}
        </label>
        <select
          id="support-hours"
          name="hours"
          defaultValue={String(defaultHours)}
          className={`${inputClass} bg-white`}
        >
          {durations.map((h) => (
            <option key={h} value={h}>
              {t("supportAccess.hours", { n: h })}
            </option>
          ))}
        </select>
      </div>
      <FormMessage status={state.status} message={state.message} />
      <SubmitButton label={t("supportAccess.grant")} />
    </form>
  );
}

export function RevokeSupportForm({ userId, name }: { userId: string; name: string }) {
  const [state, formAction] = useActionState(revokeSupportAction, idleFormState);
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(t("supportAccess.revokeConfirm", { nom: name }))) {
          event.preventDefault();
        }
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="account" value={userId} />
      <FormMessage status={state.status} message={state.message} />
      <SubmitButton label={t("supportAccess.revoke")} variant="danger" />
    </form>
  );
}
