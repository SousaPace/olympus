import type { Metadata } from "next";
import Link from "next/link";
import { loadCatalog, loadRoleGrants } from "@/application/identity";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { Badge, PageHeader, Panel, cx, segItem, segmented, table } from "@/ui/kit";

export const metadata: Metadata = { title: "Permisos" };

const riskTone = { LOW: "neutral", MEDIUM: "info", HIGH: "warning", CRITICAL: "critical" } as const;

/** Read-only matrix: rows = catalog permissions, columns = roles. Editing happens in each role. */
export default async function PermissionsPage({ searchParams }: PageProps<"/permisos">) {
  await requirePermission(P.permissionsRead);
  const sp = await searchParams;
  const [catalog, roles] = await Promise.all([loadCatalog(), loadRoleGrants(null)]);
  const apps = [...new Set(catalog.map((p) => p.applicationCode))];
  const app = typeof sp.app === "string" && apps.includes(sp.app) ? sp.app : apps[0];
  const rows = catalog.filter((p) => p.applicationCode === app);
  const cols = roles.filter((r) => r.status === "ACTIVE");
  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title="Matriz de permisos"
        subtitle="Qué otorga cada rol activo. Para cambiarla, abre el rol."
        right={
          <div className={segmented}>
            {apps.map((a) => (
              <Link key={a} href={`/permisos?app=${a}`} className={cx(segItem(a === app), "uppercase")}>{a}</Link>
            ))}
          </div>
        }
      />
      <Panel bodyClassName="p-0">
        <div className={cx(table.wrap, "max-h-[calc(100vh-11rem)]")}>
          <table className={table.table}>
            <thead className={table.thead}>
              <tr>
                <th className={cx(table.th, "sticky left-0 bg-surface-2")}>Permiso</th>
                <th className={table.th}>Riesgo</th>
                <th className={table.th}>¿Aplicado hoy?</th>
                {cols.map((r) => (
                  <th key={r.roleId} className={cx(table.th, "text-center")}>
                    <Link href={`/roles/${r.roleId}`} className="text-brand hover:underline">{r.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.key} className={table.tr}>
                  <td className={cx(table.td, "sticky left-0 bg-panel")}>
                    {p.label}
                    <span className="block font-mono text-[11px] text-ink-3">{p.key}</span>
                  </td>
                  <td className={table.td}><Badge tone={riskTone[p.risk]}>{p.risk}</Badge></td>
                  <td className={cx(table.td, "text-xs text-ink-3")}>{p.enforced ? "Sí" : "Solo declarado"}</td>
                  {cols.map((r) => {
                    const on = r.isSystem || r.permissionKeys.includes(p.key);
                    return (
                      <td key={r.roleId} className={cx(table.td, "text-center")}>
                        {on ? <span className="font-semibold text-ok" aria-label="Otorgado">✓</span> : <span className="text-ink-disabled" aria-label="No otorgado">·</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <p className="text-xs text-ink-3">
        Precedencia en el servidor: permiso inactivo → cuenta no activa → denegación individual → sin acceso a la aplicación → rol activo o excepción
        «otorgar» → si nada lo otorga, bloqueado. Ver docs/PERMISSIONS.md.
      </p>
    </div>
  );
}
