/** Read side of the ATLAS catalogs administered from OLYMPUS (read-only connection to ATLAS). */
import { P } from "@/domain/permissions";
import { fromAtlas, type SourceResult } from "./products";
import { authorize, type Actor } from "./identity";

export const REASON_CATEGORIES = { HOLD: "Retención (HOLD)", REWORK: "Retrabajo", LOSS: "Pérdida de cantidad", SCRAP: "Scrap" } as const;
export type ReasonCategory = keyof typeof REASON_CATEGORIES;

export type ReasonRow = { id: string; category: ReasonCategory; code: string; label: string; active: boolean; sort_order: number; updated_at: Date };

export async function listReasons(actor: Actor): Promise<SourceResult<ReasonRow[]>> {
  authorize(actor, P.productsRead);
  return fromAtlas("listReasons", async (pool) =>
    (await pool.query<ReasonRow>("SELECT id, category::text, code, label, active, sort_order, updated_at FROM reason ORDER BY category, sort_order, code")).rows,
  );
}

export type ProcessRow = {
  id: string;
  code: string;
  name: string | null;
  department: number | null;
  target_minutes: number | null;
  active: boolean;
  data_review_status: "OK" | "REVIEW";
  data_review_notes: string[];
  /** Products whose CURRENT route uses the process (impact of a change). */
  products_using: number;
  updated_at: Date;
};

export async function listProcesses(actor: Actor): Promise<SourceResult<ProcessRow[]>> {
  authorize(actor, P.productsRead);
  return fromAtlas("listProcesses", async (pool) =>
    (
      await pool.query<ProcessRow>(
        `SELECT pc.id, pc.code, pc.name, pc.department, pc.target_minutes, pc.active, pc.data_review_status::text, pc.data_review_notes, pc.updated_at,
                (SELECT count(DISTINCT v.product_id)::int FROM product_route_step s JOIN product_route_version v ON v.id = s.route_version_id
                  WHERE s.process_id = pc.id AND v.is_current) AS products_using
           FROM process pc ORDER BY pc.code`,
      )
    ).rows,
  );
}

export type TargetRow = {
  id: string;
  period: "DAY" | "WEEK" | "MONTH";
  part_number: string | null;
  shift_name: string | null;
  process_code: string | null;
  quantity: number | null;
  effective_from: string;
  created_at: Date;
};

export type ShiftDef = { weekday: number; name: string; start: string; end: string };
export type ShiftVersion = { id: string; effective_from: string; time_zone: string; shifts: ShiftDef[]; note: string | null; status: string; created_at: Date };


export async function targetsAndShifts(actor: Actor) {
  authorize(actor, P.productsRead);
  return fromAtlas("targetsAndShifts", async (pool) => {
    const [targets, versions, products, processes] = await Promise.all([
      pool.query<TargetRow>(
        `SELECT t.id, t.period::text, p.part_number, t.shift_name, pc.code AS process_code, t.quantity,
                to_char(t.effective_from, 'YYYY-MM-DD') AS effective_from, t.created_at
           FROM production_target t LEFT JOIN product p ON p.id = t.product_id LEFT JOIN process pc ON pc.id = t.process_id
          ORDER BY t.period, p.part_number NULLS FIRST, t.shift_name NULLS FIRST, pc.code NULLS FIRST, t.effective_from DESC`,
      ),
      pool.query<ShiftVersion>(
        `SELECT id, to_char(effective_from, 'YYYY-MM-DD') AS effective_from, time_zone, shifts, note, status::text, created_at
           FROM shift_schedule_version ORDER BY effective_from DESC`,
      ),
      pool.query<{ id: string; part_number: string }>("SELECT id, part_number FROM product WHERE active ORDER BY part_number"),
      pool.query<{ id: string; code: string; name: string | null }>("SELECT id, code, name FROM process WHERE active ORDER BY code"),
    ]);
    return { targets: targets.rows, versions: versions.rows, products: products.rows, processes: processes.rows };
  });
}

export type PrintingConfig = { mode: "BROWSER" | "NETWORK_ZPL"; host: string | null; port: number; dpi: number; darkness: number };

/** null = never configured: ATLAS uses its default (BROWSER, 9100, 203 dpi, darkness 0). */
export async function printingConfig(actor: Actor): Promise<SourceResult<{ value: PrintingConfig | null; updated_at: Date | null }>> {
  authorize(actor, P.productsRead);
  return fromAtlas("printingConfig", async (pool) => {
    const [row] = (await pool.query<{ value: PrintingConfig; updated_at: Date }>("SELECT value, updated_at FROM system_config WHERE key = 'printing'")).rows;
    return { value: row?.value ?? null, updated_at: row?.updated_at ?? null };
  });
}

export const ATLAS_ROLE_LABELS = {
  ADMIN: "Administrador",
  ADMIN_READONLY: "Administrador (solo lectura)",
  CYCLE_COUNTER: "Cycle Counter",
  QUALITY: "Calidad",
  FORKLIFT: "Montacargas",
  WAREHOUSE: "Almacén",
  RCV: "RCV (legado)",
  PLANNER: "Planeador",
  SUPERADMIN: "Superadmin",
} as const;
/** atlas:src/domain/states.ts ASSIGNABLE_ROLES (RCV is legacy, BR-44). */
export const ATLAS_ASSIGNABLE_ROLES = ["ADMIN", "ADMIN_READONLY", "CYCLE_COUNTER", "QUALITY", "FORKLIFT", "WAREHOUSE", "PLANNER", "SUPERADMIN"] as const;

export type AtlasAccount = { id: string; username: string; display_name: string; role: keyof typeof ATLAS_ROLE_LABELS; active: boolean; created_at: Date; updated_at: Date };

/** ATLAS accounts (never the password hash). */
export async function listAtlasAccounts(actor: Actor): Promise<SourceResult<AtlasAccount[]>> {
  authorize(actor, P.usersRead);
  return fromAtlas("listAtlasAccounts", async (pool) =>
    (await pool.query<AtlasAccount>("SELECT id, username, display_name, role::text, active, created_at, updated_at FROM app_user ORDER BY active DESC, username")).rows,
  );
}
