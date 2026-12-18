import type { Metadata } from "next";
import Link from "next/link";
import { P } from "@/domain/permissions";
import { PASSWORD_MIN } from "@/domain/schemas";
import { requirePermission } from "@/app/lib/session";
import { PageHeader, Panel } from "@/ui/kit";
import { CreateUserForm } from "./form";

export const metadata: Metadata = { title: "Nuevo usuario" };

export default async function NewUserPage() {
  await requirePermission(P.usersCreate);
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <PageHeader title="Nuevo usuario" right={<Link href="/usuarios" className="text-xs text-wait hover:underline">Volver a usuarios</Link>} />
      <Panel bodyClassName="p-4">
        <CreateUserForm min={PASSWORD_MIN} />
      </Panel>
    </div>
  );
}
