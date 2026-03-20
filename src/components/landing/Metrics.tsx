import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";
import { METRICS } from "@/components/landing/landing-data";

export function Metrics() {
  return (
    <section className="bg-surface py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimateOnScroll animation="fade-up" className="text-center mb-14">
          <span className="text-xs uppercase tracking-widest text-brand-soft-text font-semibold">
            Resultados
          </span>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-txt mt-4">
            Diseñado para la operación diaria
          </h2>
        </AnimateOnScroll>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {METRICS.map((metric, i) => (
            <AnimateOnScroll key={metric.label} animation="fade-up" delay={i * 0.1}>
              <div className="bg-page border border-bdr rounded-xl p-8 text-center">
                <p className="font-heading text-4xl md:text-5xl font-bold text-brand">
                  {metric.value}
                </p>
                <p className="text-txt-2 text-sm mt-2">{metric.label}</p>
              </div>
            </AnimateOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
