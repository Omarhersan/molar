import Link from "next/link";
import { MolarLogo } from "@/components/landing/MolarLogo";
import { NAV_LINKS } from "@/components/landing/landing-data";

const LEGAL_LINKS = [
  { label: "Términos y condiciones", href: "#" },
  { label: "Aviso de privacidad", href: "#" },
  { label: "Contacto", href: "mailto:contacto@molar.mx" },
] as const;

const PRODUCT_LINKS = [
  ...NAV_LINKS,
  { label: "Iniciar sesión", href: "/login" },
  { label: "Crear cuenta", href: "/signup" },
] as const;

export function Footer() {
  return (
    <footer className="bg-surface border-t border-bdr">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2">
              <MolarLogo className="w-8 h-8" />
              <span className="font-heading text-lg font-bold text-txt">
                Molar
              </span>
            </div>
            <p className="text-txt-2 text-sm mt-2">
              Sistema de gestión clínica dental
            </p>
            <p className="text-txt-3 text-xs mt-4">
              © 2025 Molar. Todos los derechos reservados.
            </p>
          </div>

          <div>
            <h4 className="text-xs uppercase tracking-widest text-txt-3 font-semibold mb-4">
              Producto
            </h4>
            <nav className="space-y-0">
              {PRODUCT_LINKS.map((link) =>
                link.href.startsWith("#") ? (
                  <a
                    key={link.label}
                    href={link.href}
                    className="text-txt-2 text-sm hover:text-txt transition-colors block py-1"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="text-txt-2 text-sm hover:text-txt transition-colors block py-1"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </nav>
          </div>

          <div>
            <h4 className="text-xs uppercase tracking-widest text-txt-3 font-semibold mb-4">
              Legal
            </h4>
            <nav className="space-y-0">
              {LEGAL_LINKS.map((link) =>
                link.href.startsWith("mailto:") ? (
                  <a
                    key={link.label}
                    href={link.href}
                    className="text-txt-2 text-sm hover:text-txt transition-colors block py-1"
                  >
                    {link.label}
                  </a>
                ) : (
                  <a
                    key={link.label}
                    href={link.href}
                    className="text-txt-2 text-sm hover:text-txt transition-colors block py-1"
                  >
                    {link.label}
                  </a>
                )
              )}
            </nav>
          </div>
        </div>

        <div className="border-t border-bdr mt-8 pt-8">
          <p className="text-txt-3 text-sm text-center">
            Hecho en México 🇲🇽
          </p>
        </div>
      </div>
    </footer>
  );
}
