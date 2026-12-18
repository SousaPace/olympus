import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { searchAudit } from "@/application/audit";
import { getRole } from "@/application/directory";
import { loadCatalog } from "@/application/identity";
import { isDomainError } from "@/domain/errors";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { AuditTable } from "@/ui/audit-table";
import { fmtDateTime } from "@/ui/format";
import { Badge, Banner, EmptyState, PageHeader, Panel } from "@/ui/kit";
import { STATUS_LABELS, statusTone } from "@/ui/user-status";
import { ArchiveControl, PermissionEditor, RoleInfoForm } from "./controls";

export const metadata: Metadata = { title: "Rol" };

export default async function RolePage({ params }: PageProps<"/roles/[id]">) {
  const { actor } = await requirePermission(P.rolesRead);
  const { id } = await params;
  let data;
  try {
    data = await getRole(actor, id);
  } catch (e) {
    if (isDomainError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const { role, keys, holders } = data;
  const can = (k: string) => actor.permissions.has(k);
  const catalog = (await loadCatalog()).filter((p) => p.active);
  const archived = role.status === "ARCHIVED";
  const history = can(P.auditRead) ? await searchAudit(actor, { entityType: "role", entityId: role.id }) : null;

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={role.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{role.code}</span>
            {role.is_system ? <Badge tone="info">Rol de sistema · protegido</Badge> : <Badge tone={archived ? "neutral" : "success"}>{archived ? "Archivado" : "Activo"}</Badge>}
            <span>Modificado {fmtDateTime(role.updated_at)}</span>
          </span>
        }
        right={<Link href="/roles" className="text-xs text-wait hover:underline">Volver a roles</Link>}
      />
      {role.is_system && (
        <Banner tone="info">
          Rol de sistema: otorga todos los permisos de todas las aplicaciones registradas, no se edita ni se archiva, y siempre debe quedar al menos un
          Superadministrador activo.
        </Banner>
      )}
      {archived && <Banner tone="warning">Rol archivado: no otorga permisos a sus usuarios hasta que se restaure.</Banner>}

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Datos" bodyClassName="p-3">
          <RoleInfoForm roleId={role.id} name={role.name} description={role.description} rowVersion={role.row_version} canEdit={!role.is_system && can(P.rolesUpdate)} />
          {!role.is_system && can(P.rolesArchive) && (
            <div className="mt-3 border-t border-line pt-3">
              <ArchiveControl roleId={role.id} archived={archived} rowVersion={role.row_version} users={role.users} />
            </div>
          )}
        </Panel>
        <Panel title={`Usuarios con este rol (${holders.length})`} className="lg:col-span-2" bodyClassName="p-3">
          {holders.length === 0 ? (
            <EmptyState>Nadie tiene este rol.</EmptyState>
          ) : (
            <ul className="grid gap-1 sm:grid-cols-2">
              {holders.map((h) => (
                <li key={h.id} className="flex items-center gap-2 text-[13px]">
                  <Link href={`/usuarios/${h.id}`} className="text-brand hover:underline">{h.last_name}, {h.first_name}</Link>
                  <span className="font-mono text-[11px] text-ink-3">{h.username}</span>
                  {h.status !== "ACTIVE" && <Badge tone={statusTone[h.status]}>{STATUS_LABELS[h.status]}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {!role.is_system && (
        <Panel title="Permisos del rol" subtitle={`${keys.length} de ${catalog.length} permisos del catálogo`} bodyClassName="p-3">
          {!can(P.rolesManagePermissions) && <Banner tone="info" compact className="mb-2">Vista de solo lectura: necesitas olympus.roles.manage_permissions para cambiarlos.</Banner>}
          <PermissionEditor
            key={role.row_version}
            roleId={role.id}
            rowVersion={role.row_version}
            users={role.users}
            selected={keys}
            canEdit={can(P.rolesManagePermissions) && !archived}
            catalog={catalog.map((p) => ({
              key: p.key,
              app: p.applicationCode,
              module: p.module,
              label: p.label,
              risk: p.risk,
              enforced: p.enforced,
              grantable: actor.superadmin || actor.permissions.has(p.key),
            }))}
          />
        </Panel>
      )}

      {history && (
        <Panel title="Historial del rol" bodyClassName="p-3">
          <AuditTable rows={history.rows} />
        </Panel>
      )}
    </div>
  );
}
