import type { Metadata } from "next";
import Link from "next/link";
import { listUsers } from "@/application/directory";
import { effectiveDecisions } from "@/application/identity";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { EffectivePermissions } from "@/ui/effective-permissions";
import { Banner, PageHeader, Panel, btnSecondary, cx, inputClass, labelClass, segItem, segmented } from "@/ui/kit";

export const metadata: Metadata = { title: "Simulador de permisos" };

export default async function SimulatorPage({ searchParams }: PageProps<"/permisos/simulador">) {
  const { actor } = await requirePermission(P.permissionsSimulate);
  const sp = await searchParams;
  const users = actor.permissions.has(P.usersRead) ? await listUsers(actor) : [];
  const userId = typeof sp.usuario === "string" && users.some((u) => u.id === sp.usuario) ? sp.usuario : null;
  const filter = sp.ver === "permitidos" ? "allowed" : sp.ver === "bloqueados" ? "blocked" : "all";
  const decisions = userId ? await effectiveDecisions(userId) : null;
  const allowed = decisions?.filter((d) => d.allowed).length ?? 0;
  const href = (ver: string) => `/permisos/simulador?usuario=${userId}&ver=${ver}`;
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Simulador de permisos" subtitle="Qué puede hacer una persona, en qué aplicación, y qué se lo otorga o se lo bloquea" />
      {!actor.permissions.has(P.usersRead) && <Banner tone="info">Necesitas también olympus.users.read para elegir a quién simular.</Banner>}
      <Panel bodyClassName="p-3">
        <form className="flex flex-wrap items-end gap-2">
          <label className={labelClass}>
            Usuario
            <select name="usuario" defaultValue={userId ?? ""} className={cx(inputClass, "w-full sm:w-80")} required>
              <option value="" disabled>Elige un usuario…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.last_name}, {u.first_name} ({u.username}){u.status !== "ACTIVE" ? ` · ${u.status}` : ""}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={btnSecondary}>Simular</button>
        </form>
      </Panel>
      {decisions && (
        <Panel
          title={`${allowed} permitidos de ${decisions.length}`}
          actions={
            <div className={segmented}>
              <Link href={href("todos")} className={segItem(filter === "all")}>Todos</Link>
              <Link href={href("permitidos")} className={segItem(filter === "allowed")}>Permitidos</Link>
              <Link href={href("bloqueados")} className={segItem(filter === "blocked")}>Bloqueados</Link>
            </div>
          }
          bodyClassName="p-3"
        >
          <EffectivePermissions decisions={decisions} filter={filter} />
        </Panel>
      )}
    </div>
  );
}
