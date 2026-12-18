import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-lg font-semibold text-ink">No existe</h1>
      <p className="text-sm text-ink-3">El registro o la página que buscas no existe.</p>
      <Link href="/" className="text-sm text-wait hover:underline">Ir al inicio</Link>
    </main>
  );
}
