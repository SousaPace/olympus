"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { createRoleAction } from "@/app/actions";
import type { ActionResult } from "@/app/lib/action-result";
import { Banner, btnPrimary, cx, inputClass, labelClass } from "@/ui/kit";

export function CreateRoleForm({ roles }: { roles: { id: string; name: string }[] }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult<{ id: string }> | null, FormData>(createRoleAction, null);
  useEffect(() => {
    if (state?.ok) router.push(`/roles/${state.data.id}`);
  }, [state, router]);
  const err = state && !state.ok ? state.error : null;
  const f = err?.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className={labelClass}>
        Nombre *
        <input name="name" required maxLength={80} className={inputClass} placeholder="ej. Supervisor de acabado" />
        {f.name && <span className="text-hold">{f.name}</span>}
      </label>
      <label className={labelClass}>
        Código *
        <input name="code" required maxLength={41} className={cx(inputClass, "font-mono uppercase")} placeholder="SUPERVISOR_ACABADO" />
        {f.code && <span className="text-hold">{f.code}</span>}
      </label>
      <label className={labelClass}>
        Descripción
        <textarea name="description" maxLength={500} rows={2} className={cx(inputClass, "h-auto py-1.5")} />
      </label>
      <label className={labelClass}>
        Copiar permisos de
        <select name="copyFrom" defaultValue="" className={inputClass}>
          <option value="">— Ninguno (rol vacío) —</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      {err && !err.fields && <Banner tone="critical" compact>{err.message}</Banner>}
      <div>
        <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Creando…" : "Crear rol"}</button>
      </div>
    </form>
  );
}
