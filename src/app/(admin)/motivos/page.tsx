import type { Metadata } from "next";
import { REASON_CATEGORIES, listReasons, type ReasonCategory } from "@/application/atlas-catalogs";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { fmtDateTime } from "@/ui/format";
import { Badge, Banner, EmptyState, PageHeader, Panel, table } from "@/ui/kit";

export const metadata: Metadata = { title: "Motivos" };

export default async function ReasonsPage() {
  const { actor } = await requirePermission(P.productsRead);
  const res = await listReasons(actor);
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const categories = Object.keys(REASON_CATEGORIES) as ReasonCategory[];
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Motivos" subtitle="Catálogo de motivos de ATLAS: HOLD, retrabajo, pérdida y scrap. Desactivar no borra: los registros conservan el texto con el que se capturaron." />
      <AtlasSourceBanner canEdit={canEdit} />
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <>
          {canEdit && (
            <Panel title="Nuevo motivo" bodyClassName="p-3">
              <AtlasForm
                command="createReason"
                revalidate="/motivos"
                submitLabel="Crear motivo"
                fields={[
                  { name: "category", label: "Categoría", kind: "select", required: true, options: categories.map((c) => ({ value: c, label: REASON_CATEGORIES[c] })) },
                  { name: "code", label: "Código", kind: "text", required: true, maxLength: 30, upper: true, placeholder: "DIMENSIONAL" },
                  { name: "label", label: "Texto del motivo", kind: "text", required: true, maxLength: 120, wide: true },
                  { name: "sortOrder", label: "Orden", kind: "int", min: 0, max: 9999, defaultValue: 0 },
                ]}
              />
            </Panel>
          )}
          {res.data.length === 0 && (
            <Banner tone="warning" compact>
              ATLAS no tiene motivos registrados: hoy acepta texto libre en HOLD, retrabajo, pérdida y scrap.
            </Banner>
          )}
          {categories.map((cat) => {
            const rows = res.data.filter((r) => r.category === cat);
            return (
              <Panel key={cat} title={REASON_CATEGORIES[cat]} subtitle={`${rows.length} motivos`} bodyClassName="p-3">
                {rows.length === 0 ? (
                  <EmptyState>Sin motivos en esta categoría.</EmptyState>
                ) : (
                  <table className={table.table}>
                    <thead className={table.thead}>
                      <tr>
                        <th className={table.thNum}>Orden</th>
                        <th className={table.th}>Código</th>
                        <th className={table.th}>Texto</th>
                        <th className={table.th}>Estado</th>
                        <th className={table.th}>Modificado</th>
                        <th className={table.th} />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id} className={`${table.tr} align-top`}>
                          <td className={table.tdNum}>{r.sort_order}</td>
                          <td className={`${table.td} ${table.mono}`}>{r.code}</td>
                          <td className={table.td}>{r.label}</td>
                          <td className={table.td}><Badge tone={r.active ? "success" : "neutral"}>{r.active ? "Activo" : "Inactivo"}</Badge></td>
                          <td className={`${table.td} text-xs text-ink-3`}>{fmtDateTime(r.updated_at)}</td>
                          <td className={`${table.td} w-[26rem]`}>
                            {canEdit && (
                              <div className="flex flex-wrap items-start gap-2">
                                <AtlasForm
                                  command="updateReason"
                                  revalidate="/motivos"
                                  collapsedLabel="Editar"
                                  tone="secondary"
                                  submitLabel="Guardar"
                                  fixed={{ reasonId: r.id }}
                                  fields={[
                                    { name: "label", label: "Texto", kind: "text", required: true, maxLength: 120, defaultValue: r.label, wide: true },
                                    { name: "sortOrder", label: "Orden", kind: "int", required: true, min: 0, max: 9999, defaultValue: r.sort_order },
                                  ]}
                                />
                                <AtlasForm
                                  command="setReasonActive"
                                  revalidate="/motivos"
                                  collapsedLabel={r.active ? "Desactivar" : "Activar"}
                                  tone={r.active ? "danger" : "secondary"}
                                  submitLabel={r.active ? "Desactivar" : "Activar"}
                                  fixed={{ reasonId: r.id, active: !r.active }}
                                  fields={[{ name: "reason", label: "Motivo del cambio (queda en la auditoría)", kind: "textarea", required: true, maxLength: 500 }]}
                                />
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>
            );
          })}
        </>
      )}
    </div>
  );
}
