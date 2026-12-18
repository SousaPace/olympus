/**
 * Part-number catalog read from ATLAS (still the official source, docs/DATA_OWNERSHIP.md) over a
 * read-only connection. Changes go through ATLAS's own use cases (application/atlas-config.ts),
 * never by writing its database. A missing price stays "unknown", never 0.
 */
import { DomainError } from "@/domain/errors";
import { P } from "@/domain/permissions";
import { atlasPool } from "@/infrastructure/atlas-db";
import { log } from "@/infrastructure/logger";
import { authorize, type Actor } from "./identity";

export type ProductRow = {
  id: string;
  part_number: string;
  description: string | null;
  active: boolean;
  data_review_status: "OK" | "REVIEW";
  data_review_notes: string[];
  /** Decimal as text (never a float); null = no active price in ATLAS = unknown. */
  unit_price: string | null;
  price_effective_from: Date | null;
  route_version: number | null;
  route_steps: number;
  active_loads: number;
  updated_at: Date;
};

export type ProductFilter = { text?: string; status?: string; issue?: string; page?: number };
export const PRODUCT_PAGE_SIZE = 50;

export type SourceResult<T> = { available: true; data: T } | { available: false; reason: string };

export async function fromAtlas<T>(what: string, fn: (pool: NonNullable<ReturnType<typeof atlasPool>>) => Promise<T>): Promise<SourceResult<T>> {
  const pool = atlasPool();
  if (!pool) return { available: false, reason: "La conexión de solo lectura a ATLAS no está configurada (ATLAS_DATABASE_URL)." };
  try {
    return { available: true, data: await fn(pool) };
  } catch (e) {
    // Source unavailable ≠ "no data": the screen says so instead of showing an empty catalog.
    log.warn("atlas read failed", { what, error: e });
    return { available: false, reason: "ATLAS no respondió. El catálogo no está disponible en este momento (no significa que esté vacío)." };
  }
}

const BASE = `
  SELECT p.id, p.part_number, p.description, p.active, p.data_review_status::text, p.data_review_notes, p.updated_at,
         pr.unit_price::text AS unit_price, pr.effective_from AS price_effective_from,
         rv.version AS route_version,
         COALESCE((SELECT count(*)::int FROM product_route_step s WHERE s.route_version_id = rv.id), 0) AS route_steps,
         (SELECT count(*)::int FROM load l WHERE l.product_id = p.id AND l.workflow_state::text NOT IN ('CLOSED', 'DEPLETED')) AS active_loads
    FROM product p
    LEFT JOIN LATERAL (SELECT unit_price, effective_from FROM product_price x
                        WHERE x.product_id = p.id AND x.status = 'ACTIVE' AND x.effective_from <= now()
                        ORDER BY x.effective_from DESC LIMIT 1) pr ON true
    LEFT JOIN LATERAL (SELECT id, version FROM product_route_version v WHERE v.product_id = p.id AND v.is_current LIMIT 1) rv ON true`;

export async function listProducts(actor: Actor, f: ProductFilter): Promise<SourceResult<{ rows: ProductRow[]; total: number; page: number; summary: { total: number; active: number; review: number; noPrice: number; noRoute: number } }>> {
  authorize(actor, P.productsRead);
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const params = [
    f.text?.trim() ? `%${f.text.trim().toLowerCase()}%` : null,
    f.status === "active" ? true : f.status === "inactive" ? false : null,
    ["review", "no_price", "no_route"].includes(f.issue ?? "") ? f.issue : null,
  ];
  const where = `WHERE ($1::text IS NULL OR lower(t.part_number || ' ' || coalesce(t.description, '')) LIKE $1)
      AND ($2::boolean IS NULL OR t.active = $2)
      AND ($3::text IS NULL OR ($3 = 'review' AND t.data_review_status = 'REVIEW') OR ($3 = 'no_price' AND t.unit_price IS NULL)
           OR ($3 = 'no_route' AND t.route_version IS NULL))`;
  return fromAtlas("listProducts", async (pool) => {
    const [rows, count, summary] = await Promise.all([
      pool.query<ProductRow>(`SELECT * FROM (${BASE}) t ${where} ORDER BY t.part_number LIMIT ${PRODUCT_PAGE_SIZE} OFFSET ${(page - 1) * PRODUCT_PAGE_SIZE}`, params),
      pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM (${BASE}) t ${where}`, params),
      pool.query<{ total: number; active: number; review: number; no_price: number; no_route: number }>(
        `SELECT count(*)::int AS total, count(*) FILTER (WHERE active)::int AS active,
                count(*) FILTER (WHERE data_review_status = 'REVIEW')::int AS review,
                count(*) FILTER (WHERE unit_price IS NULL)::int AS no_price,
                count(*) FILTER (WHERE route_version IS NULL)::int AS no_route
           FROM (${BASE}) t`,
      ),
    ]);
    const s = summary.rows[0];
    return {
      rows: rows.rows,
      total: count.rows[0].n,
      page,
      summary: { total: s.total, active: s.active, review: s.review, noPrice: s.no_price, noRoute: s.no_route },
    };
  });
}

export type RouteStep = {
  sequence: number;
  routing_seq: number | null;
  process_code: string;
  process_name: string | null;
  department: number | null;
  requires_quality_seal: boolean;
  step_class: string;
};

export type ProductDetail = {
  product: ProductRow;
  prices: { id: string; unit_price: string; effective_from: Date; status: string; reason: string | null; created_at: Date }[];
  routeVersions: { version: number; is_current: boolean; created_at: Date; steps: number; loads: number }[];
  currentRoute: RouteStep[];
  loads: { code: string; workflow_state: string; quality_state: string; inventory_state: string; quantity: number; shop_order: string; created_at: Date }[];
};

export async function getProduct(actor: Actor, id: string): Promise<SourceResult<ProductDetail>> {
  authorize(actor, P.productsRead);
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new DomainError("NOT_FOUND", "El número de parte no existe.");
  const res = await fromAtlas("getProduct", async (pool) => {
    const [p] = (await pool.query<ProductRow>(`SELECT * FROM (${BASE}) t WHERE t.id = $1`, [id])).rows;
    if (!p) return null;
    const [prices, versions, route, loads] = await Promise.all([
      pool.query(
        `SELECT id, unit_price::text, effective_from, status::text, reason, created_at FROM product_price WHERE product_id = $1 ORDER BY effective_from DESC, created_at DESC`,
        [id],
      ),
      pool.query(
        `SELECT v.version, v.is_current, v.created_at,
                (SELECT count(*)::int FROM product_route_step s WHERE s.route_version_id = v.id) AS steps,
                (SELECT count(*)::int FROM load l WHERE l.route_version_id = v.id) AS loads
           FROM product_route_version v WHERE v.product_id = $1 ORDER BY v.version DESC`,
        [id],
      ),
      pool.query<RouteStep>(
        `SELECT s.sequence, s.routing_seq, pc.code AS process_code, pc.name AS process_name, pc.department, s.requires_quality_seal, s.step_class::text
           FROM product_route_version v JOIN product_route_step s ON s.route_version_id = v.id JOIN process pc ON pc.id = s.process_id
          WHERE v.product_id = $1 AND v.is_current ORDER BY s.sequence`,
        [id],
      ),
      pool.query(
        `SELECT l.code, l.workflow_state::text, l.quality_state::text, l.inventory_state::text, l.quantity, so.number AS shop_order, l.created_at
           FROM load l JOIN shop_order so ON so.id = l.shop_order_id WHERE l.product_id = $1 ORDER BY l.created_at DESC LIMIT 100`,
        [id],
      ),
    ]);
    return { product: p, prices: prices.rows, routeVersions: versions.rows, currentRoute: route.rows, loads: loads.rows } as ProductDetail;
  });
  if (res.available && res.data === null) throw new DomainError("NOT_FOUND", "El número de parte no existe en ATLAS.");
  return res as SourceResult<ProductDetail>;
}
