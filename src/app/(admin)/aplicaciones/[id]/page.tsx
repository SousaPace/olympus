import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INTEGRATION_LABELS, getApplication } from "@/application/applications";
import { searchAudit } from "@/application/audit";
import { loadCatalog } from "@/application/identity";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { AuditTable } from "@/ui/audit-table";
import { Badge, Banner, PageHeader, Panel, table } from "@/ui/kit";
import { ApplicationForm } from "./form";

export const metadata: Metadata = { title: "Aplicación" };

export default async function ApplicationPage({ params }: PageProps<"/aplicaciones/[id]">) {
  const { actor } = await requirePermission(P.applicationsRead);
  const { id } = await params;
  const app = /^[0-9a-f-]{36}$/.test(id) ? await getApplication(id) : null;
  if (!app) notFound();
  const perms = (await loadCatalog()).filter((p) => p.applicationCode === app.code);
  const history = actor.permissions.has(P.auditRead) ? await searchAudit(actor, { entityType: "application", entityId: app.id }) : null;
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title={app.name} subtitle={<span className="font-mono">{app.code}</span>} right={<Link href="/aplicaciones" className="text-xs text-wait hover:underline">Volver</Link>} />
      <Banner tone={app.integration_state === "INTEGRATED" ? "success" : "info"}>
        {INTEGRATION_LABELS[app.integration_state]}. {app.repository_path && <>Repositorio: <span className="font-mono">{app.repository_path}</span>.</>}
      </Banner>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Configuración" bodyClassName="p-3">
          <ApplicationForm app={app} canEdit={actor.permissions.has(P.applicationsUpdate)} />
        </Panel>
        <Panel title={`Permisos declarados (${perms.length})`} subtitle="Contrato de permisos de la aplicación" bodyClassName="p-3">
          <div className={`${table.wrap} max-h-[28rem]`}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Permiso</th>
                  <th className={table.th}>Riesgo</th>
                  <th className={table.th}>Aplicado</th>
                </tr>
              </thead>
              <tbody>
                {perms.map((p) => (
                  <tr key={p.key} className={table.tr}>
                    <td className={table.td}>{p.label}<span className="block font-mono text-[11px] text-ink-3">{p.key}</span></td>
                    <td className={table.td}><Badge tone={p.risk === "CRITICAL" ? "critical" : p.risk === "HIGH" ? "warning" : "neutral"}>{p.risk}</Badge></td>
                    <td className={`${table.td} text-xs`}>{p.enforced ? "Sí" : "No (declarado)"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      {history && (
        <Panel title="Historial" bodyClassName="p-3">
          <AuditTable rows={history.rows} />
        </Panel>
      )}
    </div>
  );
}
