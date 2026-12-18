import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { searchAudit } from "@/application/audit";
import { getUser, listApplicationsBrief, listOpenSessions, listRoles } from "@/application/directory";
import { isDomainError } from "@/domain/errors";
import { P, SUPERADMIN_ROLE } from "@/domain/permissions";
import { PASSWORD_MIN } from "@/domain/schemas";
import { requirePermission } from "@/app/lib/session";
import { AuditTable } from "@/ui/audit-table";
import { EffectivePermissions } from "@/ui/effective-permissions";
import { fmtAgo, fmtDateTime } from "@/ui/format";
import { Badge, Banner, EmptyState, PageHeader, Panel, cx, table, tabItem } from "@/ui/kit";
import { STATUS_LABELS, statusTone } from "@/ui/user-status";
import { AddOverride, AppsEditor, ProfileForm, RemoveOverride, ResetPasswordControl, RevokeSession, RolesEditor, StatusControls } from "./controls";

export const metadata: Metadata = { title: "Usuario" };

const TABS = [
  { key: "general", label: "General" },
  { key: "acceso", label: "Roles y aplicaciones" },
  { key: "permisos", label: "Permisos efectivos" },
  { key: "sesiones", label: "Sesiones" },
  { key: "historial", label: "Historial" },
] as const;

export default async function UserPage({ params, searchParams }: PageProps<"/usuarios/[id]">) {
  const { actor } = await requirePermission(P.usersRead);
  const { id } = await params;
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "general";
  const can = (k: string) => actor.permissions.has(k);

  let data;
  try {
    data = await getUser(actor, id);
  } catch (e) {
    if (isDomainError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const { user, roleIds, appIds, overrides, externals, decisions } = data;
  const isSelf = actor.userId === user.id;

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={`${user.first_name} ${user.last_name}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{user.username}</span>
            <Badge tone={statusTone[user.status]}>{STATUS_LABELS[user.status]}</Badge>
            {user.must_change_password && <Badge tone="warning">Contraseña temporal</Badge>}
            {user.is_service_account && <Badge tone="info">Cuenta de servicio</Badge>}
            <span>Último acceso {fmtAgo(user.last_login_at)}</span>
            <span>· Modificado {fmtDateTime(user.updated_at)}</span>
          </span>
        }
        right={<Link href="/usuarios" className="text-xs text-wait hover:underline">Volver a usuarios</Link>}
      />
      {sp.creado === "1" && <Banner tone="success" role="status">Usuario creado. Ahora asígnale aplicaciones y roles en «Roles y aplicaciones».</Banner>}
      {user.status !== "ACTIVE" && user.status_reason && <Banner tone="warning">Motivo del estado actual: {user.status_reason}</Banner>}

      <nav className="flex h-9 gap-4 border-b border-line" aria-label="Secciones del usuario">
        {TABS.map((t) => (
          <Link key={t.key} href={`/usuarios/${user.id}?tab=${t.key}`} className={tabItem(t.key === tab)} aria-current={t.key === tab ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "general" && (
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Datos" className="lg:col-span-2" bodyClassName="p-3">
            <ProfileForm userId={user.id} user={user} canEdit={can(P.usersUpdate)} />
          </Panel>
          <div className="flex flex-col gap-3">
            <Panel title="Estado de la cuenta" bodyClassName="p-3">
              <StatusControls userId={user.id} status={user.status} rowVersion={user.row_version} canChange={can(P.usersDisable)} isSelf={isSelf} />
              {!can(P.usersDisable) && <p className="text-xs text-ink-3">No tienes permiso para cambiar el estado.</p>}
            </Panel>
            <Panel title="Contraseña" bodyClassName="p-3">
              <p className="mb-2 text-xs text-ink-3">
                La contraseña nunca se muestra (se guarda como hash irreversible). Último cambio: {fmtDateTime(user.password_changed_at)}.
              </p>
              {isSelf ? (
                <Link href="/cambiar-contrasena" className="text-xs text-wait hover:underline">Cambiar mi contraseña</Link>
              ) : (
                can(P.usersResetPassword) && !user.is_service_account && <ResetPasswordControl userId={user.id} min={PASSWORD_MIN} />
              )}
            </Panel>
            <Panel title="Identidades en otras aplicaciones" bodyClassName="p-3">
              {externals.length === 0 ? (
                <EmptyState>Sin vínculos con cuentas de ATLAS o ARGOS. Los vínculos nunca se crean automáticamente por nombre parecido.</EmptyState>
              ) : (
                <ul className="text-[13px]">
                  {externals.map((x) => (
                    <li key={`${x.app}-${x.external_id}`}><span className="uppercase">{x.app}</span> · <span className="font-mono">{x.external_username ?? x.external_id}</span></li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}

      {tab === "acceso" && <AccessTab actor={actor} userId={user.id} roleIds={roleIds} appIds={appIds} isSelf={isSelf} />}

      {tab === "permisos" && (
        <div className="flex flex-col gap-3">
          <Panel title="Excepciones individuales" subtitle="Precedencia: una denegación individual gana a cualquier rol" bodyClassName="p-3">
            {overrides.length === 0 ? (
              <EmptyState>Sin excepciones: sus permisos salen solo de sus roles.</EmptyState>
            ) : (
              <table className={table.table}>
                <thead className={table.thead}>
                  <tr>
                    <th className={table.th}>Permiso</th>
                    <th className={table.th}>Efecto</th>
                    <th className={table.th}>Motivo</th>
                    <th className={table.th}>Vence</th>
                    <th className={table.th} />
                  </tr>
                </thead>
                <tbody>
                  {overrides.map((o) => (
                    <tr key={o.permission_key} className={table.tr}>
                      <td className={`${table.td} ${table.mono}`}>{o.permission_key}</td>
                      <td className={table.td}><Badge tone={o.effect === "DENY" ? "critical" : "info"}>{o.effect === "DENY" ? "Denegar" : "Otorgar"}</Badge></td>
                      <td className={table.td}>{o.reason}</td>
                      <td className={table.td}>{o.expires_at ? fmtDateTime(o.expires_at) : "Sin vencimiento"}</td>
                      <td className={table.td}>{can(P.usersOverride) && !isSelf && <RemoveOverride userId={user.id} permissionKey={o.permission_key} />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {can(P.usersOverride) && !isSelf && (
              <div className="mt-3">
                <AddOverride userId={user.id} permissions={decisions.map((d) => ({ key: d.permission.key, label: d.permission.label }))} />
              </div>
            )}
          </Panel>
          <Panel title="Permisos efectivos" subtitle="Calculados con la misma función que usa el servidor para autorizar" bodyClassName="p-3">
            <EffectivePermissions decisions={decisions} />
          </Panel>
        </div>
      )}

      {tab === "sesiones" && <SessionsTab actor={actor} userId={user.id} />}

      {tab === "historial" &&
        (can(P.auditRead) ? (
          <HistoryTab actor={actor} userId={user.id} />
        ) : (
          <Banner tone="info">Necesitas el permiso olympus.audit.read para ver el historial.</Banner>
        ))}
    </div>
  );
}

type Actor = Awaited<ReturnType<typeof requirePermission>>["actor"];

async function AccessTab({ actor, userId, roleIds, appIds, isSelf }: { actor: Actor; userId: string; roleIds: string[]; appIds: string[]; isSelf: boolean }) {
  const [roles, apps] = await Promise.all([actor.permissions.has(P.rolesRead) ? listRoles(actor) : [], listApplicationsBrief()]);
  const assignedArchived = roles.filter((r) => r.status === "ARCHIVED" && roleIds.includes(r.id));
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Panel title="Aplicaciones" subtitle="Sin acceso a una aplicación, ningún rol otorga nada en ella" bodyClassName="p-3">
        {isSelf && <Banner tone="info" compact className="mb-2">No puedes cambiar tu propio acceso.</Banner>}
        <AppsEditor
          userId={userId}
          canEdit={actor.permissions.has(P.usersGrantApps) && !isSelf}
          selected={appIds}
          options={apps.map((a) => ({ id: a.id, label: a.name, hint: a.status !== "ACTIVE" ? `Aplicación ${a.status}` : undefined }))}
        />
      </Panel>
      <Panel title="Roles" subtitle="Solo puedes asignar o quitar roles cuyos permisos tú tienes" bodyClassName="p-3">
        {!actor.permissions.has(P.rolesRead) ? (
          <Banner tone="info" compact>Necesitas olympus.roles.read para ver los roles.</Banner>
        ) : (
          <>
            {isSelf && <Banner tone="info" compact className="mb-2">No puedes cambiar tus propios roles.</Banner>}
            {assignedArchived.length > 0 && (
              <Banner tone="warning" compact className="mb-2">
                Tiene roles archivados ({assignedArchived.map((r) => r.name).join(", ")}): no le otorgan nada mientras sigan archivados.
              </Banner>
            )}
            <RolesEditor
              userId={userId}
              canEdit={actor.permissions.has(P.usersAssignRoles) && !isSelf}
              selected={roleIds}
              options={roles
                .filter((r) => r.status === "ACTIVE" || roleIds.includes(r.id))
                .map((r) => ({
                  id: r.id,
                  label: r.name,
                  hint: r.code === SUPERADMIN_ROLE && r.is_system ? "Todos los permisos de todas las aplicaciones" : `${r.permissions} permisos${r.apps.length ? ` · ${r.apps.join(", ").toUpperCase()}` : ""}`,
                  disabled: r.status !== "ACTIVE" && !roleIds.includes(r.id),
                }))}
            />
          </>
        )}
      </Panel>
    </div>
  );
}

async function SessionsTab({ actor, userId }: { actor: Actor; userId: string }) {
  if (!actor.permissions.has(P.sessionsRead)) return <Banner tone="info">Necesitas olympus.sessions.read para ver sesiones.</Banner>;
  const sessions = await listOpenSessions(actor, userId);
  return (
    <Panel title="Sesiones abiertas" subtitle="Una sesión sin actividad por más de 60 min deja de ser válida aunque aparezca aquí hasta su vencimiento" bodyClassName="p-3">
      {sessions.length === 0 ? (
        <EmptyState>Sin sesiones abiertas.</EmptyState>
      ) : (
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th className={table.th}>Inicio</th>
              <th className={table.th}>Última actividad</th>
              <th className={table.th}>Vence</th>
              <th className={table.th}>IP</th>
              <th className={table.th}>Navegador</th>
              <th className={table.th} />
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className={cx(table.tr)}>
                <td className={table.td}>{fmtDateTime(s.created_at)}</td>
                <td className={table.td}>{fmtAgo(s.last_seen_at)}</td>
                <td className={table.td}>{fmtDateTime(s.expires_at)}</td>
                <td className={`${table.td} ${table.mono}`}>{s.ip ?? "—"}</td>
                <td className={`${table.td} max-w-xs truncate text-xs text-ink-3`} title={s.user_agent ?? ""}>{s.user_agent ?? "—"}</td>
                <td className={table.td}>{actor.permissions.has(P.sessionsRevoke) && <RevokeSession sessionId={s.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

async function HistoryTab({ actor, userId }: { actor: Actor; userId: string }) {
  const { rows, total } = await searchAudit(actor, { entityId: userId });
  return (
    <Panel title="Historial de la cuenta" subtitle={`${total} eventos (cambios administrativos y accesos)`} bodyClassName="p-3">
      <AuditTable rows={rows} />
      {total > rows.length && (
        <Link href={`/auditoria?entidadId=${userId}`} className="mt-2 inline-block text-xs text-wait hover:underline">Ver todos en Auditoría</Link>
      )}
    </Panel>
  );
}
