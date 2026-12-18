"use client";

import { Banner, btnSecondary } from "@/ui/kit";

/** Unexpected failure inside the admin area: no technical detail on screen, a reference instead. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <Banner tone="critical">
        No se pudo mostrar esta sección. Si se repite, reporta la referencia <span className="font-mono">{error.digest ?? "sin referencia"}</span>.
      </Banner>
      <div>
        <button type="button" onClick={reset} className={btnSecondary}>Reintentar</button>
      </div>
    </div>
  );
}
