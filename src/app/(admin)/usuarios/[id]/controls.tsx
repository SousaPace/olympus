"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import {
  removeOverrideAction,
  resetPasswordAction,
  revokeSessionAction,
  setOverrideAction,
  setUserAppsAction,
  setUserRolesAction,
  setUserStatusAction,
  updateProfileAction,
} from "@/app/actions";
import type { ActionResult } from "@/app/lib/action-result";
import { Banner, btnPrimary, cx, inputClass, labelClass } from "@/ui/kit";
import { ReasonAction } from "@/ui/reason-action";

type Profile = {
  first_name: string;
  last_name: string;
  employee_number: string | null;
  email: string | null;
  department: string | null;
  job_title: string | null;
  row_version: number;
};

export function ProfileForm({ userId, user, canEdit }: { userId: string; user: Profile; canEdit: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult<null> | null, FormData>(updateProfileAction.bind(null, userId), null);
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  const err = state && !state.ok ? state.error : null;
  const f = err?.fields ?? {};
  const field = (name: string, label: string, value: string | null, required = false) => (
    <label className={labelClass}>
      {label}
      <input name={name} defaultValue={value ?? ""} required={required} disabled={!canEdit} className={inputClass} />
      {f[name] && <span className="text-hold">{f[name]}</span>}
    </label>
  );
  return (
    <form action={action} className="flex flex-col gap-3" key={user.row_version}>
      <input type="hidden" name="rowVersion" value={user.row_version} />
      <div className="grid gap-3 sm:grid-cols-2">
        {field("firstName", "Nombre(s)", user.first_name, true)}
        {field("lastName", "Apellidos", user.last_name, true)}
        {field("employeeNumber", "Número de empleado", user.employee_number)}
        {field("email", "Correo", user.email)}
        {field("department", "Departamento", user.department)}
        {field("jobTitle", "Puesto", user.job_title)}
      </div>
      {err && !err.fields && <Banner tone="critical" compact>{err.message}</Banner>}
      {state?.ok && <Banner tone="success" compact role="status">Datos guardados.</Banner>}
      {canEdit && (
        <div>
          <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Guardando…" : "Guardar datos"}</button>
        </div>
      )}
    </form>
  );
}

export function StatusControls({ userId, status, rowVersion, canChange, isSelf }: { userId: string; status: string; rowVersion: number; canChange: boolean; isSelf: boolean }) {
  if (!canChange) return null;
  if (isSelf) return <p className="text-xs text-ink-3">No puedes cambiar el estado de tu propia cuenta.</p>;
  const run = (target: string) => (reason: string) => setUserStatusAction(userId, target, reason, rowVersion);
  return (
    <div className="flex flex-wrap items-start gap-2">
      {status !== "ACTIVE" && <ReasonAction label="Reactivar cuenta" tone="primary" run={run("ACTIVE")} />}
      {status === "ACTIVE" && (
        <ReasonAction label="Suspender" help="Bloquea el acceso temporalmente y cierra sus sesiones abiertas." run={run("SUSPENDED")} />
      )}
      {status !== "DISABLED" && (
        <ReasonAction label="Desactivar" tone="danger" help="La cuenta deja de poder entrar y se cierran sus sesiones. No se borra: su historial se conserva." run={run("DISABLED")} />
      )}
    </div>
  );
}

export function ResetPasswordControl({ userId, min }: { userId: string; min: number }) {
  return (
    <ReasonAction
      label="Restablecer contraseña"
      help="Escribe una contraseña temporal y entrégala a la persona. Deberá cambiarla al entrar. Se cierran sus sesiones abiertas."
      run={(reason, form) => resetPasswordAction(userId, String(form.get("password") ?? ""), reason)}
    >
      <label className={labelClass}>
        Contraseña temporal (mín. {min})
        <input name="password" type="password" required minLength={min} autoComplete="new-password" className={inputClass} />
      </label>
    </ReasonAction>
  );
}

type Option = { id: string; label: string; hint?: string; disabled?: boolean };

/** Checkbox set saved as a whole with a reason (roles or applications). */
export function SetEditor({
  title,
  options,
  selected,
  canEdit,
  save,
  emptyText,
}: {
  title: string;
  options: Option[];
  selected: string[];
  canEdit: boolean;
  save: (ids: string[], reason: string) => Promise<ActionResult<unknown>>;
  emptyText: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState<string[]>(selected);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = value.length !== selected.length || value.some((v) => !selected.includes(v));
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      {options.length === 0 && <p className="text-xs text-ink-3">{emptyText}</p>}
      <ul className="flex flex-col gap-1">
        {options.map((o) => (
          <li key={o.id}>
            <label className={cx("flex items-start gap-2 text-[13px]", o.disabled && "text-ink-disabled")}>
              <input
                type="checkbox"
                className="mt-0.5"
                checked={value.includes(o.id)}
                disabled={!canEdit || o.disabled || pending}
                onChange={(e) => setValue((v) => (e.target.checked ? [...v, o.id] : v.filter((x) => x !== o.id)))}
              />
              <span>
                {o.label}
                {o.hint && <span className="block text-xs text-ink-3">{o.hint}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {canEdit && dirty && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const res = await save(value, reason);
              if (res.ok) {
                setReason("");
                router.refresh();
              } else setError(res.error.message);
            });
          }}
        >
          <label className={labelClass}>
            Motivo del cambio (queda en la auditoría)
            <input value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} className={inputClass} />
          </label>
          {error && <Banner tone="critical" compact>{error}</Banner>}
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Guardando…" : "Guardar cambios"}</button>
            <button type="button" className="text-xs text-wait hover:underline" onClick={() => setValue(selected)}>Deshacer</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function RolesEditor(props: { userId: string; options: Option[]; selected: string[]; canEdit: boolean }) {
  return (
    <SetEditor
      title="Roles"
      options={props.options}
      selected={props.selected}
      canEdit={props.canEdit}
      emptyText="No hay roles activos."
      save={(ids, reason) => setUserRolesAction(props.userId, ids, reason)}
    />
  );
}

export function AppsEditor(props: { userId: string; options: Option[]; selected: string[]; canEdit: boolean }) {
  return (
    <SetEditor
      title="Aplicaciones autorizadas"
      options={props.options}
      selected={props.selected}
      canEdit={props.canEdit}
      emptyText="No hay aplicaciones registradas."
      save={(ids, reason) => setUserAppsAction(props.userId, ids, reason)}
    />
  );
}

export function AddOverride({ userId, permissions }: { userId: string; permissions: { key: string; label: string }[] }) {
  return (
    <ReasonAction
      label="Agregar excepción"
      help="Una DENEGACIÓN gana a cualquier rol. Un OTORGAMIENTO solo funciona si la persona tiene acceso a la aplicación del permiso."
      run={(reason, form) =>
        setOverrideAction(userId, {
          permissionKey: String(form.get("permissionKey") ?? ""),
          effect: String(form.get("effect") ?? ""),
          // datetime-local is the browser's local time: send an absolute instant.
          expiresAt: form.get("expiresAt") ? new Date(String(form.get("expiresAt"))).toISOString() : "",
          reason,
        })
      }
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <label className={cx(labelClass, "sm:col-span-3")}>
          Permiso
          <select name="permissionKey" required className={inputClass}>
            {permissions.map((p) => (
              <option key={p.key} value={p.key}>{p.key} — {p.label}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Efecto
          <select name="effect" required className={inputClass}>
            <option value="DENY">Denegar</option>
            <option value="GRANT">Otorgar</option>
          </select>
        </label>
        <label className={labelClass}>
          Vence (opcional)
          <input type="datetime-local" name="expiresAt" className={inputClass} />
        </label>
      </div>
    </ReasonAction>
  );
}

export function RemoveOverride({ userId, permissionKey }: { userId: string; permissionKey: string }) {
  return <ReasonAction label="Quitar" tone="danger" run={(reason) => removeOverrideAction(userId, permissionKey, reason)} />;
}

export function RevokeSession({ sessionId }: { sessionId: string }) {
  return <ReasonAction label="Cerrar sesión" tone="danger" run={(reason) => revokeSessionAction(sessionId, reason)} />;
}
