"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { setRoleArchivedAction, setRolePermissionsAction, updateRoleAction } from "@/app/actions";
import type { ActionResult } from "@/app/lib/action-result";
import { Badge, Banner, btnPrimary, cx, inputClass, labelClass } from "@/ui/kit";
import { ReasonAction } from "@/ui/reason-action";

export function RoleInfoForm({ roleId, name, description, rowVersion, canEdit }: { roleId: string; name: string; description: string | null; rowVersion: number; canEdit: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult<null> | null, FormData>(updateRoleAction.bind(null, roleId), null);
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  const err = state && !state.ok ? state.error : null;
  return (
    <form action={action} className="flex flex-col gap-3" key={rowVersion}>
      <input type="hidden" name="rowVersion" value={rowVersion} />
      <label className={labelClass}>
        Nombre
        <input name="name" defaultValue={name} required maxLength={80} disabled={!canEdit} className={inputClass} />
      </label>
      <label className={labelClass}>
        Descripción
        <textarea name="description" defaultValue={description ?? ""} maxLength={500} rows={2} disabled={!canEdit} className={cx(inputClass, "h-auto py-1.5")} />
      </label>
      {err && <Banner tone="critical" compact>{err.message}</Banner>}
      {state?.ok && <Banner tone="success" compact role="status">Guardado.</Banner>}
      {canEdit && (
        <div>
          <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Guardando…" : "Guardar"}</button>
        </div>
      )}
    </form>
  );
}

export function ArchiveControl({ roleId, archived, rowVersion, users }: { roleId: string; archived: boolean; rowVersion: number; users: number }) {
  return archived ? (
    <ReasonAction label="Restaurar rol" tone="primary" run={(reason) => setRoleArchivedAction(roleId, false, reason, rowVersion)} />
  ) : (
    <ReasonAction
      label="Archivar rol"
      tone="danger"
      help={`Sigue asignado a sus ${users} usuario(s) para conservar el historial, pero deja de otorgarles permisos hasta que se restaure.`}
      run={(reason) => setRoleArchivedAction(roleId, true, reason, rowVersion)}
    />
  );
}

export type MatrixPermission = { key: string; app: string; module: string; label: string; risk: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"; enforced: boolean; grantable: boolean };

const riskTone = { LOW: "neutral", MEDIUM: "info", HIGH: "warning", CRITICAL: "critical" } as const;

/**
 * Permission editor grouped by application and module. Keys the administrator does not hold are
 * locked (the server rejects them anyway: no escalation). Saving shows the diff and needs a reason.
 */
export function PermissionEditor({ roleId, catalog, selected, rowVersion, canEdit, users }: { roleId: string; catalog: MatrixPermission[]; selected: string[]; rowVersion: number; canEdit: boolean; users: number }) {
  const router = useRouter();
  const [value, setValue] = useState<Set<string>>(() => new Set(selected));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const added = useMemo(() => [...value].filter((k) => !selected.includes(k)), [value, selected]);
  const removed = useMemo(() => selected.filter((k) => !value.has(k)), [value, selected]);
  const groups = useMemo(() => {
    const m = new Map<string, Map<string, MatrixPermission[]>>();
    for (const p of catalog) {
      if (!m.has(p.app)) m.set(p.app, new Map());
      const mods = m.get(p.app)!;
      if (!mods.has(p.module)) mods.set(p.module, []);
      mods.get(p.module)!.push(p);
    }
    return m;
  }, [catalog]);
  const toggle = (k: string, on: boolean) =>
    setValue((v) => {
      const n = new Set(v);
      if (on) n.add(k);
      else n.delete(k);
      return n;
    });

  return (
    <div className="flex flex-col gap-4">
      {[...groups].map(([app, mods]) => (
        <section key={app}>
          <h3 className="mb-1 text-[13px] font-semibold uppercase">{app}</h3>
          {app !== "olympus" && (
            <p className="mb-1 text-xs text-ink-3">Declarados solamente: {app.toUpperCase()} todavía aplica su propia matriz de roles; marcarlos aquí aún no cambia nada en {app.toUpperCase()}.</p>
          )}
          <div className="grid gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
            {[...mods].map(([mod, perms]) => (
              <div key={mod} className="rounded-control border border-line p-2">
                <p className="mb-1 font-mono text-[11px] font-semibold text-ink-3">{mod}</p>
                <ul className="flex flex-col gap-1">
                  {perms.map((p) => {
                    const locked = !canEdit || !p.grantable;
                    return (
                      <li key={p.key}>
                        <label className={cx("flex items-start gap-2 text-[13px]", locked && "text-ink-3")} title={!p.grantable ? "No lo tienes: no puedes otorgarlo ni quitarlo" : p.key}>
                          <input type="checkbox" className="mt-0.5" checked={value.has(p.key)} disabled={locked || pending} onChange={(e) => toggle(p.key, e.target.checked)} />
                          <span className="min-w-0">
                            {p.label} {p.risk !== "LOW" && <Badge tone={riskTone[p.risk]}>{p.risk}</Badge>}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
      {canEdit && (added.length > 0 || removed.length > 0) && (
        <form
          className="sticky bottom-0 flex flex-col gap-2 rounded-card border border-line bg-panel p-3 shadow-float"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const res = await setRolePermissionsAction(roleId, [...value], reason, rowVersion);
              if (res.ok) {
                setReason("");
                setDone(`Aplicado: +${res.data.added} / −${res.data.removed}. Tiene efecto en OLYMPUS desde la siguiente acción de cada usuario.`);
                router.refresh();
              } else setError(res.error.message);
            });
          }}
        >
          <p className="text-[13px]">
            Cambios: <span className="font-semibold text-ok">+{added.length}</span> · <span className="font-semibold text-hold">−{removed.length}</span> · afecta a {users} usuario(s)
          </p>
          {added.length + removed.length <= 12 && (
            <ul className="font-mono text-[11px]">
              {added.map((k) => <li key={k} className="text-ok">+ {k}</li>)}
              {removed.map((k) => <li key={k} className="text-hold">− {k}</li>)}
            </ul>
          )}
          <label className={labelClass}>
            Motivo (obligatorio, queda en la auditoría)
            <input value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} className={inputClass} />
          </label>
          {error && <Banner tone="critical" compact>{error}</Banner>}
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Aplicando…" : "Aplicar permisos"}</button>
            <button type="button" className="text-xs text-wait hover:underline" onClick={() => setValue(new Set(selected))}>Deshacer</button>
          </div>
        </form>
      )}
      {done && <Banner tone="success" compact role="status">{done}</Banner>}
    </div>
  );
}
