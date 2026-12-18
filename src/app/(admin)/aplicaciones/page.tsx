import type { Metadata } from "next";
import Link from "next/link";
import { HEALTH_LABELS, INTEGRATION_LABELS } from "@/application/applications";
import { ecosystemHealth } from "@/application/dashboard";
import { loadCatalog } from "@/application/identity";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { fmtDateTime } from "@/ui/format";
import { Badge, PageHeader, Panel, table } from "@/ui/kit";

export const metadata: Metadata = { title: "Aplicaciones" };

const healthTone = { OPERATIONAL: "success", REACHABLE: "info", DEGRADED: "warning", DOWN: "critical", NOT_CONFIGURED: "neutral" } as const;

export default async function ApplicationsPage() {
  const { actor } = await requirePermission(P.applicationsRead);
  const [rows, catalog] = await Promise.all([ecosystemHealth(actor), loadCatalog()]);
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Aplicaciones del ecosistema" subtitle="Registro central. Registrar una aplicación no la integra: debe implementar el contrato (docs/API_CONTRACTS.md)." />
      <Panel bodyClassName="p-0">
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.thead}>
              <tr>
                <th className={table.th}>Aplicación</th>
                <th className={table.th}>Entorno</th>
                <th className={table.th}>URL</th>
                <th className={table.th}>Salud (medida ahora)</th>
                <th className={table.th}>Integración</th>
                <th className={table.thNum}>Permisos declarados</th>
                <th className={table.th}>Modificada</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ app, health }) => (
                <tr key={app.id} className={table.tr}>
                  <td className={table.td}>
                    <Link href={`/aplicaciones/${app.id}`} className="font-semibold text-brand hover:underline">{app.name}</Link>
                    <span className="block text-xs text-ink-3">{app.description}</span>
                  </td>
                  <td className={table.td}>{app.environment}</td>
                  <td className={`${table.td} ${table.mono}`}>{app.base_url ?? <span className="text-ink-disabled">Sin configurar</span>}</td>
                  <td className={table.td}>
                    <Badge tone={healthTone[health.state]}>{HEALTH_LABELS[health.state]}</Badge>
                    <span className="block text-[11px] text-ink-3">{health.detail}{health.latencyMs !== null ? ` · ${health.latencyMs} ms` : ""}</span>
                  </td>
                  <td className={`${table.td} text-xs`}>{INTEGRATION_LABELS[app.integration_state]}</td>
                  <td className={table.tdNum}>{catalog.filter((p) => p.applicationCode === app.code).length}</td>
                  <td className={`${table.td} text-xs text-ink-3`}>{fmtDateTime(app.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
