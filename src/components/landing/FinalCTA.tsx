import Link from "next/link";
import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";

export function FinalCTA() {
  return (
    <section className="bg-brand-soft py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <AnimateOnScroll animation="fade-up">
          <h2 className="font-heading text-3xl md:text-4xl font-bold text-txt italic">
            ¿Listo para modernizar tu clínica?
          </h2>
        </AnimateOnScroll>

        <AnimateOnScroll animation="fade-up" delay={0.1}>
          <p className="text-txt-2 text-lg mt-4">
            Crea tu cuenta en minutos. Sin tarjeta de crédito. Prueba gratis.
          </p>
        </AnimateOnScroll>

        <AnimateOnScroll animation="fade-up" delay={0.2}>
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
              href="mailto:contacto@molar.mx"
              className="inline-flex items-center justify-center border-2 border-brand text-brand hover:bg-brand-soft rounded-lg px-6 py-3.5 font-medium transition-colors"
            >
              Contactar ventas
            </Link>
          </div>
        </AnimateOnScroll>
      </div>
    </section>
  );
}
