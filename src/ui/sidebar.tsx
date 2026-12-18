"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { cx } from "./kit";
import type { NavGroup } from "./nav-config";

const STORAGE_KEY = "olympus.sidebar.collapsed";

/** Collapsible side navigation. `groups` arrive already filtered by the user's permissions. */
export function Sidebar({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // No saved preference: start collapsed on narrow screens so content gets the width.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- per-viewer preference, read after hydration
      setCollapsed(saved === null ? window.matchMedia("(max-width: 767px)").matches : saved === "1");
    } catch {}
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const activeHref = groups
    .flatMap((g) => g.items)
    .flatMap((i) => (i.ready && isActive(i.href) ? [i.href] : []))
    .sort((a, b) => b.length - a.length)[0];

  if (collapsed) {
    return (
      <nav aria-label="Navegación principal" className="flex w-10 shrink-0 flex-col items-center border-r border-line bg-panel pt-2">
        <button type="button" onClick={toggle} className="rounded-control p-1.5 text-ink-3 hover:bg-hover hover:text-brand" aria-label="Mostrar menú" title="Mostrar menú">
          <ChevronsRight size={16} aria-hidden />
        </button>
      </nav>
    );
  }
  return (
    <nav aria-label="Navegación principal" className="flex w-56 shrink-0 flex-col overflow-y-auto border-r border-line bg-panel">
      <div className="flex items-center justify-end px-2 pt-2">
        <button type="button" onClick={toggle} className="rounded-control p-1.5 text-ink-3 hover:bg-hover hover:text-brand" aria-label="Ocultar menú" title="Ocultar menú">
          <ChevronsLeft size={16} aria-hidden />
        </button>
      </div>
      <div className="flex flex-col gap-3 px-2 pb-4">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="px-2 pb-1 text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{g.label}</p>
            <ul className="flex flex-col">
              {g.items.map((item) =>
                item.ready ? (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={item.href === activeHref ? "page" : undefined}
                      className={cx(
                        "block rounded-control px-2 py-1 text-[13px]",
                        item.href === activeHref ? "bg-uframe-active font-semibold text-brand" : "text-ink hover:bg-uframe-hover",
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                ) : (
                  <li key={item.label} className="flex items-center justify-between gap-2 px-2 py-1 text-[13px] text-ink-disabled" title={`Todavía no existe en OLYMPUS (fase ${item.phase} del roadmap)`}>
                    <span>{item.label}</span>
                    <span className="rounded-badge border border-line px-1 text-[10px] font-semibold">Pendiente</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
