import Link from "next/link";
import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";

export function Hero() {
  return (
    <section
      className="relative min-h-[90vh] flex items-center bg-surface overflow-hidden"
      style={{
        backgroundImage: `
          linear-gradient(30deg, transparent 49.5%, rgba(13,148,136,0.03) 49.5%, rgba(13,148,136,0.03) 50.5%, transparent 50.5%),
          linear-gradient(150deg, transparent 49.5%, rgba(13,148,136,0.03) 49.5%, rgba(13,148,136,0.03) 50.5%, transparent 50.5%),
          linear-gradient(90deg, transparent 49.5%, rgba(13,148,136,0.02) 49.5%, rgba(13,148,136,0.02) 50.5%, transparent 50.5%)
        `,
        backgroundSize: "60px 104px",
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 text-center">
        <AnimateOnScroll animation="fade-up">
          <span className="inline-block bg-brand-soft text-brand-soft-text px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest">
            Sistema de gestión dental
          </span>
        </AnimateOnScroll>

        <AnimateOnScroll animation="fade-up" delay={0.1}>
          <h1 className="font-heading text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-txt leading-tight mt-8">
            Gestiona tu clínica dental.
            <br />
            Sin complicaciones.
          </h1>
        </AnimateOnScroll>

        <AnimateOnScroll animation="fade-up" delay={0.2}>
          <p className="text-txt-2 text-lg md:text-xl max-w-2xl mx-auto mt-6">
            Agenda, pacientes, tratamientos, cobros y reportes. Todo en un solo
            lugar, diseñado para clínicas en México.
          </p>
        </AnimateOnScroll>

        <AnimateOnScroll animation="fade-up" delay={0.3}>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-10">
            <Link
              href="/signup"
              className="inline-flex items-center justify-center bg-brand hover:bg-brand-hover text-txt-inv rounded-lg px-6 py-3.5 font-medium transition-colors"
            >
              Crear cuenta gratis
              <svg
                className="ml-2 w-4 h-4"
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
            <Link
              href="#producto"
              className="inline-flex items-center justify-center border-2 border-brand text-brand hover:bg-brand-soft rounded-lg px-6 py-3.5 font-medium transition-colors"
            >
              Ver módulos
            </Link>
          </div>
        </AnimateOnScroll>

        <div className="mt-16 flex justify-center animate-fade-in animate-delay-4">
          <div className="animate-bounce">
            <svg
              className="w-6 h-6 text-txt-3"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
