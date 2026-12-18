import { AppHeader } from "@/ui/app-header";
import { NAV, type NavGroup } from "@/ui/nav-config";
import { Sidebar } from "@/ui/sidebar";
import { requireUser } from "../lib/session";

export default async function AdminLayout({ children }: LayoutProps<"/">) {
  const { session, actor } = await requireUser();
  // The menu mirrors the server checks: a module appears only with the permission its page requires.
  const groups: NavGroup[] = NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.ready || i.permission === null || actor.permissions.has(i.permission)),
  })).filter((g) => g.items.length > 0);
  return (
    <div className="flex h-full flex-col">
      <AppHeader name={`${session.first_name} ${session.last_name}`} username={session.username} superadmin={actor.superadmin} />
      <div className="flex min-h-0 flex-1">
        <Sidebar groups={groups} />
        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-4">{children}</main>
      </div>
    </div>
  );
}
