import type { Metadata } from "next";
import Link from "next/link";
import { PASSWORD_MIN } from "@/domain/schemas";
import { OlympusWordmark } from "@/ui/brand";
import { Banner } from "@/ui/kit";
import { requireUser } from "../lib/session";
import { ChangePasswordForm } from "./form";

export const metadata: Metadata = { title: "Cambiar contraseña" };

export default async function ChangePasswordPage() {
  const { session } = await requireUser({ allowPasswordChange: true });
  return (
    <main className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-card border border-line bg-panel p-6 shadow-card">
        <div className="mb-4 flex flex-col items-center gap-2 text-center">
          <OlympusWordmark width={200} className="w-[200px] max-w-full" />
          <h1 className="text-base font-semibold text-ink">Cambiar mi contraseña</h1>
          <p className="text-xs text-ink-3">
            {session.first_name} {session.last_name} · {session.username}
          </p>
        </div>
        {session.must_change_password && (
          <Banner tone="warning" className="mb-3" compact role="status">
            Tu contraseña es temporal. Elige una nueva para continuar.
          </Banner>
        )}
        <ChangePasswordForm min={PASSWORD_MIN} />
        {!session.must_change_password && (
          <p className="mt-3 text-center text-xs">
            <Link href="/" className="text-wait hover:underline">Volver</Link>
          </p>
        )}
      </div>
    </main>
  );
}
