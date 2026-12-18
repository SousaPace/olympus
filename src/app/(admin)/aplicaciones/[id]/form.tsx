"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { updateApplicationAction } from "@/app/actions";
import type { ActionResult } from "@/app/lib/action-result";
import { Banner, btnPrimary, cx, inputClass, labelClass } from "@/ui/kit";

type App = { id: string; name: string; description: string | null; base_url: string | null; health_url: string | null; health_kind: string; environment: string; notes: string | null; row_version: number };

export function ApplicationForm({ app, canEdit }: { app: App; canEdit: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult<null> | null, FormData>(updateApplicationAction.bind(null, app.id), null);
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  const err = state && !state.ok ? state.error : null;
  const f = err?.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-3" key={app.row_version}>
      <input type="hidden" name="rowVersion" value={app.row_version} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Nombre
          <input name="name" defaultValue={app.name} required disabled={!canEdit} className={inputClass} />
        </label>
        <label className={labelClass}>
          Entorno
          <select name="environment" defaultValue={app.environment} disabled={!canEdit} className={inputClass}>
            <option value="development">development</option>
            <option value="test">test</option>
            <option value="production">production</option>
          </select>
        </label>
        <label className={cx(labelClass, "sm:col-span-2")}>
          Descripción
          <input name="description" defaultValue={app.description ?? ""} disabled={!canEdit} className={inputClass} />
        </label>
        <label className={labelClass}>
          URL base
          <input name="baseUrl" defaultValue={app.base_url ?? ""} disabled={!canEdit} className={cx(inputClass, "font-mono")} placeholder="http://servidor:puerto" />
          {f.baseUrl && <span className="text-hold">{f.baseUrl}</span>}
        </label>
        <label className={labelClass}>
          Tipo de monitoreo
          <select name="healthKind" defaultValue={app.health_kind} disabled={!canEdit} className={inputClass}>
            <option value="NONE">Sin monitoreo</option>
            <option value="JSON_STATUS">Endpoint JSON {"{status}"}</option>
            <option value="HTTP_REACHABILITY">Solo si responde HTTP</option>
          </select>
        </label>
        <label className={cx(labelClass, "sm:col-span-2")}>
          URL de salud
          <input name="healthUrl" defaultValue={app.health_url ?? ""} disabled={!canEdit} className={cx(inputClass, "font-mono")} />
          {f.healthUrl && <span className="text-hold">{f.healthUrl}</span>}
        </label>
        <label className={cx(labelClass, "sm:col-span-2")}>
          Notas
          <textarea name="notes" defaultValue={app.notes ?? ""} rows={3} disabled={!canEdit} className={cx(inputClass, "h-auto py-1.5")} />
        </label>
      </div>
      {err && !err.fields && <Banner tone="critical" compact>{err.message}</Banner>}
      {state?.ok && <Banner tone="success" compact role="status">Guardado.</Banner>}
      {canEdit && (
        <div>
          <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Guardando…" : "Guardar"}</button>
        </div>
      )}
    </form>
  );
}
