"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MolarLogo } from "@/components/landing/MolarLogo";
import { NAV_LINKS } from "@/components/landing/landing-data";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY >= 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function handleAnchorClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    e.preventDefault();
    document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
    setMobileMenuOpen(false);
  }

  return (
    <nav
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-surface/95 backdrop-blur-md border-b border-bdr"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5">
            <MolarLogo />
            <span className="font-heading text-xl font-bold text-txt">
              Molar
            </span>
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleAnchorClick(e, link.href)}
                className="text-sm font-medium text-txt-2 hover:text-txt transition-colors uppercase tracking-wide"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Desktop actions */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-txt hover:text-txt-2 transition-colors"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/signup"
              className="bg-brand hover:bg-brand-hover text-txt-inv text-sm px-4 py-2 rounded-lg font-medium transition-colors"
            >
              Crear cuenta gratis
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="md:hidden flex flex-col justify-center items-center w-10 h-10 gap-1.5"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={mobileMenuOpen}
          >
            <span
              className={`block w-5 h-0.5 bg-txt transition-all duration-200 ${
                mobileMenuOpen
                  ? "rotate-45 translate-y-[4px]"
                  : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-txt transition-all duration-200 ${
                mobileMenuOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-txt transition-all duration-200 ${
                mobileMenuOpen
                  ? "-rotate-45 -translate-y-[4px]"
                  : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ${
          mobileMenuOpen ? "max-h-80 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="bg-surface border-b border-bdr px-4 pb-4 pt-2 flex flex-col gap-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleAnchorClick(e, link.href)}
              className="text-sm font-medium text-txt-2 hover:text-txt transition-colors uppercase tracking-wide py-3"
            >
              {link.label}
            </a>
          ))}

          <hr className="border-bdr my-2" />

          <Link
            href="/login"
            onClick={() => setMobileMenuOpen(false)}
            className="text-sm font-medium text-txt hover:text-txt-2 transition-colors py-3 text-center"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/signup"
            onClick={() => setMobileMenuOpen(false)}
            className="bg-brand hover:bg-brand-hover text-txt-inv text-sm px-4 py-2.5 rounded-lg font-medium transition-colors text-center"
          >
            Crear cuenta gratis
          </Link>
        </div>
      </div>
    </nav>
  );
}
