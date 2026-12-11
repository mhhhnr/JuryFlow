"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Gavel,
  LayoutDashboard,
  Settings,
  TrendingUp,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { IconName, NavItem } from "./nav-items";
import SignOutButton from "./SignOutButton";

// Maps the icon names used in nav-items.ts to the actual icons.
const icons: Record<IconName, LucideIcon> = {
  dashboard: LayoutDashboard,
  competitions: Trophy,
  teams: Users,
  submissions: FileText,
  judges: Gavel,
  evaluations: ClipboardCheck,
  analytics: BarChart3,
  settings: Settings,
  projects: FolderOpen,
  progress: TrendingUp,
};

type SidebarProps = {
  workspaceLabel: string;
  items: NavItem[];
};

function Wordmark() {
  return (
    <span className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.22em] text-ink">
      <span className="h-2.5 w-2.5 rounded-full bg-pink-deep" aria-hidden="true" />
      JuryFlow
    </span>
  );
}

export default function Sidebar({ workspaceLabel, items }: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Top bar, only on mobile */}
      <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-4 md:hidden">
        <Wordmark />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="text-[11px] font-medium uppercase tracking-[0.18em] text-ink"
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>

      {/* Sidebar: always visible on desktop, toggled on mobile */}
      <aside
        className={`${open ? "flex" : "hidden"} w-full flex-col border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r`}
      >
        <div className="hidden px-7 py-8 md:block">
          <Wordmark />
        </div>

        <p className="px-7 pb-3 pt-4 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500 md:pt-0">
          {workspaceLabel}
        </p>

        <nav aria-label={workspaceLabel} className="flex-1 px-4 pb-4">
          <ul className="space-y-1">
            {items.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = icons[item.icon];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-full px-4 py-2 text-sm transition-colors ${
                      active
                        ? "bg-pink font-medium text-ink"
                        : "text-slate-600 hover:bg-pink-soft hover:text-ink"
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-line px-7 py-5">
          <SignOutButton />
        </div>
      </aside>
    </>
  );
}
