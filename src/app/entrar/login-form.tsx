"use client";

import { useActionState } from "react";
import { Banner, btnPrimary, inputClass, labelClass } from "@/ui/kit";
import { loginAction, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className={labelClass}>
        Usuario
        <input name="username" autoComplete="username" required autoFocus defaultValue={state.username} className={inputClass} />
      </label>
      <label className={labelClass}>
        Contraseña
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      {state.error && <Banner tone="critical" compact>{state.error}</Banner>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
