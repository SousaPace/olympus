import type { Metadata } from "next";
import Link from "next/link";
import { listRoles } from "@/application/directory";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { Badge, EmptyState, PageHeader, Panel, table } from "@/ui/kit";
import { CreateRoleForm } from "./create-form";

export const metadata: Metadata = { title: "Roles" };

export default async function RolesPage() {
  const { actor } = await requirePermission(P.rolesRead);
  const roles = await listRoles(actor);
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Roles" subtitle="Conjuntos de permisos de una o varias aplicaciones. Se crean desde aquí, sin tocar código." />
      <div className="grid gap-3 xl:grid-cols-3">
        <Panel title={`${roles.length} roles`} className="xl:col-span-2" bodyClassName="pb-1">
          {roles.length === 0 ? (
            <EmptyState>Sin roles.</EmptyState>
          ) : (
            <div className={table.wrap}>
              <table className={table.table}>
                <thead className={table.thead}>
                  <tr>
                    <th className={table.th}>Rol</th>
                    <th className={table.th}>Código</th>
                    <th className={table.th}>Estado</th>
                    <th className={table.th}>Aplicaciones</th>
                    <th className={table.thNum}>Permisos</th>
                    <th className={table.thNum}>Usuarios</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.map((r) => (
                    <tr key={r.id} className={table.tr}>
                      <td className={table.td}>
                        <Link href={`/roles/${r.id}`} className="font-semibold text-brand hover:underline">{r.name}</Link>
                        {r.description && <span className="block text-xs text-ink-3">{r.description}</span>}
                      </td>
                      <td className={`${table.td} ${table.mono}`}>{r.code}</td>
                      <td className={table.td}>
                        {r.is_system ? <Badge tone="info">Sistema · protegido</Badge> : <Badge tone={r.status === "ACTIVE" ? "success" : "neutral"}>{r.status === "ACTIVE" ? "Activo" : "Archivado"}</Badge>}
                      </td>
                      <td className={`${table.td} uppercase`}>{r.is_system ? "Todas" : r.apps.join(", ") || "—"}</td>
                      <td className={table.tdNum}>{r.is_system ? "Todos" : r.permissions === 0 ? <Badge tone="warning">0</Badge> : r.permissions}</td>
                      <td className={table.tdNum}>{r.users}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {actor.permissions.has(P.rolesCreate) && (
          <Panel title="Nuevo rol" subtitle="Nace sin permisos, o como copia de otro rol" bodyClassName="p-3">
            <CreateRoleForm roles={roles.filter((r) => !r.is_system).map((r) => ({ id: r.id, name: r.name }))} />
          </Panel>
        )}
      </div>
    </div>
  );
}
