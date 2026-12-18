/** Shared by the shift editor (client) and the Turnos page (server). */
export const DAYS = ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export type ShiftDef = { weekday: number; name: string; start: string; end: string };
export const shiftsToText = (shifts: ShiftDef[]) => shifts.map((s) => `${DAYS[s.weekday]} ${s.name} ${s.start} ${s.end}`).join("\n");
/** ATLAS's built-in schedule when no version exists (atlas:src/domain/shifts.ts DEFAULT_SHIFT_SCHEDULE). */
export const ATLAS_DEFAULT_SHIFTS: ShiftDef[] = [
  ...[1, 2, 3, 4, 5].flatMap((weekday) => [
    { weekday, name: "Turno 1", start: "07:30", end: "15:30" },
    { weekday, name: "Turno 2", start: "15:30", end: "23:30" },
    { weekday, name: "Turno 3", start: "23:30", end: "07:30" },
  ]),
  { weekday: 6, name: "Turno 1", start: "07:30", end: "15:30" },
  { weekday: 6, name: "Turno 2", start: "15:30", end: "22:00" },
];
