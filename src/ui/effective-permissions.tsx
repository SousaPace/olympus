import type { Decision } from "@/domain/authorization";
import { Badge, table } from "./kit";

const riskTone = { LOW: "neutral", MEDIUM: "info", HIGH: "warning", CRITICAL: "critical" } as const;

/**
 * One row per catalog permission: allowed or blocked, and why. `onlyApp` narrows the list. The
 * "applies in the app" column is explicit: ATLAS and ARGOS still enforce their own matrices.
 */
export function EffectivePermissions({ decisions, filter = "all" }: { decisions: Decision[]; filter?: "all" | "allowed" | "blocked" }) {
  const rows = decisions.filter((d) => filter === "all" || (filter === "allowed" ? d.allowed : !d.allowed));
  const apps = [...new Set(rows.map((d) => d.permission.applicationCode))];
  return (
    <div className="flex flex-col gap-4">
      {apps.map((app) => (
        <section key={app}>
          <h3 className="mb-1 text-[13px] font-semibold text-ink uppercase">{app}</h3>
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Permiso</th>
                  <th className={table.th}>Riesgo</th>
                  <th className={table.th}>Resultado</th>
                  <th className={table.th}>Por qué</th>
                  <th className={table.th}>¿Lo aplica la app hoy?</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((d) => d.permission.applicationCode === app)
                  .map((d) => (
                    <tr key={d.permission.key} className={table.tr}>
                      <td className={table.td}>
                        {d.permission.label}
                        <span className="block font-mono text-[11px] text-ink-3">{d.permission.key}</span>
                      </td>
                      <td className={table.td}><Badge tone={riskTone[d.permission.risk]}>{d.permission.risk}</Badge></td>
                      <td className={table.td}><Badge tone={d.allowed ? "success" : "neutral"}>{d.allowed ? "Permitido" : "Bloqueado"}</Badge></td>
                      <td className={`${table.td} text-xs`}>{d.explanation}</td>
                      <td className={`${table.td} text-xs text-ink-3`}>{d.permission.enforced ? "Sí" : "No: solo declarado (la app usa su propia matriz)"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
