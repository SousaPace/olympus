import type { Metadata } from "next";
import { targetsAndShifts } from "@/application/atlas-catalogs";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { P } from "@/domain/permissions";
import { PLANT_TIME_ZONE } from "@/domain/plant-time";
import { requirePermission } from "@/app/lib/session";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { fmtDateTime } from "@/ui/format";
import { Badge, Banner, PageHeader, Panel, table } from "@/ui/kit";
import { ATLAS_DEFAULT_SHIFTS, DAYS, shiftsToText } from "@/ui/shift-text";
import { ShiftScheduleEditor } from "./shift-editor";

export const metadata: Metadata = { title: "Turnos" };

export default async function ShiftsPage() {
  const { actor } = await requirePermission(P.productsRead);
  const res = await targetsAndShifts(actor);
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: PLANT_TIME_ZONE }).format(new Date());
  const active = res.available ? res.data.versions.filter((v) => v.status === "ACTIVE") : [];
  const current = active.find((v) => v.effective_from <= today) ?? null;
  const shifts = current?.shifts ?? ATLAS_DEFAULT_SHIFTS;
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Turnos" subtitle="Horario de turnos de ATLAS (cierre de sesión por turno, metas por turno). Los cambios se programan a futuro: el histórico no se recalcula." />
      <AtlasSourceBanner canEdit={canEdit} />
      <Banner tone="warning" compact>
        Pendiente del dueño (P-05): hoy hay 3 horarios distintos en el ecosistema. ATLAS usa este, Symphony usa 23/7/15 y la planeación de ARGOS usa
        06:30/14:30/22:30. Este módulo solo cambia el de ATLAS.
      </Banner>
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="Horario vigente" subtitle={current ? `Versión vigente desde ${current.effective_from}` : "Sin versiones en ATLAS: ATLAS usa su horario predeterminado"} bodyClassName="p-3">
            <table className={table.table}>
              <thead className={table.thead}><tr><th className={table.th}>Día</th><th className={table.th}>Turno</th><th className={table.th}>Inicio</th><th className={table.th}>Fin</th></tr></thead>
              <tbody>
                {shifts.map((s, i) => (
                  <tr key={i} className={table.tr}>
                    <td className={table.td}>{DAYS[s.weekday]}</td>
                    <td className={table.td}>{s.name}</td>
                    <td className={`${table.td} tabular`}>{s.start}</td>
                    <td className={`${table.td} tabular`}>{s.end}{s.end <= s.start && <span className="text-ink-3"> (día siguiente)</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <div className="flex flex-col gap-3">
            {canEdit && (
              <Panel title="Programar un horario nuevo" bodyClassName="p-3">
                <ShiftScheduleEditor initialText={shiftsToText(shifts)} timeZone={current?.time_zone ?? PLANT_TIME_ZONE} />
              </Panel>
            )}
            <Panel title="Versiones" bodyClassName="p-3">
              {res.data.versions.length === 0 ? (
                <p className="text-xs text-ink-3">Ninguna versión registrada.</p>
              ) : (
                <table className={table.table}>
                  <thead className={table.thead}><tr><th className={table.th}>Vigente desde</th><th className={table.th}>Estado</th><th className={table.th}>Nota</th><th className={table.th}>Creada</th><th className={table.th} /></tr></thead>
                  <tbody>
                    {res.data.versions.map((v) => (
                      <tr key={v.id} className={`${table.tr} align-top`}>
                        <td className={table.td}>{v.effective_from}</td>
                        <td className={table.td}>
                          <Badge tone={v.status !== "ACTIVE" ? "neutral" : v.id === current?.id ? "success" : "info"}>
                            {v.status !== "ACTIVE" ? "Cancelada" : v.id === current?.id ? "Vigente" : v.effective_from > today ? "Programada" : "Histórica"}
                          </Badge>
                        </td>
                        <td className={table.td}>{v.note ?? "—"}</td>
                        <td className={`${table.td} text-xs`}>{fmtDateTime(v.created_at)}</td>
                        <td className={table.td}>
                          {canEdit && v.status === "ACTIVE" && v.effective_from > today && (
                            <AtlasForm
                              command="cancelShiftVersion"
                              revalidate="/turnos"
                              collapsedLabel="Cancelar"
                              tone="danger"
                              submitLabel="Cancelar versión"
                              fixed={{ versionId: v.id }}
                              fields={[{ name: "reason", label: "Motivo", kind: "textarea", required: true, maxLength: 500 }]}
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
