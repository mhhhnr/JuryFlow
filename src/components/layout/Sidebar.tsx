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
  Menu,
  Scale,
  Settings,
  TrendingUp,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { IconName, NavItem } from "./nav-items";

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

export default function Sidebar({ workspaceLabel, items }: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Top bar, only visible on mobile */}
      <header className="flex items-center justify-between bg-navy px-4 py-3 text-white md:hidden">
        <div className="flex items-center gap-2 font-semibold">
          <Scale size={20} aria-hidden="true" />
          JuryFlow
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="rounded p-1 hover:bg-navy-light"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {/* Sidebar: always visible on desktop, toggled on mobile */}
      <aside
        className={`${open ? "flex" : "hidden"} w-full flex-col bg-navy text-slate-200 md:flex md:min-h-screen md:w-64 md:shrink-0`}
      >
        <div className="hidden items-center gap-2 px-6 py-6 text-lg font-semibold text-white md:flex">
          <Scale size={22} aria-hidden="true" />
          JuryFlow
        </div>

        <p className="px-6 pb-2 pt-4 text-xs font-semibold uppercase tracking-wider text-slate-400 md:pt-0">
          {workspaceLabel}
        </p>

        <nav aria-label={workspaceLabel} className="flex-1 px-3 pb-4">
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
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      active
                        ? "bg-brand text-white"
                        : "hover:bg-navy-light hover:text-white"
                    }`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-navy-light px-6 py-4 text-sm">
          <Link href="/login" className="text-slate-400 hover:text-white">
            Sign out
          </Link>
        </div>
      </aside>
    </>
  );
}
