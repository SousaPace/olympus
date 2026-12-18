import type { Metadata } from "next";
import { printingConfig } from "@/application/atlas-catalogs";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { fmtDateTime } from "@/ui/format";
import { Banner, PageHeader, Panel } from "@/ui/kit";

export const metadata: Metadata = { title: "Impresión de etiquetas" };

/** ATLAS's fallback when never configured (atlas:src/infrastructure/config/system-config.ts DEFAULT_PRINTING). */
const DEFAULT = { mode: "BROWSER", host: null, port: 9100, dpi: 203, darkness: 0 } as const;

export default async function PrintingPage() {
  const { actor } = await requirePermission(P.productsRead);
  const res = await printingConfig(actor);
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const v = res.available ? (res.data.value ?? DEFAULT) : DEFAULT;
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <PageHeader title="Impresión de etiquetas (ATLAS)" subtitle="Cómo imprime ATLAS los tickets en la Zebra" />
      <AtlasSourceBanner canEdit={canEdit} />
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <Panel
          title="Parámetros"
          subtitle={res.data.value ? `Modificado ${fmtDateTime(res.data.updated_at)}` : "Nunca configurado: ATLAS usa sus valores predeterminados (mostrados abajo)"}
          bodyClassName="p-3"
        >
          {canEdit ? (
            <AtlasForm
              command="setPrintingConfig"
              revalidate="/impresion"
              submitLabel="Guardar en ATLAS"
              help="Navegador: diálogo de impresión con el driver de Windows. Red (ZPL): ATLAS manda la etiqueta directo a la IP de la Zebra, puerto 9100."
              fields={[
                { name: "mode", label: "Modo", kind: "select", required: true, defaultValue: v.mode, options: [{ value: "BROWSER", label: "Navegador (diálogo de Windows)" }, { value: "NETWORK_ZPL", label: "Red (ZPL directo)" }] },
                { name: "host", label: "IP de la impresora (solo red)", kind: "text", maxLength: 100, defaultValue: v.host },
                { name: "port", label: "Puerto", kind: "int", required: true, min: 1, max: 65535, defaultValue: v.port },
                { name: "dpi", label: "Resolución", kind: "select", required: true, defaultValue: String(v.dpi), options: [{ value: "203", label: "203 dpi" }, { value: "300", label: "300 dpi" }] },
                { name: "darkness", label: "Oscuridad (−30 a 30)", kind: "int", required: true, min: -30, max: 30, defaultValue: v.darkness },
              ]}
            />
          ) : (
            <dl className="grid grid-cols-[10rem_1fr] gap-y-1 text-[13px]">
              <dt className="text-ink-3">Modo</dt><dd>{v.mode}</dd>
              <dt className="text-ink-3">IP</dt><dd>{v.host ?? "—"}</dd>
              <dt className="text-ink-3">Puerto</dt><dd>{v.port}</dd>
              <dt className="text-ink-3">Resolución</dt><dd>{v.dpi} dpi</dd>
              <dt className="text-ink-3">Oscuridad</dt><dd>{v.darkness}</dd>
            </dl>
          )}
        </Panel>
      )}
    </div>
  );
}
