"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/app/lib/action-result";
import { Banner, btnDanger, btnDangerSolid, btnPrimary, btnSecondary, cx, inputClass, labelClass } from "./kit";

/**
 * Consequential action with a mandatory reason (it goes to the audit trail). Opens inline, shows
 * the server's answer verbatim and refreshes the page on success. Low-risk edits don't use this.
 */
export function ReasonAction({
  label,
  confirmLabel,
  tone = "secondary",
  help,
  children,
  run,
  disabled,
  disabledReason,
}: {
  label: string;
  confirmLabel?: string;
  tone?: "primary" | "secondary" | "danger";
  help?: ReactNode;
  /** Extra inputs rendered above the reason (their values arrive in `form`). */
  children?: ReactNode;
  run: (reason: string, form: FormData) => Promise<ActionResult<unknown>>;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const trigger = tone === "primary" ? btnPrimary : tone === "danger" ? btnDanger : btnSecondary;

  if (!open) {
    return (
      <button type="button" className={trigger} disabled={disabled} title={disabled ? disabledReason : undefined} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <form
      className="flex w-full flex-col gap-2 rounded-card border border-line bg-surface-2/40 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const reason = String(form.get("reason") ?? "");
        setError(null);
        start(async () => {
          const res = await run(reason, form);
          if (res.ok) {
            setOpen(false);
            router.refresh();
          } else setError(res.error.message);
        });
      }}
    >
      {help && <div className="text-xs text-ink-3">{help}</div>}
      {children}
      <label className={labelClass}>
        Motivo (queda en la auditoría)
        <textarea name="reason" required minLength={3} maxLength={500} rows={2} className={cx(inputClass, "h-auto py-1.5")} />
      </label>
      {error && <Banner tone="critical" compact>{error}</Banner>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={tone === "danger" ? btnDangerSolid : btnPrimary}>
          {pending ? "Aplicando…" : (confirmLabel ?? label)}
        </button>
        <button type="button" className={btnSecondary} onClick={() => setOpen(false)} disabled={pending}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
