import type { AuditRow } from "@/application/audit";
import { ENTITY_LABELS, RESULT_LABELS, actionLabel } from "./audit-labels";
import { fmtDateTime } from "./format";
import { Badge, EmptyState, table } from "./kit";

const resultTone = { SUCCESS: "success", DENIED: "warning", FAILED: "critical" } as const;

const pretty = (v: unknown) => (v === null || v === undefined ? null : JSON.stringify(v, null, 2));

/** Audit events with their before/after values on demand (native <details>, no JS). */
export function AuditTable({ rows }: { rows: AuditRow[] }) {
  if (rows.length === 0) return <EmptyState>Sin eventos.</EmptyState>;
  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead className={table.thead}>
          <tr>
            <th className={table.thNum}>#</th>
            <th className={table.th}>Fecha</th>
            <th className={table.th}>Quién</th>
            <th className={table.th}>Acción</th>
            <th className={table.th}>Entidad</th>
            <th className={table.th}>Resultado</th>
            <th className={table.th}>Motivo / detalle</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const before = pretty(r.before);
            const after = pretty(r.after);
            const meta = pretty(r.metadata);
            return (
              <tr key={r.event_id} className={`${table.tr} align-top`}>
                <td className={`${table.tdNum} text-xs text-ink-3`}>{r.chain_seq}</td>
                <td className={`${table.td} whitespace-nowrap`}>{fmtDateTime(r.occurred_at)}</td>
                <td className={table.td}>
                  {r.actor_username ?? <span className="text-ink-3">{r.actor_type === "ANONYMOUS" ? "Anónimo" : r.actor_type}</span>}
                  {r.ip && <span className="block font-mono text-[11px] text-ink-3">{r.ip}</span>}
                </td>
                <td className={table.td}>
                  {actionLabel(r.action)}
                  <span className="block font-mono text-[11px] text-ink-3">{r.action}</span>
                </td>
                <td className={table.td}>
                  {ENTITY_LABELS[r.entity_type] ?? r.entity_type}
                  {r.entity_id && <span className="block max-w-[10rem] truncate font-mono text-[11px] text-ink-3" title={r.entity_id}>{r.entity_id}</span>}
                </td>
                <td className={table.td}><Badge tone={resultTone[r.result]}>{RESULT_LABELS[r.result]}</Badge></td>
                <td className={`${table.td} max-w-md`}>
                  {r.reason && <p>{r.reason}</p>}
                  {(before || after || meta) && (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-wait">Ver valores</summary>
                      <div className="mt-1 grid gap-2 md:grid-cols-2">
                        {before && <pre className="overflow-x-auto rounded-control bg-surface-2 p-2 font-mono text-[11px]"><b>Antes</b>{"\n"}{before}</pre>}
                        {after && <pre className="overflow-x-auto rounded-control bg-surface-2 p-2 font-mono text-[11px]"><b>Después</b>{"\n"}{after}</pre>}
                        {meta && <pre className="overflow-x-auto rounded-control bg-surface-2 p-2 font-mono text-[11px] md:col-span-2"><b>Metadatos</b>{"\n"}{meta}</pre>}
                      </div>
                    </details>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
