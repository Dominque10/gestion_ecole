"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/icons";
import { inputClass } from "@/components/styles";
import { t } from "@/i18n";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = { error: null, values: { schoolCode: "", identifier: "" } };

export function LoginForm() {
  const [shown, setShown] = useState(false);
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="schoolCode" className="font-medium">
          {t("login.schoolCode")}
        </label>
        <div className="relative">
          <span className="text-muted pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
            <Icon name="school" size={18} />
          </span>
          <input
            id="schoolCode"
            name="schoolCode"
            autoCapitalize="none"
            autoComplete="organization"
            defaultValue={state.values.schoolCode}
            aria-describedby="schoolCode-help"
            className={`${inputClass} !pl-11`}
          />
        </div>
        <p id="schoolCode-help" className="text-muted text-sm">
          {t("login.schoolCodeHelp")}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="identifier" className="font-medium">
          {t("login.identifier")}
        </label>
        <div className="relative">
          <span className="text-muted pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
            <Icon name="user" size={18} />
          </span>
          <input
            id="identifier"
            name="identifier"
            inputMode="tel"
            autoComplete="username"
            required
            defaultValue={state.values.identifier}
            aria-describedby="identifier-help"
            className={`${inputClass} !pl-11`}
          />
        </div>
        <p id="identifier-help" className="text-muted text-sm">
          {t("login.identifierHelp")}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="font-medium">
          {t("login.password")}
        </label>
        <div className="relative">
          <span className="text-muted pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
            <Icon name="lock" size={18} />
          </span>
          <input
            id="password"
            name="password"
            type={shown ? "text" : "password"}
            autoComplete="current-password"
            required
            className={`${inputClass} !pr-24 !pl-11`}
          />
          <button
            type="button"
            aria-controls="password"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
            className="text-brand absolute inset-y-0 right-0 px-4 text-sm font-semibold"
          >
            {t(shown ? "login.hide" : "login.show")}
          </button>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="bg-danger-soft text-danger rounded-md p-3">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="bg-brand h-12 rounded-md text-base font-semibold text-white disabled:opacity-60"
      >
        {pending ? t("login.pending") : t("login.submit")}
      </button>
    </form>
  );
}
