"use client";

import { useState } from "react";
import { FAQ_ITEMS } from "@/components/landing/landing-data";
import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  function toggle(i: number) {
    setOpenIndex(openIndex === i ? null : i);
  }

  return (
    <section id="faq" className="bg-page py-20 md:py-28">
      <AnimateOnScroll
        animation="fade-up"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        {/* Section header */}
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-brand-soft-text font-semibold mb-4">
            Preguntas frecuentes
          </p>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-txt">
            ¿Tienes dudas?
          </h2>
        </div>

        {/* Accordion */}
        <div className="max-w-3xl mx-auto">
          {FAQ_ITEMS.map((item, i) => {
            const isOpen = openIndex === i;
            return (
              <div key={i}>
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  className="w-full py-5 flex items-center justify-between border-b border-bdr text-left gap-4"
                  aria-expanded={isOpen}
                >
                  <span className="font-medium text-txt text-base md:text-lg">
                    {item.question}
                  </span>
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    className={`shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <path
                      d="M5 7.5L10 12.5L15 7.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <div
                  className="overflow-hidden transition-all duration-300"
                  style={{
                    maxHeight: isOpen ? "200px" : "0px",
                    opacity: isOpen ? 1 : 0,
                    paddingTop: isOpen ? "1rem" : "0",
                    paddingBottom: isOpen ? "1rem" : "0",
                  }}
                >
                  <p className="text-txt-2 text-sm md:text-base leading-relaxed">
                    {item.answer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </AnimateOnScroll>
    </section>
  );
}
