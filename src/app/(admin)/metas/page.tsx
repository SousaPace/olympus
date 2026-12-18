import type { Metadata } from "next";
import { targetsAndShifts } from "@/application/atlas-catalogs";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { P } from "@/domain/permissions";
import { PLANT_TIME_ZONE } from "@/domain/plant-time";
import { requirePermission } from "@/app/lib/session";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { Badge, Banner, EmptyState, PageHeader, Panel, table } from "@/ui/kit";
import { ATLAS_DEFAULT_SHIFTS } from "@/ui/shift-text";

export const metadata: Metadata = { title: "Metas" };

const PERIOD = { DAY: "Diaria", WEEK: "Semanal", MONTH: "Mensual" } as const;

export default async function TargetsPage() {
  const { actor } = await requirePermission(P.productsRead);
  const res = await targetsAndShifts(actor);
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: PLANT_TIME_ZONE }).format(new Date());
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Metas de producción" subtitle="Metas de ATLAS por periodo, número de parte, turno y proceso. Cada cambio agrega una vigencia nueva: las metas pasadas no se reescriben." />
      <AtlasSourceBanner canEdit={canEdit} />
      <Banner tone="info" compact>
        Estas son las metas de ATLAS (piezas). La meta diaria de ARGOS por máquina (std/h × horas) es otro cálculo y todavía no se administra aquí.
      </Banner>
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <>
          {canEdit && (
            <Panel title="Fijar o retirar una meta" bodyClassName="p-3">
              <AtlasForm
                command="setTarget"
                revalidate="/metas"
                submitLabel="Aplicar meta"
                help="Deja vacío número de parte, turno o proceso para una meta general. Deja la cantidad vacía para retirar la meta vigente de esa combinación."
                fields={[
                  { name: "period", label: "Periodo", kind: "select", required: true, options: Object.entries(PERIOD).map(([value, label]) => ({ value, label })) },
                  { name: "quantity", label: "Cantidad (piezas)", kind: "int", min: 1, max: 100000000 },
                  { name: "productId", label: "Número de parte", kind: "select", options: [{ value: "", label: "— Todos —" }, ...res.data.products.map((p) => ({ value: p.id, label: p.part_number }))] },
                  { name: "shiftName", label: "Turno", kind: "select", options: [{ value: "", label: "— Todos —" }, ...[...new Set((res.data.versions.find((v) => v.status === "ACTIVE" && v.effective_from <= today)?.shifts ?? ATLAS_DEFAULT_SHIFTS).map((s) => s.name))].map((n) => ({ value: n, label: n }))] },
                  { name: "processId", label: "Proceso", kind: "select", options: [{ value: "", label: "— Todos —" }, ...res.data.processes.map((p) => ({ value: p.id, label: `${p.code}${p.name ? ` · ${p.name}` : ""}` }))] },
                  { name: "effectiveFrom", label: "Vigente desde", kind: "date", required: true },
                ]}
              />
            </Panel>
          )}
          <Panel title={`${res.data.targets.length} registros de meta`} bodyClassName="p-3">
            {res.data.targets.length === 0 ? (
              <EmptyState>ATLAS no tiene metas registradas.</EmptyState>
            ) : (
              <table className={table.table}>
                <thead className={table.thead}><tr><th className={table.th}>Periodo</th><th className={table.th}>Número de parte</th><th className={table.th}>Turno</th><th className={table.th}>Proceso</th><th className={table.thNum}>Cantidad</th><th className={table.th}>Vigente desde</th></tr></thead>
                <tbody>
                  {res.data.targets.map((t) => (
                    <tr key={t.id} className={table.tr}>
                      <td className={table.td}>{PERIOD[t.period]}</td>
                      <td className={`${table.td} ${table.mono}`}>{t.part_number ?? "Todos"}</td>
                      <td className={table.td}>{t.shift_name ?? "Todos"}</td>
                      <td className={`${table.td} ${table.mono}`}>{t.process_code ?? "Todos"}</td>
                      <td className={table.tdNum}>{t.quantity === null ? <Badge tone="neutral">Retirada</Badge> : t.quantity.toLocaleString("es-MX")}</td>
                      <td className={table.td}>{t.effective_from}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
