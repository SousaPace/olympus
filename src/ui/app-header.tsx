import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { logoutAction } from "@/app/entrar/actions";
import { OlympusWordmark } from "./brand";
import { btnIcon } from "./kit";

export function AppHeader({ name, username, superadmin }: { name: string; username: string; superadmin: boolean }) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-panel px-3">
      <Link href="/" aria-label="OLYMPUS — inicio" className="flex items-center gap-3">
        <OlympusWordmark width={124} className="w-[104px] sm:w-[124px]" />
        <span className="hidden border-l border-line pl-3 text-xs text-ink-3 md:inline">Administración del ecosistema</span>
      </Link>
      <div className="flex items-center gap-2">
        <div className="hidden text-right leading-tight sm:block">
          <p className="text-[13px] font-semibold text-ink">{name}</p>
          <p className="text-[11px] text-ink-3">
            {username}
            {superadmin && " · Superadministrador"}
          </p>
        </div>
        <Link href="/cambiar-contrasena" className={btnIcon} aria-label="Cambiar mi contraseña" title="Cambiar mi contraseña">
          <KeyRound size={16} aria-hidden />
        </Link>
        <form action={logoutAction}>
          <button type="submit" className={btnIcon} aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={16} aria-hidden />
          </button>
        </form>
      </div>
    </header>
  );
}
