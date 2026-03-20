"use client";

import { useState } from "react";
import { PRODUCT_FEATURES } from "@/components/landing/landing-data";
import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";

function getFeatureIcon(icon: string) {
  const props = {
    width: 120,
    height: 120,
    viewBox: "0 0 120 120",
    fill: "none",
    stroke: "var(--primary)",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (icon) {
    case "calendar":
      return (
        <svg {...props}>
          <rect x="20" y="28" width="80" height="72" rx="8" />
          <line x1="20" y1="52" x2="100" y2="52" />
          <line x1="44" y1="28" x2="44" y2="16" />
          <line x1="76" y1="28" x2="76" y2="16" />
          <rect x="36" y="64" width="12" height="10" rx="2" />
          <rect x="54" y="64" width="12" height="10" rx="2" />
          <rect x="72" y="64" width="12" height="10" rx="2" />
          <rect x="36" y="82" width="12" height="10" rx="2" />
          <rect x="54" y="82" width="12" height="10" rx="2" />
        </svg>
      );
    case "users":
      return (
        <svg {...props}>
          <circle cx="48" cy="38" r="14" />
          <path d="M22 92c0-16 12-28 26-28s26 12 26 28" />
          <circle cx="82" cy="42" r="10" />
          <path d="M82 56c10 0 18 8 18 20" />
        </svg>
      );
    case "clipboard":
      return (
        <svg {...props}>
          <rect x="28" y="20" width="64" height="84" rx="8" />
          <rect x="44" y="12" width="32" height="16" rx="4" />
          <line x1="42" y1="52" x2="78" y2="52" />
          <line x1="42" y1="66" x2="72" y2="66" />
          <line x1="42" y1="80" x2="68" y2="80" />
          <circle cx="36" cy="52" r="2" fill="var(--primary)" />
          <circle cx="36" cy="66" r="2" fill="var(--primary)" />
          <circle cx="36" cy="80" r="2" fill="var(--primary)" />
        </svg>
      );
    case "document":
      return (
        <svg {...props}>
          <path d="M32 16h40l20 20v68a8 8 0 01-8 8H32a8 8 0 01-8-8V24a8 8 0 018-8z" />
          <polyline points="72,16 72,36 92,36" />
          <line x1="40" y1="56" x2="80" y2="56" />
          <line x1="40" y1="70" x2="76" y2="70" />
          <line x1="40" y1="84" x2="64" y2="84" />
        </svg>
      );
    case "cash":
      return (
        <svg {...props}>
          <rect x="12" y="32" width="96" height="56" rx="8" />
          <circle cx="60" cy="60" r="16" />
          <line x1="60" y1="48" x2="60" y2="72" />
          <path d="M52 54c0-4 4-6 8-6s8 2 8 6-4 4-8 6-8 2-8 6 4 6 8 6 8-2 8-6" />
          <circle cx="28" cy="60" r="4" />
          <circle cx="92" cy="60" r="4" />
        </svg>
      );
    case "chart":
      return (
        <svg {...props}>
          <polyline points="16,92 16,16" />
          <polyline points="16,92 104,92" />
          <rect x="28" y="56" width="14" height="36" rx="2" />
          <rect x="50" y="40" width="14" height="52" rx="2" />
          <rect x="72" y="28" width="14" height="64" rx="2" />
          <polyline points="28,48 56,32 78,20 98,14" strokeWidth={2.5} />
          <circle cx="98" cy="14" r="4" fill="var(--primary)" />
        </svg>
      );
    case "grid":
      return (
        <svg {...props}>
          <rect x="16" y="16" width="36" height="36" rx="8" />
          <rect x="68" y="16" width="36" height="36" rx="8" />
          <rect x="16" y="68" width="36" height="36" rx="8" />
          <rect x="68" y="68" width="36" height="36" rx="8" />
          <line x1="28" y1="34" x2="40" y2="34" />
          <line x1="34" y1="28" x2="34" y2="40" />
        </svg>
      );
    case "shield":
      return (
        <svg {...props}>
          <path d="M60 12L20 32v24c0 28 16 44 40 52 24-8 40-24 40-52V32L60 12z" />
          <polyline points="44,60 56,72 80,48" strokeWidth={3} />
        </svg>
      );
    case "pencil":
      return (
        <svg {...props}>
          <path d="M80 16l24 24-56 56H24V72L80 16z" />
          <line x1="68" y1="28" x2="92" y2="52" />
          <line x1="24" y1="96" x2="48" y2="96" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="60" cy="60" r="40" />
          <circle cx="60" cy="60" r="12" fill="var(--primary)" />
        </svg>
      );
  }
}

export function ProductFeatures() {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = PRODUCT_FEATURES[activeIndex];
  const total = PRODUCT_FEATURES.length.toString().padStart(2, "0");

  return (
    <section id="modulos" className="bg-surface py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <AnimateOnScroll animation="fade-up" className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-brand-soft-text font-semibold mb-4">
            Módulos
          </p>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-txt">
            Todo lo que necesitas en un solo lugar
          </h2>
        </AnimateOnScroll>

        {/* Two-column layout */}
        <div className="flex flex-col md:flex-row gap-8 md:gap-12">
          {/* Left: Accordion list */}
          <div className="md:w-2/5">
            {PRODUCT_FEATURES.map((feature, i) => {
              const isActive = i === activeIndex;
              return (
                <button
                  key={feature.number}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  className={`w-full text-left transition-all duration-200 ${
                    isActive
                      ? "border-b-2 border-brand py-5"
                      : "border-b border-bdr py-4 hover:bg-surface-hover"
                  }`}
                >
                  <div className="flex items-baseline gap-3">
                    <span
                      className={`text-sm font-mono ${
                        isActive
                          ? "text-brand font-bold"
                          : "text-txt-3"
                      }`}
                    >
                      {feature.number}
                    </span>
                    <span
                      className={
                        isActive
                          ? "font-heading text-lg font-semibold text-txt"
                          : "font-medium text-txt-2"
                      }
                    >
                      {feature.title}
                    </span>
                  </div>

                  <div
                    className="overflow-hidden transition-all duration-300"
                    style={{
                      maxHeight: isActive ? "200px" : "0px",
                      opacity: isActive ? 1 : 0,
                    }}
                  >
                    <p className="text-txt-2 text-sm mt-2 leading-relaxed pl-7">
                      {feature.description}
                    </p>
                    <div className="w-8 h-0.5 bg-brand mt-3 rounded ml-7" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Visual area */}
          <div className="md:w-3/5 flex items-start md:items-center">
            <div className="bg-page border border-bdr rounded-2xl p-8 md:p-12 w-full">
              <p className="text-txt-3 text-sm font-mono mb-8">
                {active.number} / {total}
              </p>

              <div
                key={activeIndex}
                className="flex flex-col items-center text-center transition-all duration-300"
                style={{
                  animation: "fade-in 0.3s ease-out",
                }}
              >
                <div className="mb-8">{getFeatureIcon(active.icon)}</div>
                <h3 className="font-heading text-2xl md:text-3xl font-bold text-txt">
                  {active.title}
                </h3>
                <p className="text-txt-2 text-base leading-relaxed mt-3 max-w-md">
                  {active.description}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
