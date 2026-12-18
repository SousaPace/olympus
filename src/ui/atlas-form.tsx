"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { atlasCommandAction } from "@/app/actions";
import { Banner, btnDanger, btnDangerSolid, btnPrimary, btnSecondary, cx, inputClass, labelClass } from "./kit";

export type AtlasField =
  | { name: string; label: string; kind: "text" | "textarea"; required?: boolean; maxLength?: number; placeholder?: string; defaultValue?: string | null; upper?: boolean; wide?: boolean; rows?: number }
  | { name: string; label: string; kind: "int"; required?: boolean; min?: number; max?: number; defaultValue?: number | null }
  | { name: string; label: string; kind: "money"; required?: boolean; defaultValue?: string | null }
  | { name: string; label: string; kind: "select"; options: { value: string; label: string }[]; defaultValue?: string; required?: boolean }
  | { name: string; label: string; kind: "date"; required?: boolean }
  | { name: string; label: string; kind: "password"; required?: boolean; minLength?: number };

const uuid = () => crypto.randomUUID();

/**
 * Form that relays one ATLAS configuration command through OLYMPUS. The clientActionId is kept
 * until the command succeeds, so a retry after a timeout cannot apply the change twice.
 * `fixed` = values not typed by the user (ids, active flag…). Empty optional fields go as null.
 */
export function AtlasForm({
  command,
  fields,
  fixed = {},
  submitLabel,
  revalidate,
  collapsedLabel,
  tone = "primary",
  help,
  onDone,
}: {
  command: string;
  fields: AtlasField[];
  fixed?: Record<string, unknown>;
  submitLabel: string;
  revalidate: string;
  /** When set, the form starts closed behind a button with this label. */
  collapsedLabel?: string;
  tone?: "primary" | "secondary" | "danger";
  help?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!collapsedLabel);
  const [clientActionId, setClientActionId] = useState(uuid);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button type="button" className={tone === "danger" ? btnDanger : tone === "secondary" ? btnSecondary : btnPrimary} onClick={() => setOpen(true)}>
        {collapsedLabel}
      </button>
    );
  }
  return (
    <form
      className={cx("flex flex-col gap-2", collapsedLabel && "rounded-card border border-line bg-surface-2/40 p-3")}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const input: Record<string, unknown> = { ...fixed, clientActionId };
        for (const f of fields) {
          const raw = String(fd.get(f.name) ?? "").trim();
          if (f.kind === "int") input[f.name] = raw === "" ? null : Number(raw);
          else if (f.kind === "select") input[f.name] = raw === "" ? null : raw;
          else input[f.name] = raw === "" ? null : f.kind === "text" && f.upper ? raw.toUpperCase() : raw;
        }
        setError(null);
        setOkMsg(null);
        start(async () => {
          const res = await atlasCommandAction(command, input, revalidate);
          if (res.ok) {
            setClientActionId(uuid());
            setOkMsg("Aplicado en ATLAS.");
            if (collapsedLabel) setOpen(false);
            onDone?.();
            router.refresh();
          } else setError(res.error.message);
        });
      }}
    >
      {help && <p className="text-xs text-ink-3">{help}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={f.name} className={cx(labelClass, (f.kind === "textarea" || (f.kind === "text" && f.wide)) && "sm:col-span-2")}>
            {f.label}
            {f.kind === "select" ? (
              <select name={f.name} defaultValue={f.defaultValue} required={f.required} className={inputClass}>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : f.kind === "textarea" ? (
              <textarea name={f.name} defaultValue={f.defaultValue ?? ""} required={f.required} maxLength={f.maxLength} rows={f.rows ?? 2} className={cx(inputClass, "h-auto py-1.5", (f.rows ?? 2) > 2 && "font-mono text-[12.5px]")} />
            ) : (
              <input
                name={f.name}
                type={f.kind === "int" ? "number" : f.kind === "date" ? "date" : f.kind === "password" ? "password" : "text"}
                autoComplete={f.kind === "password" ? "new-password" : undefined}
                minLength={f.kind === "password" ? f.minLength : undefined}
                inputMode={f.kind === "money" ? "decimal" : undefined}
                pattern={f.kind === "money" ? "\\d{1,10}(\\.\\d{1,4})?" : undefined}
                min={f.kind === "int" ? f.min : undefined}
                max={f.kind === "int" ? f.max : undefined}
                maxLength={f.kind === "text" ? f.maxLength : undefined}
                placeholder={f.kind === "text" ? f.placeholder : f.kind === "money" ? "0.0000" : undefined}
                defaultValue={f.kind === "date" || f.kind === "password" ? undefined : (f.defaultValue ?? "")}
                required={f.required}
                className={cx(inputClass, f.kind === "text" && f.upper && "font-mono uppercase", f.kind === "money" && "tabular text-right")}
              />
            )}
          </label>
        ))}
      </div>
      {error && <Banner tone="critical" compact>{error}</Banner>}
      {okMsg && !collapsedLabel && <Banner tone="success" compact role="status">{okMsg}</Banner>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={tone === "danger" ? btnDangerSolid : btnPrimary}>{pending ? "Aplicando en ATLAS…" : submitLabel}</button>
        {collapsedLabel && (
          <button type="button" className={btnSecondary} disabled={pending} onClick={() => setOpen(false)}>Cancelar</button>
        )}
      </div>
    </form>
  );
}
