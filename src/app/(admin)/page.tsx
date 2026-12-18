import type { Metadata } from "next";
import Link from "next/link";
import { HEALTH_LABELS, INTEGRATION_LABELS, type HealthState } from "@/application/applications";
import { ecosystemHealth, identitySummary, recentChanges } from "@/application/dashboard";
import { listProducts } from "@/application/products";
import { P } from "@/domain/permissions";
import { actionLabel } from "@/ui/audit-labels";
import { fmtAgo, fmtDateTime } from "@/ui/format";
import { Badge, Banner, EmptyState, PageHeader, Panel, table, type Tone } from "@/ui/kit";
import { requireUser } from "../lib/session";

export const metadata: Metadata = { title: "Dashboard" };

const healthTone: Record<HealthState, Tone> = {
  OPERATIONAL: "success",
  REACHABLE: "info",
  DEGRADED: "warning",
  DOWN: "critical",
  NOT_CONFIGURED: "neutral",
};

function Stat({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "warning" | "critical" }) {
  const body = (
    <div className="flex items-baseline justify-between gap-2 px-3 py-1.5">
      <span className="text-[13px] text-ink">{label}</span>
      <span className={tone && value > 0 ? (tone === "critical" ? "tabular font-semibold text-hold" : "tabular font-semibold text-warn") : "tabular font-semibold text-ink"}>{value}</span>
    </div>
  );
  return <li className="border-b border-line last:border-b-0">{href ? <Link href={href} className="block hover:bg-hover">{body}</Link> : body}</li>;
}

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const { actor } = await requireUser();
  const sp = await searchParams;
  const can = (k: string) => actor.permissions.has(k);
  const [health, identity, changes, products] = await Promise.all([
    can(P.applicationsRead) ? ecosystemHealth(actor) : null,
    can(P.usersRead) ? identitySummary(actor) : null,
    can(P.auditRead) ? recentChanges(actor) : null,
    can(P.productsRead) ? listProducts(actor, { page: 1 }) : null,
  ]);
  const denied = typeof sp.denegado === "string" ? sp.denegado : null;
  const nothing = !health && !identity && !changes && !products;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Dashboard administrativo" subtitle="Estado real del ecosistema. Lo que no se mide se muestra como no configurado." />
      {denied && (
        <Banner tone="warning">
          No tienes el permiso <span className="font-mono">{denied}</span> para abrir esa sección.
        </Banner>
      )}
      {nothing && <Banner tone="info">Tu cuenta no tiene permisos administrativos asignados. Pide a un administrador que te asigne un rol.</Banner>}

      {health && (
        <Panel title="Estado del ecosistema" subtitle="Consulta en vivo a la URL de salud registrada de cada aplicación" actions={<Link href="/aplicaciones" className="text-xs text-wait hover:underline">Aplicaciones</Link>}>
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Aplicación</th>
                  <th className={table.th}>Estado</th>
                  <th className={table.th}>Detalle</th>
                  <th className={table.thNum}>Latencia</th>
                  <th className={table.th}>Integración con OLYMPUS</th>
                </tr>
              </thead>
              <tbody>
                {health.map(({ app, health: h }) => (
                  <tr key={app.id} className={table.tr}>
                    <td className={table.td}>
                      <Link href={`/aplicaciones/${app.id}`} className="font-semibold text-brand hover:underline">{app.name}</Link>
                      <span className="ml-2 text-xs text-ink-3">{app.environment}</span>
                    </td>
                    <td className={table.td}><Badge tone={healthTone[h.state]}>{HEALTH_LABELS[h.state]}</Badge></td>
                    <td className={`${table.td} text-xs text-ink-3`}>{h.detail}</td>
                    <td className={table.tdNum}>{h.latencyMs === null ? "—" : `${h.latencyMs} ms`}</td>
                    <td className={`${table.td} text-xs`}>{INTEGRATION_LABELS[app.integration_state]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {identity && (
          <Panel title="Usuarios y accesos" bodyClassName="pb-1">
            <ul>
              <Stat label="Cuentas activas" value={identity.active} href="/usuarios?estado=ACTIVE" />
              <Stat label="Suspendidas" value={identity.suspended} href="/usuarios?estado=SUSPENDED" />
              <Stat label="Desactivadas" value={identity.disabled} href="/usuarios?estado=DISABLED" />
              <Stat label="Activas sin rol" value={identity.withoutRole} tone="warning" />
              <Stat label="Activas sin aplicaciones autorizadas" value={identity.withoutApps} tone="warning" />
              <Stat label="Con contraseña temporal pendiente" value={identity.mustChangePassword} />
              <Stat label="Roles activos sin permisos" value={identity.rolesWithoutPermissions} href="/roles" tone="warning" />
            </ul>
          </Panel>
        )}
        {identity && (
          <Panel title="Sesiones y seguridad" subtitle="Últimas 24 h" bodyClassName="pb-1">
            <ul>
              <Stat label="Sesiones abiertas" value={identity.openSessions} href={can(P.sessionsRead) ? "/sesiones" : undefined} />
              <Stat label="Intentos de acceso fallidos" value={identity.failedLogins24h} href={can(P.auditRead) ? "/auditoria?accion=LOGIN_FAILED" : undefined} tone="warning" />
              <Stat label="Accesos bloqueados por intentos" value={identity.blockedLogins24h} href={can(P.auditRead) ? "/auditoria?accion=LOGIN_BLOCKED" : undefined} tone="critical" />
            </ul>
          </Panel>
        )}
        {products && (
          <Panel title="Calidad del catálogo de números de parte" subtitle="Fuente: ATLAS (solo lectura)" bodyClassName="pb-1">
            {products.available ? (
              <ul>
                <Stat label="Números de parte" value={products.data.summary.total} href="/productos" />
                <Stat label="Marcados para revisión en ATLAS" value={products.data.summary.review} href="/productos?problema=review" tone="warning" />
                <Stat label="Sin precio vigente (desconocido)" value={products.data.summary.noPrice} href="/productos?problema=no_price" tone="warning" />
                <Stat label="Sin ruta vigente" value={products.data.summary.noRoute} href="/productos?problema=no_route" tone="critical" />
              </ul>
            ) : (
              <Banner tone="warning" compact>{products.reason}</Banner>
            )}
          </Panel>
        )}
      </div>

      {changes && (
        <Panel title="Cambios administrativos recientes" actions={<Link href="/auditoria" className="text-xs text-wait hover:underline">Toda la auditoría</Link>}>
          {changes.length === 0 ? (
            <EmptyState>Aún no hay cambios administrativos registrados.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {changes.map((c) => (
                <li key={c.event_id} className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 text-[13px]">
                  <span>
                    <span className="font-semibold">{c.actor_username ?? c.actor_type}</span> · {actionLabel(c.action)}
                    {c.reason && <span className="text-ink-3"> — {c.reason}</span>}
                  </span>
                  <span className="text-xs text-ink-3" title={fmtDateTime(c.occurred_at)}>{fmtAgo(c.occurred_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <Panel title="Aún no disponible en OLYMPUS" subtitle="Módulos del roadmap sin implementar: no se muestran datos simulados">
        <p className="text-[13px] text-ink-3">
          Integraciones, configuraciones pendientes de publicar, notificaciones y tareas de agentes aparecerán aquí cuando sus módulos existan
          (fases F7 y F8). Hoy la coordinación de agentes se lleva fuera de la aplicación.
        </p>
      </Panel>
    </div>
  );
}
