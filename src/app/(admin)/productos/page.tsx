import type { Metadata } from "next";
import Link from "next/link";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { PRODUCT_PAGE_SIZE, listProducts } from "@/application/products";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { fmtMoney } from "@/ui/format";
import { Badge, Banner, EmptyState, PageHeader, Panel, btnSecondary, cx, inputClass, labelClass, table } from "@/ui/kit";

export const metadata: Metadata = { title: "Números de parte" };

const one = (v: string | string[] | undefined) => (typeof v === "string" && v !== "" ? v : undefined);

export default async function ProductsPage({ searchParams }: PageProps<"/productos">) {
  const { actor } = await requirePermission(P.productsRead);
  const sp = await searchParams;
  const f = { text: one(sp.q), status: one(sp.estado), issue: one(sp.problema), page: Number(one(sp.pagina) ?? 1) || 1 };
  const res = await listProducts(actor, f);
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v && k !== "pagina") u.set(k, v);
    u.set("pagina", String(p));
    return `/productos?${u}`;
  };
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Números de parte" subtitle="Catálogo central. Un precio que no existe se muestra como «Desconocido», nunca como $0." />
      <AtlasSourceBanner canEdit={actor.permissions.has(ATLAS_CONFIG_PERMISSION)} />
      {actor.permissions.has(ATLAS_CONFIG_PERMISSION) && res.available && (
        <Panel bodyClassName="p-3">
          <AtlasForm
            command="createProduct"
            revalidate="/productos"
            collapsedLabel="Nuevo número de parte"
            submitLabel="Crear número de parte"
            help="La ruta se publica después, en la ficha (pestaña Rutas)."
            fields={[
              { name: "partNumber", label: "Número de parte", kind: "text", required: true, maxLength: 60, upper: true },
              { name: "description", label: "Descripción (opcional)", kind: "text", maxLength: 200 },
              { name: "unitPrice", label: "Precio unitario (opcional; vacío = desconocido)", kind: "money" },
            ]}
          />
        </Panel>
      )}
      {!res.available ? (
        <Banner tone="warning">{res.reason}</Banner>
      ) : (
        <>
          <Panel bodyClassName="p-3">
            <form className="flex flex-wrap items-end gap-2" role="search">
              <label className={labelClass}>Buscar<input name="q" defaultValue={f.text} className={`${inputClass} w-full sm:w-64`} placeholder="Número de parte o descripción" /></label>
              <label className={labelClass}>
                Estado
                <select name="estado" defaultValue={f.status ?? ""} className={inputClass}>
                  <option value="">Todos</option>
                  <option value="active">Activos</option>
                  <option value="inactive">Inactivos</option>
                </select>
              </label>
              <label className={labelClass}>
                Información incompleta
                <select name="problema" defaultValue={f.issue ?? ""} className={inputClass}>
                  <option value="">—</option>
                  <option value="review">Marcados para revisión ({res.data.summary.review})</option>
                  <option value="no_price">Sin precio vigente ({res.data.summary.noPrice})</option>
                  <option value="no_route">Sin ruta vigente ({res.data.summary.noRoute})</option>
                </select>
              </label>
              <button type="submit" className={btnSecondary}>Filtrar</button>
              <Link href="/productos" className="text-xs text-wait hover:underline">Quitar filtros</Link>
            </form>
          </Panel>
          <Panel title={`${res.data.total} de ${res.data.summary.total} números de parte`} bodyClassName="p-0">
            {res.data.rows.length === 0 ? (
              <EmptyState className="p-3">Ningún número de parte coincide.</EmptyState>
            ) : (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.thead}>
                    <tr>
                      <th className={table.th}>Número de parte</th>
                      <th className={table.th}>Descripción</th>
                      <th className={table.th}>Estado</th>
                      <th className={table.thNum}>Precio vigente</th>
                      <th className={table.thNum}>Ruta</th>
                      <th className={table.thNum}>Cargas activas</th>
                      <th className={table.th}>Datos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.data.rows.map((p) => (
                      <tr key={p.id} className={table.tr}>
                        <td className={table.td}><Link href={`/productos/${p.id}`} className={table.link}>{p.part_number}</Link></td>
                        <td className={table.td}>{p.description ?? <span className="text-ink-disabled">Sin descripción</span>}</td>
                        <td className={table.td}><Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Activo" : "Inactivo"}</Badge></td>
                        <td className={cx(table.tdNum, p.unit_price === null && "text-ink-3")}>{fmtMoney(p.unit_price)}</td>
                        <td className={table.tdNum}>{p.route_version === null ? <Badge tone="critical">Sin ruta</Badge> : `v${p.route_version} · ${p.route_steps} pasos`}</td>
                        <td className={table.tdNum}>{p.active_loads}</td>
                        <td className={table.td}>{p.data_review_status === "REVIEW" ? <Badge tone="warning" >Revisar ({p.data_review_notes.length})</Badge> : <Badge tone="neutral">OK</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex items-center gap-3 p-3 text-xs">
              {res.data.page > 1 && <Link href={qs(res.data.page - 1)} className="text-wait hover:underline">← Anteriores</Link>}
              <span className="text-ink-3">Página {res.data.page} de {Math.max(1, Math.ceil(res.data.total / PRODUCT_PAGE_SIZE))}</span>
              {res.data.page * PRODUCT_PAGE_SIZE < res.data.total && <Link href={qs(res.data.page + 1)} className="text-wait hover:underline">Siguientes →</Link>}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
