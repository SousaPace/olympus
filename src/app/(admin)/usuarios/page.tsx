import type { Metadata } from "next";
import Link from "next/link";
import { listRoles, listUsers } from "@/application/directory";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { fmtAgo, fmtDateTime } from "@/ui/format";
import { Badge, EmptyState, PageHeader, Panel, btnPrimary, btnSecondary, inputClass, labelClass, table } from "@/ui/kit";
import { STATUS_LABELS, statusTone } from "@/ui/user-status";

export const metadata: Metadata = { title: "Usuarios" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function UsersPage({ searchParams }: PageProps<"/usuarios">) {
  const { actor } = await requirePermission(P.usersRead);
  const sp = await searchParams;
  const filter = { text: one(sp.q), status: one(sp.estado), role: one(sp.rol) };
  const [users, roles] = await Promise.all([listUsers(actor, filter), actor.permissions.has(P.rolesRead) ? listRoles(actor) : []]);
  const filtered = Boolean(filter.text || filter.status || filter.role);
  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title="Usuarios"
        subtitle="Identidad única por persona para todo el ecosistema"
        right={actor.permissions.has(P.usersCreate) && <Link href="/usuarios/nuevo" className={btnPrimary}>Nuevo usuario</Link>}
      />
      <Panel bodyClassName="p-3">
        <form className="flex flex-wrap items-end gap-2" role="search">
          <label className={labelClass}>
            Buscar
            <input name="q" defaultValue={filter.text} placeholder="Nombre, usuario, no. empleado, correo" className={`${inputClass} w-full sm:w-72`} />
          </label>
          <label className={labelClass}>
            Estado
            <select name="estado" defaultValue={filter.status ?? ""} className={inputClass}>
              <option value="">Todos</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {roles.length > 0 && (
            <label className={labelClass}>
              Rol
              <select name="rol" defaultValue={filter.role ?? ""} className={inputClass}>
                <option value="">Todos</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          )}
          <button type="submit" className={btnSecondary}>Filtrar</button>
          {filtered && <Link href="/usuarios" className="text-xs text-wait hover:underline">Quitar filtros</Link>}
        </form>
      </Panel>
      <Panel title={`${users.length} usuario${users.length === 1 ? "" : "s"}`} subtitle={users.length === 500 ? "Se muestran los primeros 500: afina la búsqueda" : undefined} bodyClassName="pb-1">
        {users.length === 0 ? (
          <EmptyState>{filtered ? "Ningún usuario coincide con los filtros." : "Todavía no hay usuarios."}</EmptyState>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Nombre</th>
                  <th className={table.th}>Usuario</th>
                  <th className={table.th}>No. empleado</th>
                  <th className={table.th}>Departamento</th>
                  <th className={table.th}>Estado</th>
                  <th className={table.th}>Roles</th>
                  <th className={table.th}>Aplicaciones</th>
                  <th className={table.thNum}>Sesiones</th>
                  <th className={table.th}>Último acceso</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={table.tr}>
                    <td className={table.td}>
                      <Link href={`/usuarios/${u.id}`} className="font-semibold text-brand hover:underline">{u.last_name}, {u.first_name}</Link>
                    </td>
                    <td className={`${table.td} ${table.mono}`}>{u.username}</td>
                    <td className={`${table.td} ${table.mono}`}>{u.employee_number ?? <span className="text-ink-disabled">—</span>}</td>
                    <td className={table.td}>{u.department ?? <span className="text-ink-disabled">—</span>}</td>
                    <td className={table.td}><Badge tone={statusTone[u.status]}>{STATUS_LABELS[u.status]}</Badge></td>
                    <td className={table.td}>{u.roles.length ? u.roles.join(", ") : <Badge tone="warning">Sin rol</Badge>}</td>
                    <td className={`${table.td} uppercase`}>{u.apps.length ? u.apps.join(", ") : <span className="text-ink-disabled normal-case">—</span>}</td>
                    <td className={table.tdNum}>{u.open_sessions}</td>
                    <td className={`${table.td} text-xs text-ink-3`} title={fmtDateTime(u.last_login_at)}>{fmtAgo(u.last_login_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
