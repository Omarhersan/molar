import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";
import { HOW_IT_WORKS } from "@/components/landing/landing-data";

export function HowItWorks() {
  return (
    <section className="bg-page py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimateOnScroll animation="fade-up" className="text-center mb-14">
          <span className="text-xs uppercase tracking-widest text-brand-soft-text font-semibold">
            Cómo funciona
          </span>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-txt mt-4">
            Tres pasos para digitalizar tu clínica
          </h2>
        </AnimateOnScroll>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
          <div className="hidden md:block absolute top-7 left-1/2 -translate-x-1/2 w-2/3 border-t-2 border-dashed border-bdr" />

          {HOW_IT_WORKS.map((item, i) => (
            <AnimateOnScroll key={item.step} animation="fade-up" delay={i * 0.15}>
              <div className="relative text-center">
                <div className="w-14 h-14 rounded-full bg-brand text-txt-inv font-heading text-xl font-bold flex items-center justify-center mx-auto relative z-10">
                  {item.step}
                </div>
                <h3 className="font-heading text-xl font-semibold text-txt mt-4">
                  {item.title}
                </h3>
                <p className="text-txt-2 text-sm mt-2 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </AnimateOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
