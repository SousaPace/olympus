import type { Metadata } from "next";
import Link from "next/link";
import { ATLAS_ASSIGNABLE_ROLES, ATLAS_ROLE_LABELS, listAtlasAccounts } from "@/application/atlas-catalogs";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { P } from "@/domain/permissions";
import { q } from "@/infrastructure/db";
import { requirePermission } from "@/app/lib/session";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { fmtDateTime } from "@/ui/format";
import { Badge, Banner, PageHeader, Panel, table } from "@/ui/kit";

export const metadata: Metadata = { title: "Cuentas de ATLAS" };

const roleOptions = ATLAS_ASSIGNABLE_ROLES.map((r) => ({ value: r, label: ATLAS_ROLE_LABELS[r] }));

export default async function AtlasAccountsPage() {
  const { actor } = await requirePermission(P.usersRead);
  const res = await listAtlasAccounts(actor);
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const links = await q<{ external_id: string; user_id: string; username: string }>(
    `SELECT e.external_id, u.id AS user_id, u.username FROM external_identity e
       JOIN application a ON a.id = e.application_id JOIN app_user u ON u.id = e.user_id WHERE a.code = 'atlas'`,
  );
  const linkOf = (id: string) => links.find((l) => l.external_id === id);
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Cuentas de ATLAS" subtitle="Usuarios con los que la gente entra a ATLAS (y a ARGOS, que usa las mismas cuentas). Antes estaba en ATLAS → Configuración → Usuarios." />
      <AtlasSourceBanner canEdit={canEdit} />
      <Banner tone="info" compact>
        Todavía son cuentas aparte de las de OLYMPUS: crear una aquí no crea una de OLYMPUS, y la contraseña de ATLAS es independiente. Unificar en una sola
        identidad es la fase F2. Un cambio de rol, desactivación o contraseña cierra las sesiones abiertas de esa cuenta en ATLAS.
      </Banner>
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <>
          {canEdit && (
            <Panel bodyClassName="p-3">
              <AtlasForm
                command="createUser"
                revalidate="/cuentas-atlas"
                collapsedLabel="Nueva cuenta de ATLAS"
                submitLabel="Crear cuenta"
                fields={[
                  { name: "username", label: "Usuario", kind: "text", required: true, maxLength: 40, placeholder: "minúsculas, ej. jperez" },
                  { name: "displayName", label: "Nombre", kind: "text", required: true, maxLength: 80 },
                  { name: "role", label: "Rol en ATLAS", kind: "select", required: true, options: roleOptions },
                  { name: "password", label: "Contraseña (mín. 8)", kind: "password", required: true, minLength: 8 },
                ]}
              />
            </Panel>
          )}
          <Panel title={`${res.data.length} cuentas`} bodyClassName="p-0">
            <div className={table.wrap}>
              <table className={table.table}>
                <thead className={table.thead}>
                  <tr>
                    <th className={table.th}>Usuario</th>
                    <th className={table.th}>Nombre</th>
                    <th className={table.th}>Rol</th>
                    <th className={table.th}>Estado</th>
                    <th className={table.th}>Identidad en OLYMPUS</th>
                    <th className={table.th}>Modificada</th>
                    <th className={table.th} />
                  </tr>
                </thead>
                <tbody>
                  {res.data.map((u) => {
                    const link = linkOf(u.id);
                    return (
                      <tr key={u.id} className={`${table.tr} align-top`}>
                        <td className={`${table.td} ${table.mono}`}>{u.username}</td>
                        <td className={table.td}>{u.display_name}</td>
                        <td className={table.td}>{ATLAS_ROLE_LABELS[u.role] ?? u.role}</td>
                        <td className={table.td}><Badge tone={u.active ? "success" : "neutral"}>{u.active ? "Activa" : "Inactiva"}</Badge></td>
                        <td className={table.td}>
                          {link ? <Link href={`/usuarios/${link.user_id}`} className="font-mono text-wait hover:underline">{link.username}</Link> : <span className="text-ink-3">Sin vincular</span>}
                        </td>
                        <td className={`${table.td} text-xs text-ink-3`}>{fmtDateTime(u.updated_at)}</td>
                        <td className={`${table.td} w-[34rem]`}>
                          {canEdit && (
                            <div className="flex flex-wrap items-start gap-2">
                              <AtlasForm command="updateUserName" revalidate="/cuentas-atlas" collapsedLabel="Nombre" tone="secondary" submitLabel="Guardar" fixed={{ userId: u.id }}
                                fields={[{ name: "displayName", label: "Nombre", kind: "text", required: true, maxLength: 80, defaultValue: u.display_name, wide: true }]} />
                              <AtlasForm command="changeUserRole" revalidate="/cuentas-atlas" collapsedLabel="Rol" tone="secondary" submitLabel="Cambiar rol" fixed={{ userId: u.id }}
                                fields={[
                                  { name: "role", label: "Rol nuevo", kind: "select", required: true, defaultValue: u.role, options: roleOptions },
                                  { name: "reason", label: "Motivo", kind: "textarea", required: true, maxLength: 500 },
                                ]} />
                              <AtlasForm command="resetUserPassword" revalidate="/cuentas-atlas" collapsedLabel="Contraseña" tone="secondary" submitLabel="Restablecer" fixed={{ userId: u.id }}
                                fields={[{ name: "password", label: "Contraseña nueva (mín. 8)", kind: "password", required: true, minLength: 8 }]} />
                              <AtlasForm command="setUserActive" revalidate="/cuentas-atlas" collapsedLabel={u.active ? "Desactivar" : "Activar"} tone={u.active ? "danger" : "secondary"}
                                submitLabel={u.active ? "Desactivar" : "Activar"} fixed={{ userId: u.id, active: !u.active }}
                                fields={[{ name: "reason", label: "Motivo", kind: "textarea", required: true, maxLength: 500 }]} />
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
