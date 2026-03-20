import Link from "next/link";
import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";

export function FeatureShowcase() {
  return (
    <section id="producto" className="bg-page py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <AnimateOnScroll animation="fade-up">
            <div>
              <span className="text-xs uppercase tracking-widest text-brand-soft-text font-semibold">
                Todo lo que tu clínica necesita
              </span>
              <h2 className="font-heading text-3xl md:text-5xl font-bold text-txt mt-4">
                Conecta cada paso del flujo clínico
              </h2>
              <p className="text-txt-2 text-base md:text-lg leading-relaxed mt-6">
                Desde la primera cita hasta el último pago, Molar integra
                agenda, expedientes, tratamientos, cobros y reportes en una sola
                plataforma.
              </p>
              <Link
                href="#modulos"
                className="inline-flex items-center text-brand-soft-text font-medium mt-6 hover:underline"
              >
                Explorar módulos
                <svg
                  className="ml-1 w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                  />
                </svg>
              </Link>
            </div>
          </AnimateOnScroll>

          <AnimateOnScroll animation="scale-in" delay={0.15}>
            <div className="bg-surface rounded-xl shadow-theme-md border border-bdr overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-bdr">
                <div className="flex items-center gap-2">
                  <span className="font-heading font-semibold text-txt text-sm">
                    Agenda
                  </span>
                  <span className="text-txt-3 text-xs">&mdash; Hoy</span>
                </div>
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-ok" />
                  <span className="w-2.5 h-2.5 rounded-full bg-warn" />
                  <span className="w-2.5 h-2.5 rounded-full bg-info" />
                </div>
              </div>

              <div className="divide-y divide-bdr-subtle">
                <div className="flex items-center gap-3 px-5 py-3">
                  <div className="w-1 h-8 rounded-full bg-brand shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-txt truncate">
                      María G.
                    </p>
                    <p className="text-xs text-txt-3">Limpieza dental</p>
                  </div>
                  <span className="text-xs text-txt-2 tabular-nums shrink-0">
                    09:00
                  </span>
                </div>

                <div className="flex items-center gap-3 px-5 py-3">
                  <div className="w-1 h-8 rounded-full bg-warn shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-txt truncate">
                      Carlos R.
                    </p>
                    <p className="text-xs text-txt-3">Revisión ortodoncia</p>
                  </div>
                  <span className="text-xs text-txt-2 tabular-nums shrink-0">
                    10:30
                  </span>
                </div>

                <div className="flex items-center gap-3 px-5 py-3">
                  <div className="w-1 h-8 rounded-full bg-info shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-txt truncate">
                      Ana L.
                    </p>
                    <p className="text-xs text-txt-3">Endodoncia molar 36</p>
                  </div>
                  <span className="text-xs text-txt-2 tabular-nums shrink-0">
                    12:00
                  </span>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-bdr bg-page">
                <p className="text-xs text-txt-3">
                  8 citas &middot; 3 confirmadas &middot; 2 pendientes
                </p>
              </div>
            </div>
          </AnimateOnScroll>
        </div>
      </div>
    </section>
  );
}
