"use client";

import { useState, useTransition } from "react";
import { verifyAuditChainAction } from "@/app/actions";
import type { ChainCheck } from "@/application/audit";
import { Banner, btnSecondary } from "@/ui/kit";

/** Recomputes every hash of the chain on the server; the check is itself audited. */
export function VerifyChain() {
  const [res, setRes] = useState<ChainCheck | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={btnSecondary}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setErr(null);
            const r = await verifyAuditChainAction();
            if (r.ok) setRes(r.data);
            else setErr(r.error.message);
          })
        }
      >
        {pending ? "Verificando…" : "Verificar integridad"}
      </button>
      {res && (
        <Banner tone={res.intact ? "success" : "critical"} compact role="status">
          {res.intact ? `Cadena íntegra: ${res.events} eventos verificados.` : `Cadena alterada a partir del evento #${res.brokenAt}. Avisa a TI.`}
        </Banner>
      )}
      {err && <Banner tone="critical" compact>{err}</Banner>}
    </div>
  );
}
