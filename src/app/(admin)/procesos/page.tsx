import type { Metadata } from "next";
import Link from "next/link";
import { listProcesses } from "@/application/atlas-catalogs";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { Badge, Banner, EmptyState, PageHeader, Panel, btnSecondary, inputClass, labelClass, table } from "@/ui/kit";

export const metadata: Metadata = { title: "Procesos" };

const one = (v: string | string[] | undefined) => (typeof v === "string" && v !== "" ? v : undefined);

export default async function ProcessesPage({ searchParams }: PageProps<"/procesos">) {
  const { actor } = await requirePermission(P.productsRead);
  const sp = await searchParams;
  const text = one(sp.q)?.toLowerCase();
  const filter = one(sp.filtro);
  const res = await listProcesses(actor);
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const rows = res.available
    ? res.data.filter(
        (p) =>
          (!text || `${p.code} ${p.name ?? ""}`.toLowerCase().includes(text)) &&
          (filter !== "review" || p.data_review_status === "REVIEW") &&
          (filter !== "noname" || p.name === null) &&
          (filter !== "inactive" || !p.active) &&
          (filter !== "unused" || p.products_using === 0),
      )
    : [];
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Procesos" subtitle="Operaciones de ATLAS. Un cambio de tiempo o nombre solo afecta a rutas y cargas nuevas: las cargas existentes conservan su ruta congelada." />
      <AtlasSourceBanner canEdit={canEdit} />
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <>
          {canEdit && (
            <Panel bodyClassName="p-3">
              <AtlasForm
                command="createProcess"
                revalidate="/procesos"
                collapsedLabel="Nuevo proceso"
                submitLabel="Crear proceso"
                fields={[
                  { name: "code", label: "Código", kind: "text", required: true, maxLength: 20, upper: true, placeholder: "42SF000" },
                  { name: "name", label: "Nombre (opcional)", kind: "text", maxLength: 80 },
                  { name: "department", label: "Departamento (opcional)", kind: "int", min: 0, max: 99999 },
                  { name: "targetMinutes", label: "Tiempo objetivo en minutos (opcional)", kind: "int", min: 1, max: 100000 },
                ]}
              />
            </Panel>
          )}
          <Panel bodyClassName="p-3">
            <form className="flex flex-wrap items-end gap-2" role="search">
              <label className={labelClass}>Buscar<input name="q" defaultValue={one(sp.q)} className={`${inputClass} w-full sm:w-64`} placeholder="Código o nombre" /></label>
              <label className={labelClass}>
                Mostrar
                <select name="filtro" defaultValue={filter ?? ""} className={inputClass}>
                  <option value="">Todos ({res.data.length})</option>
                  <option value="review">Marcados para revisión ({res.data.filter((p) => p.data_review_status === "REVIEW").length})</option>
                  <option value="noname">Sin nombre ({res.data.filter((p) => p.name === null).length})</option>
                  <option value="unused">Sin uso en rutas vigentes ({res.data.filter((p) => p.products_using === 0).length})</option>
                  <option value="inactive">Inactivos ({res.data.filter((p) => !p.active).length})</option>
                </select>
              </label>
              <button type="submit" className={btnSecondary}>Filtrar</button>
              <Link href="/procesos" className="text-xs text-wait hover:underline">Quitar filtros</Link>
            </form>
          </Panel>
          <Panel title={`${rows.length} procesos`} bodyClassName="p-0">
            {rows.length === 0 ? (
              <EmptyState className="p-3">Ningún proceso coincide.</EmptyState>
            ) : (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.thead}>
                    <tr>
                      <th className={table.th}>Código</th>
                      <th className={table.th}>Nombre</th>
                      <th className={table.thNum}>Depto.</th>
                      <th className={table.thNum}>Objetivo (min)</th>
                      <th className={table.thNum}>PN que lo usan</th>
                      <th className={table.th}>Estado</th>
                      <th className={table.th} />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => (
                      <tr key={p.id} className={`${table.tr} align-top`}>
                        <td className={`${table.td} ${table.mono}`}>{p.code}</td>
                        <td className={table.td}>
                          {p.name ?? <span className="text-ink-3">Sin nombre en la fuente</span>}
                          {p.data_review_status === "REVIEW" && <span className="block text-[11px] text-warn">{p.data_review_notes.join(" · ") || "Marcado para revisión"}</span>}
                        </td>
                        <td className={table.tdNum}>{p.department ?? "—"}</td>
                        <td className={table.tdNum}>{p.target_minutes ?? "—"}</td>
                        <td className={table.tdNum}>{p.products_using}</td>
                        <td className={table.td}><Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Activo" : "Inactivo"}</Badge></td>
                        <td className={`${table.td} w-[26rem]`}>
                          {canEdit && (
                            <div className="flex flex-wrap items-start gap-2">
                              <AtlasForm
                                command="updateProcess"
                                revalidate="/procesos"
                                collapsedLabel="Editar"
                                tone="secondary"
                                submitLabel="Guardar"
                                fixed={{ processId: p.id }}
                                fields={[
                                  { name: "name", label: "Nombre", kind: "text", maxLength: 80, defaultValue: p.name, wide: true },
                                  { name: "department", label: "Departamento", kind: "int", min: 0, max: 99999, defaultValue: p.department },
                                  { name: "targetMinutes", label: "Objetivo (min)", kind: "int", min: 1, max: 100000, defaultValue: p.target_minutes },
                                ]}
                              />
                              <AtlasForm
                                command="setProcessActive"
                                revalidate="/procesos"
                                collapsedLabel={p.active ? "Desactivar" : "Activar"}
                                tone={p.active ? "danger" : "secondary"}
                                submitLabel={p.active ? "Desactivar" : "Activar"}
                                help={p.active && p.products_using > 0 ? `Lo usan ${p.products_using} números de parte en su ruta vigente. ATLAS decide si permite desactivarlo.` : undefined}
                                fixed={{ processId: p.id, active: !p.active }}
                                fields={[{ name: "reason", label: "Motivo del cambio", kind: "textarea", required: true, maxLength: 500 }]}
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
