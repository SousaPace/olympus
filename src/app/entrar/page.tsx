import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OlympusWordmark } from "@/ui/brand";
import { Banner } from "@/ui/kit";
import { getCurrentUser } from "../lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  if (await getCurrentUser()) redirect("/");
  const sp = await searchParams;
  return (
    <main className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-card border border-line bg-panel p-6 shadow-card">
        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          <h1 className="sr-only">OLYMPUS</h1>
          <OlympusWordmark width={240} className="w-[240px] max-w-full" />
          <p className="text-xs leading-snug text-ink-3">by Orion Castings<br />Administración y gobierno del ecosistema</p>
        </div>
        {sp.expirada === "1" && (
          <Banner tone="info" className="mb-3" compact>
            Tu sesión terminó. Inicia sesión de nuevo.
          </Banner>
        )}
        <LoginForm />
      </div>
    </main>
  );
}
