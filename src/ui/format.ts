import { PLANT_TIME_ZONE } from "@/domain/plant-time";

const dt = new Intl.DateTimeFormat("es-MX", { timeZone: PLANT_TIME_ZONE, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const d = new Intl.DateTimeFormat("es-MX", { timeZone: PLANT_TIME_ZONE, day: "2-digit", month: "short", year: "numeric" });

/** Dates always in the plant's time zone, whatever the server or browser zone is. */
export const fmtDateTime = (v: Date | string | null | undefined) => (v ? dt.format(new Date(v)) : "—");
export const fmtDate = (v: Date | string | null | undefined) => (v ? d.format(new Date(v)) : "—");

export function fmtAgo(v: Date | string | null | undefined, now = Date.now()): string {
  if (!v) return "nunca";
  const s = Math.round((now - new Date(v).getTime()) / 1000);
  if (s < 60) return "hace segundos";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
}

/** Money from a decimal string (no float math); null stays "Desconocido", never $0. */
export function fmtMoney(v: string | null): string {
  if (v === null) return "Desconocido";
  const [int, frac = ""] = v.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${grouped}.${(frac + "0000").slice(0, 4).replace(/0{1,2}$/, "")}`;
}
