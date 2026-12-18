import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ATLAS_CONFIG_PERMISSION } from "@/application/atlas-config";
import { getProduct } from "@/application/products";
import { AtlasSourceBanner } from "@/ui/atlas-banner";
import { AtlasForm } from "@/ui/atlas-form";
import { isDomainError } from "@/domain/errors";
import { P } from "@/domain/permissions";
import { requirePermission } from "@/app/lib/session";
import { fmtDateTime, fmtMoney } from "@/ui/format";
import { Badge, Banner, EmptyState, PageHeader, Panel, table, tabItem } from "@/ui/kit";

export const metadata: Metadata = { title: "Número de parte" };

const TABS = [
  { key: "general", label: "General" },
  { key: "precios", label: "Precios" },
  { key: "rutas", label: "Rutas" },
  { key: "cargas", label: "Cargas" },
] as const;

/** Tabs of the master plan not built yet are listed, not faked. */
const PENDING_TABS = "Variables, Procesos, Máquinas, Moldes, Shop Orders, Inventario, Historial y Dependencias";

export default async function ProductPage({ params, searchParams }: PageProps<"/productos/[id]">) {
  const { actor } = await requirePermission(P.productsRead);
  const { id } = await params;
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "general";
  let res;
  try {
    res = await getProduct(actor, id);
  } catch (e) {
    if (isDomainError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  if (!res.available) {
    return (
      <div className="flex flex-col gap-3">
        <PageHeader title="Número de parte" right={<Link href="/productos" className="text-xs text-wait hover:underline">Volver</Link>} />
        <Banner tone="warning">{res.reason}</Banner>
      </div>
    );
  }
  const { product: p, prices, routeVersions, currentRoute, loads } = res.data;
  const canEdit = actor.permissions.has(ATLAS_CONFIG_PERMISSION);
  const rev = `/productos/${p.id}`;
  // Route editor text in ATLAS's format: one step per line, CODE [routing_seq] [Q|NOQ] [OP|SYS|REV].
  const CLASS_TOKEN: Record<string, string> = { OPERATIONAL: "OP", SYSTEM: "SYS", REVIEW_REQUIRED: "REV" };
  const routeText = currentRoute
    .map((s) => [s.process_code, s.routing_seq ?? "", s.requires_quality_seal ? "Q" : "NOQ", CLASS_TOKEN[s.step_class] ?? ""].filter((x) => x !== "").join(" "))
    .join("\n");
  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={<span className="font-mono">{p.part_number}</span>}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{p.description ?? "Sin descripción"}</span>
            <Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Activo" : "Inactivo"}</Badge>
            <Badge tone="info">Fuente: ATLAS</Badge>
            <span>Modificado en ATLAS {fmtDateTime(p.updated_at)}</span>
          </span>
        }
        right={<Link href="/productos" className="text-xs text-wait hover:underline">Volver al catálogo</Link>}
      />
      <AtlasSourceBanner canEdit={canEdit} />
      <nav className="flex h-9 gap-4 border-b border-line" aria-label="Secciones del número de parte">
        {TABS.map((t) => (
          <Link key={t.key} href={`/productos/${p.id}?tab=${t.key}`} className={tabItem(t.key === tab)} aria-current={t.key === tab ? "page" : undefined}>{t.label}</Link>
        ))}
      </nav>

      {tab === "general" && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="Ficha" bodyClassName="p-3">
            <dl className="grid grid-cols-[10rem_1fr] gap-y-1.5 text-[13px]">
              <dt className="text-ink-3">Número de parte</dt><dd className="font-mono">{p.part_number}</dd>
              <dt className="text-ink-3">Descripción</dt><dd>{p.description ?? <span className="text-ink-3">Sin capturar</span>}</dd>
              <dt className="text-ink-3">Precio vigente</dt><dd>{fmtMoney(p.unit_price)}{p.price_effective_from && <span className="text-ink-3"> · desde {fmtDateTime(p.price_effective_from)}</span>}</dd>
              <dt className="text-ink-3">Ruta vigente</dt><dd>{p.route_version === null ? "Sin ruta" : `Versión ${p.route_version} · ${p.route_steps} pasos`}</dd>
              <dt className="text-ink-3">Cargas activas</dt><dd className="tabular">{p.active_loads}</dd>
              <dt className="text-ink-3">Identificador interno</dt><dd className="font-mono text-xs">{p.id}</dd>
            </dl>
          </Panel>
          {canEdit && (
            <Panel title="Cambios" className="lg:col-span-2" bodyClassName="flex flex-wrap items-start gap-2 p-3">
              <AtlasForm
                command="updateProduct"
                revalidate={rev}
                collapsedLabel="Editar descripción"
                tone="secondary"
                submitLabel="Guardar"
                fixed={{ productId: p.id }}
                fields={[{ name: "description", label: "Descripción (vacía = sin capturar)", kind: "text", maxLength: 200, defaultValue: p.description, wide: true }]}
              />
              <AtlasForm
                command="setProductActive"
                revalidate={rev}
                collapsedLabel={p.active ? "Desactivar número de parte" : "Activar número de parte"}
                tone={p.active ? "danger" : "secondary"}
                submitLabel={p.active ? "Desactivar" : "Activar"}
                help={p.active && p.active_loads > 0 ? `Tiene ${p.active_loads} cargas activas. ATLAS aplica sus reglas para decidir si se permite.` : undefined}
                fixed={{ productId: p.id, active: !p.active }}
                fields={[{ name: "reason", label: "Motivo del cambio", kind: "textarea", required: true, maxLength: 500 }]}
              />
            </Panel>
          )}
          <Panel title="Calidad del dato" bodyClassName="p-3">
            {p.data_review_status === "REVIEW" ? (
              <ul className="list-disc pl-5 text-[13px]">{p.data_review_notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            ) : (
              <EmptyState>ATLAS no marca pendientes de revisión.</EmptyState>
            )}
            <p className="mt-3 text-xs text-ink-3">Pestañas pendientes (fases 3–4): {PENDING_TABS}.</p>
          </Panel>
        </div>
      )}

      {tab === "precios" && (
        <Panel
          title="Historial de precios"
          subtitle="Tal como está en ATLAS (decimal exacto, sin redondeo de punto flotante). Un cambio de precio no reescribe reportes ni movimientos pasados."
          actions={
            canEdit && (
              <AtlasForm
                command="schedulePrice"
                revalidate={rev}
                collapsedLabel="Programar precio"
                submitLabel="Programar"
                fixed={{ productId: p.id }}
                fields={[
                  { name: "unitPrice", label: "Precio unitario", kind: "money", required: true },
                  { name: "effectiveDate", label: "Vigente desde (vacío = ahora)", kind: "date" },
                  { name: "reason", label: "Nota (opcional)", kind: "textarea", maxLength: 500 },
                ]}
              />
            )
          }
          bodyClassName="p-3"
        >
          {prices.length === 0 ? (
            <EmptyState>Sin precios registrados: el precio es desconocido.</EmptyState>
          ) : (
            <table className={table.table}>
              <thead className={table.thead}><tr><th className={table.th}>Vigente desde</th><th className={table.thNum}>Precio unitario</th><th className={table.th}>Estado</th><th className={table.th}>Motivo</th><th className={table.th} /></tr></thead>
              <tbody>
                {prices.map((x) => (
                  <tr key={x.id} className={`${table.tr} align-top`}>
                    <td className={table.td}>{fmtDateTime(x.effective_from)}</td>
                    <td className={table.tdNum}>{fmtMoney(x.unit_price)}</td>
                    <td className={table.td}><Badge tone={x.status === "ACTIVE" ? "success" : "neutral"}>{x.status}</Badge></td>
                    <td className={table.td}>{x.reason ?? "—"}</td>
                    <td className={`${table.td} w-[24rem]`}>
                      {canEdit && x.status === "ACTIVE" && (
                        <div className="flex flex-wrap items-start gap-2">
                          <AtlasForm
                            command="correctPrice"
                            revalidate={rev}
                            collapsedLabel="Corregir"
                            tone="secondary"
                            submitLabel="Corregir"
                            help="Para capturas equivocadas: el registro anterior queda como sustituido, no se borra."
                            fixed={{ priceId: x.id }}
                            fields={[
                              { name: "unitPrice", label: "Precio correcto", kind: "money", required: true, defaultValue: x.unit_price },
                              { name: "reason", label: "Motivo", kind: "textarea", required: true, maxLength: 500 },
                            ]}
                          />
                          <AtlasForm
                            command="cancelPrice"
                            revalidate={rev}
                            collapsedLabel="Cancelar"
                            tone="danger"
                            submitLabel="Cancelar precio"
                            fixed={{ priceId: x.id }}
                            fields={[{ name: "reason", label: "Motivo", kind: "textarea", required: true, maxLength: 500 }]}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      )}

      {tab === "rutas" && (
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Ruta vigente" className="lg:col-span-2" bodyClassName="p-3">
            {currentRoute.length === 0 ? (
              <EmptyState>Sin ruta vigente.</EmptyState>
            ) : (
              <ol className="flex flex-col">
                {currentRoute.map((s, i) => (
                  <li key={s.sequence} className="flex items-start gap-3 border-l-2 border-accent/40 py-1 pl-3">
                    <span className="tabular w-10 shrink-0 font-mono text-xs text-ink-3">{s.sequence}</span>
                    <span className="min-w-0 flex-1 text-[13px]">
                      <span className="font-mono font-semibold">{s.process_code}</span> {s.process_name ?? <span className="text-ink-3">(sin nombre en la fuente)</span>}
                      <span className="ml-2 inline-flex gap-1">
                        {s.requires_quality_seal && <Badge tone="info">Sello Calidad</Badge>}
                        {s.step_class !== "OPERATIONAL" && <Badge tone="neutral">{s.step_class}</Badge>}
                      </span>
                    </span>
                    {i === currentRoute.length - 1 && <span className="text-[11px] text-ink-3">final</span>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          {canEdit && (
            <Panel
              title="Publicar nueva versión de la ruta"
              subtitle="Las cargas existentes conservan la versión con la que nacieron. ATLAS valida la ruta (procesos existentes y activos, regla de Calidad en el paso 900)."
              className="lg:col-span-3"
              bodyClassName="p-3"
            >
              <AtlasForm
                command="publishRoute"
                revalidate={rev}
                collapsedLabel="Editar y publicar ruta"
                submitLabel="Publicar nueva versión"
                help="Un paso por línea, en orden: CÓDIGO [routing_seq] [Q | NOQ] [OP | SYS | REV]. Sin Q/NOQ, ATLAS pide Calidad en el paso con routing_seq 900."
                fixed={{ partNumber: p.part_number }}
                fields={[{ name: "routeText", label: "Pasos", kind: "textarea", required: true, maxLength: 5000, defaultValue: routeText, rows: Math.max(6, currentRoute.length + 2) }]}
              />
            </Panel>
          )}
          <Panel title="Versiones" subtitle="Cada carga conserva la versión con la que nació" bodyClassName="p-3">
            <table className={table.table}>
              <thead className={table.thead}><tr><th className={table.th}>Versión</th><th className={table.thNum}>Pasos</th><th className={table.thNum}>Cargas</th><th className={table.th}>Creada</th></tr></thead>
              <tbody>
                {routeVersions.map((v) => (
                  <tr key={v.version} className={table.tr}>
                    <td className={table.td}>v{v.version} {v.is_current && <Badge tone="success">Vigente</Badge>}</td>
                    <td className={table.tdNum}>{v.steps}</td>
                    <td className={table.tdNum}>{v.loads}</td>
                    <td className={`${table.td} text-xs`}>{fmtDateTime(v.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      )}

      {tab === "cargas" && (
        <Panel title="Cargas de este número de parte" subtitle="Últimas 100, de ATLAS" bodyClassName="p-3">
          {loads.length === 0 ? (
            <EmptyState>Sin cargas registradas.</EmptyState>
          ) : (
            <table className={table.table}>
              <thead className={table.thead}><tr><th className={table.th}>Carga</th><th className={table.th}>Shop Order</th><th className={table.thNum}>Cantidad</th><th className={table.th}>Flujo</th><th className={table.th}>Calidad</th><th className={table.th}>Inventario</th><th className={table.th}>Creada</th></tr></thead>
              <tbody>
                {loads.map((l) => (
                  <tr key={l.code} className={table.tr}>
                    <td className={`${table.td} ${table.mono}`}>{l.code}</td>
                    <td className={`${table.td} ${table.mono}`}>{l.shop_order}</td>
                    <td className={table.tdNum}>{l.quantity}</td>
                    <td className={table.td}>{l.workflow_state}</td>
                    <td className={table.td}>{l.quality_state}</td>
                    <td className={table.td}>{l.inventory_state}</td>
                    <td className={`${table.td} text-xs`}>{fmtDateTime(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      )}
    </div>
  );
}
