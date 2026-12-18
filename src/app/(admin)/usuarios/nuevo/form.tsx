"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { createUserAction } from "@/app/actions";
import type { ActionResult } from "@/app/lib/action-result";
import { Banner, btnPrimary, inputClass, labelClass } from "@/ui/kit";

function Field({ name, label, error, ...rest }: { name: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={labelClass}>
      {label}
      <input name={name} className={inputClass} aria-invalid={Boolean(error)} {...rest} />
      {error && <span className="text-hold">{error}</span>}
    </label>
  );
}

export function CreateUserForm({ min }: { min: number }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult<{ id: string }> | null, FormData>(createUserAction, null);
  useEffect(() => {
    if (state?.ok) router.push(`/usuarios/${state.data.id}?creado=1`);
  }, [state, router]);
  const err = state && !state.ok ? state.error : null;
  const f = err?.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field name="firstName" label="Nombre(s) *" required maxLength={80} error={f.firstName} />
        <Field name="lastName" label="Apellidos *" required maxLength={120} error={f.lastName} />
        <Field name="username" label="Usuario *" required maxLength={40} autoComplete="off" error={f.username} placeholder="minúsculas, ej. jperez" />
        <Field name="employeeNumber" label="Número de empleado" maxLength={30} error={f.employeeNumber} />
        <Field name="email" label="Correo" type="email" maxLength={200} error={f.email} />
        <Field name="department" label="Departamento" maxLength={80} error={f.department} />
        <Field name="jobTitle" label="Puesto" maxLength={80} error={f.jobTitle} />
        <Field name="password" label={`Contraseña temporal * (mín. ${min})`} type="password" required minLength={min} autoComplete="new-password" error={f.password} />
      </div>
      <p className="text-xs text-ink-3">
        La persona deberá cambiar la contraseña temporal en su primer inicio de sesión. La cuenta nace sin roles ni aplicaciones: asígnalos en su ficha.
      </p>
      {err && !err.fields && <Banner tone="critical" compact>{err.message}</Banner>}
      <div>
        <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Creando…" : "Crear usuario"}</button>
      </div>
    </form>
  );
}
