"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";

interface HeaderProps {
  userName: string;
  userRole: string;
  userInitials: string;
}

export function Header({ userName, userRole, userInitials }: HeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    const timeout = setTimeout(() => {
      window.location.href = "/login";
    }, 5000);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      clearTimeout(timeout);
      const data = await res.json();
      if (data.success) {
        router.push(data.redirectTo || "/login");
      }
    } catch {
      clearTimeout(timeout);
      toast.error("Error al cerrar sesi\u00f3n");
      setLoggingOut(false);
    }
  }

  return (
    <header className="header-compact w-full h-16 md:h-20 px-4 md:px-6 flex items-center justify-end bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-20 shadow-sm">
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg p-1.5 pl-3 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          aria-expanded={dropdownOpen}
          aria-haspopup="true"
        >
          <div className="hidden md:block text-right mr-1">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-200 leading-tight">{userName}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{userRole}</p>
          </div>
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-sm shadow-md ring-2 ring-white dark:ring-gray-800">
            {userInitials}
          </div>
          <svg className="w-4 h-4 text-gray-400 hidden md:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {dropdownOpen && (
          <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-100 dark:border-gray-700 py-1 z-50">
            <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 md:hidden">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{userName}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{userRole}</p>
            </div>
            <a
              href="/perfil"
              className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              onClick={() => setDropdownOpen(false)}
            >
              Mi Perfil
            </a>
            <div className="border-t border-gray-100 dark:border-gray-700 my-1" />
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 font-medium flex items-center gap-2 rounded-b-lg"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              {loggingOut ? "Cerrando..." : "Cerrar Sesi\u00f3n"}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
