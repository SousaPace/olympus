import type { Metadata } from "next";
import Link from "next/link";
import { listOpenSessions } from "@/application/directory";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { fmtAgo, fmtDateTime } from "@/ui/format";
import { EmptyState, PageHeader, Panel, table } from "@/ui/kit";
import { RevokeSession } from "../usuarios/[id]/controls";

export const metadata: Metadata = { title: "Sesiones" };

export default async function SessionsPage() {
  const { actor } = await requirePermission(P.sessionsRead);
  const sessions = await listOpenSessions(actor);
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Sesiones abiertas de OLYMPUS" subtitle="Vida máxima 10 h; se invalidan tras 60 min sin actividad. Las de ATLAS y ARGOS aún las administra cada app." />
      <Panel bodyClassName="p-3">
        {sessions.length === 0 ? (
          <EmptyState>Sin sesiones abiertas.</EmptyState>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Usuario</th>
                  <th className={table.th}>Inicio</th>
                  <th className={table.th}>Última actividad</th>
                  <th className={table.th}>Vence</th>
                  <th className={table.th}>IP</th>
                  <th className={table.th} />
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className={table.tr}>
                    <td className={table.td}>
                      <Link href={`/usuarios/${s.user_id}`} className="text-brand hover:underline">{s.full_name}</Link>
                      <span className="block font-mono text-[11px] text-ink-3">{s.username}{s.id === actor.sessionId ? " · esta sesión" : ""}</span>
                    </td>
                    <td className={table.td}>{fmtDateTime(s.created_at)}</td>
                    <td className={table.td}>{fmtAgo(s.last_seen_at)}</td>
                    <td className={table.td}>{fmtDateTime(s.expires_at)}</td>
                    <td className={`${table.td} ${table.mono}`}>{s.ip ?? "—"}</td>
                    <td className={table.td}>{actor.permissions.has(P.sessionsRevoke) && s.id !== actor.sessionId && <RevokeSession sessionId={s.id} />}</td>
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
