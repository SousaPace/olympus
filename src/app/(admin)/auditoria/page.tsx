import type { Metadata } from "next";
import Link from "next/link";
import { AUDIT_PAGE_SIZE, auditActions, searchAudit } from "@/application/audit";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { ENTITY_LABELS, RESULT_LABELS, actionLabel } from "@/ui/audit-labels";
import { AuditTable } from "@/ui/audit-table";
import { PageHeader, Panel, btnSecondary, inputClass, labelClass } from "@/ui/kit";
import { VerifyChain } from "./verify";

export const metadata: Metadata = { title: "Auditoría" };

const one = (v: string | string[] | undefined) => (typeof v === "string" && v !== "" ? v : undefined);

export default async function AuditPage({ searchParams }: PageProps<"/auditoria">) {
  const { actor } = await requirePermission(P.auditRead);
  const sp = await searchParams;
  const f = {
    text: one(sp.q),
    actor: one(sp.usuario),
    entityType: one(sp.entidad),
    entityId: one(sp.entidadId),
    action: one(sp.accion),
    result: one(sp.resultado),
    from: one(sp.desde),
    to: one(sp.hasta),
    page: Number(one(sp.pagina) ?? 1) || 1,
  };
  const [{ rows, total, page }, opts] = await Promise.all([searchAudit(actor, f), auditActions(actor)]);
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v && k !== "pagina") u.set(k, v);
    u.set("pagina", String(p));
    return `/auditoria?${u}`;
  };
  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title="Auditoría"
        subtitle="Registro inmutable y encadenado por hash: no se edita ni se borra, ni siquiera desde la base de datos con el usuario de la aplicación"
        right={actor.permissions.has(P.auditVerify) && <VerifyChain />}
      />
      <Panel bodyClassName="p-3">
        <form className="flex flex-wrap items-end gap-2" role="search">
          <label className={labelClass}>Texto<input name="q" defaultValue={f.text} className={`${inputClass} w-full sm:w-56`} placeholder="Busca en motivo y valores" /></label>
          <label className={labelClass}>Usuario<input name="usuario" defaultValue={f.actor} className={`${inputClass} w-full sm:w-36`} placeholder="usuario exacto" /></label>
          <label className={labelClass}>
            Entidad
            <select name="entidad" defaultValue={f.entityType ?? ""} className={inputClass}>
              <option value="">Todas</option>
              {opts.entity_types.sort().map((e) => <option key={e} value={e}>{ENTITY_LABELS[e] ?? e}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            Acción
            <select name="accion" defaultValue={f.action ?? ""} className={inputClass}>
              <option value="">Todas</option>
              {opts.actions.sort().map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            Resultado
            <select name="resultado" defaultValue={f.result ?? ""} className={inputClass}>
              <option value="">Todos</option>
              {Object.entries(RESULT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className={labelClass}>Desde<input type="date" name="desde" defaultValue={f.from} className={inputClass} /></label>
          <label className={labelClass}>Hasta<input type="date" name="hasta" defaultValue={f.to} className={inputClass} /></label>
          {f.entityId && <input type="hidden" name="entidadId" value={f.entityId} />}
          <button type="submit" className={btnSecondary}>Filtrar</button>
          <Link href="/auditoria" className="text-xs text-wait hover:underline">Quitar filtros</Link>
        </form>
      </Panel>
      <Panel title={`${total} eventos`} subtitle={f.entityId ? `Solo la entidad ${f.entityId}` : undefined} bodyClassName="p-3">
        <AuditTable rows={rows} />
        {pages > 1 && (
          <div className="mt-2 flex items-center gap-3 text-xs">
            {page > 1 && <Link href={qs(page - 1)} className="text-wait hover:underline">← Anteriores</Link>}
            <span className="text-ink-3">Página {page} de {pages}</span>
            {page < pages && <Link href={qs(page + 1)} className="text-wait hover:underline">Siguientes →</Link>}
          </div>
        )}
      </Panel>
    </div>
  );
}
