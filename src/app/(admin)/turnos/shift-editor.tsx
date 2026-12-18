"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { atlasCommandAction } from "@/app/actions";
import { Banner, btnPrimary, cx, inputClass, labelClass } from "@/ui/kit";
import { DAYS, type ShiftDef } from "@/ui/shift-text";
const dayOf = (t: string) => {
  const n = Number(t);
  if (Number.isInteger(n) && n >= 1 && n <= 7) return n;
  const i = DAYS.findIndex((d) => d && d.toLowerCase() === t.toLowerCase().replace("mie", "mié").replace("sab", "sáb"));
  return i > 0 ? i : null;
};


/** Parses "Día Nombre HH:MM HH:MM" lines. A shift whose end <= start crosses midnight (ATLAS rule). */
function parse(text: string): { shifts: ShiftDef[]; error: string | null } {
  const shifts: ShiftDef[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const m = /^(\S+)\s+(.+?)\s+([01]\d|2[0-3]):([0-5]\d)\s+([01]\d|2[0-3]):([0-5]\d)$/.exec(line);
    const day = m ? dayOf(m[1]) : null;
    if (!m || !day) return { shifts: [], error: `Línea ${i + 1}: usa «Día Nombre HH:MM HH:MM», por ejemplo «Lun Turno 1 07:30 15:30».` };
    shifts.push({ weekday: day, name: m[2], start: `${m[3]}:${m[4]}`, end: `${m[5]}:${m[6]}` });
  }
  return { shifts, error: shifts.length ? null : "Agrega al menos un turno." };
}

export function ShiftScheduleEditor({ initialText, timeZone }: { initialText: string; timeZone: string }) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [clientActionId, setClientActionId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const { shifts, error: perr } = parse(text);
        if (perr) return setError(perr);
        setError(null);
        setOk(false);
        start(async () => {
          const res = await atlasCommandAction(
            "scheduleShiftVersion",
            { clientActionId, effectiveFrom: String(fd.get("effectiveFrom") ?? ""), timeZone, shifts, note: String(fd.get("note") ?? "").trim() || null },
            "/turnos",
          );
          if (res.ok) {
            setClientActionId(crypto.randomUUID());
            setOk(true);
            router.refresh();
          } else setError(res.error.message);
        });
      }}
    >
      <label className={labelClass}>
        Turnos (uno por línea: Día Nombre Inicio Fin; si el fin es menor o igual al inicio, termina al día siguiente)
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} className={cx(inputClass, "h-auto py-1.5 font-mono text-[12.5px]")} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className={labelClass}>
          Vigente desde (mañana o después; el histórico no cambia)
          <input type="date" name="effectiveFrom" required className={inputClass} />
        </label>
        <label className={labelClass}>
          Nota (opcional)
          <input name="note" maxLength={500} className={inputClass} />
        </label>
      </div>
      <p className="text-xs text-ink-3">Zona horaria: {timeZone}</p>
      {error && <Banner tone="critical" compact>{error}</Banner>}
      {ok && <Banner tone="success" compact role="status">Horario programado en ATLAS.</Banner>}
      <div>
        <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Aplicando en ATLAS…" : "Programar horario"}</button>
      </div>
    </form>
  );
}
