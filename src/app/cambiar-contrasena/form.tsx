"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { changeOwnPasswordAction } from "../actions";
import type { ActionResult } from "../lib/action-result";
import { Banner, btnPrimary, inputClass, labelClass } from "@/ui/kit";

export function ChangePasswordForm({ min }: { min: number }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult<null> | null, FormData>(changeOwnPasswordAction, null);
  useEffect(() => {
    if (state?.ok) router.replace("/");
  }, [state, router]);
  const err = state && !state.ok ? state.error : null;
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className={labelClass}>
        Contraseña actual
        <input name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} />
        {err?.fields?.currentPassword && <span className="text-hold">{err.fields.currentPassword}</span>}
      </label>
      <label className={labelClass}>
        Nueva contraseña (mínimo {min} caracteres)
        <input name="newPassword" type="password" autoComplete="new-password" required minLength={min} className={inputClass} />
        {err?.fields?.newPassword && <span className="text-hold">{err.fields.newPassword}</span>}
      </label>
      <label className={labelClass}>
        Confirmar nueva contraseña
        <input name="confirm" type="password" autoComplete="new-password" required className={inputClass} />
        {err?.fields?.confirm && <span className="text-hold">{err.fields.confirm}</span>}
      </label>
      {err && !err.fields && <Banner tone="critical" compact>{err.message}</Banner>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Guardando…" : "Guardar contraseña"}
      </button>
    </form>
  );
}
