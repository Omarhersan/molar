"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { MENU_ITEMS, type Role } from "@/config/permissions";
import { ModuleIcon } from "@/components/icons/ModuleIcon";

interface SidebarProps {
  role: Role;
  orgName?: string;
}

export function Sidebar({ role, orgName = "Molar" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const modules = MENU_ITEMS.filter(
    m => !m.requiredRole || m.requiredRole.includes(role)
  );

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        router.push(data.redirectTo || "/login");
      }
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <nav
        className={`flex flex-col h-full bg-surface border-r border-bdr transition-all duration-300 overflow-y-auto fixed inset-y-0 left-0 z-50 shadow-xl md:shadow-none sidebar-hover-expand ${
          mobileOpen ? "w-64 translate-x-0" : "w-64 -translate-x-full md:translate-x-0"
        }`}
      >
        {/* Header */}
        <div className="flex items-center px-4 py-4 border-b border-bdr h-16 md:h-20 overflow-hidden">
          <div className="flex items-center gap-3 w-full">
            <div className="h-8 w-8 md:h-10 md:w-10 rounded-lg bg-gradient-to-br from-brand to-brand-hover flex items-center justify-center text-txt-inv font-bold text-lg shrink-0">
              M
            </div>
            <h1 className="sidebar-title text-lg font-bold text-txt tracking-wide whitespace-nowrap opacity-100 transition-opacity duration-300">
              {orgName}
            </h1>
            <button
              onClick={() => setMobileOpen(false)}
              className="md:hidden ml-auto p-2 rounded-md hover:bg-hover transition shrink-0"
            >
              <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 12L6 6" />
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex-1 py-4">
          <ul className="space-y-1 px-2">
            {modules.map((m, i) => {
              const isActive = pathname.startsWith(m.href);
              return (
                <li key={`${m.href}-${i}`}>
                  <a
                    href={m.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 relative overflow-hidden whitespace-nowrap ${
                      isActive
                        ? "bg-brand-soft text-brand font-medium"
                        : "text-txt hover:bg-hover hover:text-txt"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-0 bottom-0 w-1.5 bg-brand rounded-r-md" />
                    )}
                    <div className="shrink-0 flex justify-center w-8">
                      <ModuleIcon name={m.icon} size={24} active={isActive} />
                    </div>
                    <span className="sidebar-label text-sm transition-opacity duration-200 opacity-100">
                      {m.name}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Logout */}
        <div className="h-14 flex items-center px-4 border-t border-bdr">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className={`flex items-center gap-3 px-3 py-3 rounded-lg text-txt hover:text-err hover:bg-err-soft transition w-full overflow-hidden whitespace-nowrap ${
              loggingOut ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            <div className="shrink-0 flex justify-center w-8">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </div>
            <span className="sidebar-label text-sm font-medium transition-opacity duration-200 opacity-100">
              {loggingOut ? "Cerrando..." : "Cerrar sesi\u00f3n"}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-overlay z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile open button */}
      <button
        id="openSidebar"
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-4 left-4 z-30 p-2 bg-surface rounded-md shadow-md border border-bdr"
        aria-label="Abrir men\u00fa"
      >
        <svg className="w-6 h-6 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
    </>
  );
}
