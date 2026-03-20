"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimateOnScroll } from "@/components/landing/AnimateOnScroll";
import {
  PRICING_TIERS,
  ANNUAL_DISCOUNT,
  type PricingTier,
} from "@/components/landing/landing-data";

function computeAnnualPrice(price: string): string | null {
  const match = price.match(/^\$(\d[\d,]*)/);
  if (!match) return null;
  const numeric = Number(match[1].replace(/,/g, ""));
  if (numeric === 0) return null;
  const discounted = Math.round(numeric * (1 - ANNUAL_DISCOUNT / 100));
  return `$${discounted.toLocaleString("en-US")}`;
}

function CheckIcon() {
  return (
    <svg
      className="w-4 h-4 text-brand flex-shrink-0 mt-0.5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function PricingCard({
  tier,
  isAnnual,
}: {
  tier: PricingTier;
  isAnnual: boolean;
}) {
  const annualPrice = computeAnnualPrice(tier.price);
  const showDiscount = isAnnual && annualPrice && tier.period;
  const isMailto = tier.ctaHref.startsWith("mailto:");

  return (
    <div
      className={`bg-surface rounded-2xl p-8 flex flex-col ${
        tier.highlighted
          ? "border-brand border-2 relative"
          : "border border-bdr"
      }`}
    >
      {tier.highlighted && tier.badge && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand text-txt-inv text-xs px-3 py-1 rounded-full font-medium">
          {tier.badge}
        </span>
      )}

      <h3 className="font-heading text-xl font-semibold text-txt">
        {tier.name}
      </h3>

      <div className="mt-4">
        {showDiscount ? (
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-4xl md:text-5xl font-bold text-txt">
              {annualPrice}
            </span>
            {tier.currency && (
              <span className="text-txt-2 text-sm">{tier.currency}</span>
            )}
            <span className="text-txt-3 text-sm line-through">
              {tier.price}
            </span>
            <span className="text-txt-2 text-sm">{tier.period}</span>
          </div>
        ) : (
          <div className="flex items-baseline gap-1">
            <span className="font-heading text-4xl md:text-5xl font-bold text-txt">
              {tier.price}
            </span>
            {tier.currency && (
              <span className="text-txt-2 text-sm ml-1">{tier.currency}</span>
            )}
            {tier.period && (
              <span className="text-txt-2 text-sm">{tier.period}</span>
            )}
          </div>
        )}
      </div>

      {!tier.highlighted && tier.badge && (
        <span className="bg-brand-soft text-brand-soft-text text-xs px-3 py-1 rounded-full font-medium mt-2 inline-block">
          {tier.badge}
        </span>
      )}

      <p className="text-txt-2 text-sm mt-4">{tier.description}</p>

      <div className="border-t border-bdr my-6" />

      <ul className="space-y-0">
        {tier.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 py-1.5">
            <CheckIcon />
            <span className="text-txt-2 text-sm">{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        {isMailto ? (
          <a
            href={tier.ctaHref}
            className={`block w-full text-center rounded-lg px-6 py-3 font-medium transition-colors ${
              tier.highlighted
                ? "bg-brand hover:bg-brand-hover text-txt-inv"
                : "border-2 border-brand text-brand hover:bg-brand-soft"
            }`}
          >
            {tier.cta}
          </a>
        ) : (
          <Link
            href={tier.ctaHref}
            className={`block w-full text-center rounded-lg px-6 py-3 font-medium transition-colors ${
              tier.highlighted
                ? "bg-brand hover:bg-brand-hover text-txt-inv"
                : "border-2 border-brand text-brand hover:bg-brand-soft"
            }`}
          >
            {tier.cta}
          </Link>
        )}
      </div>
    </div>
  );
}

export function Pricing() {
  const [isAnnual, setIsAnnual] = useState(false);

  return (
    <section id="precios" className="bg-surface py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimateOnScroll animation="fade-up" className="text-center">
          <span className="text-xs uppercase tracking-widest text-brand-soft-text font-semibold">
            Planes y precios
          </span>
          <h2 className="font-heading text-3xl md:text-5xl font-bold text-txt mt-4">
            Elige el plan ideal para tu clínica
          </h2>
          <p className="text-txt-2 text-lg mt-4 max-w-2xl mx-auto">
            Sin contratos de permanencia. Cambia o cancela cuando quieras.
          </p>
        </AnimateOnScroll>

        <AnimateOnScroll animation="fade-up" delay={0.1}>
          <div className="flex items-center justify-center gap-3 mt-10">
            <span
              className={`text-sm font-medium transition-colors ${
                !isAnnual ? "text-txt" : "text-txt-3"
              }`}
            >
              Mensual
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={isAnnual}
              onClick={() => setIsAnnual(!isAnnual)}
              className={`relative w-14 h-7 rounded-full transition-colors ${
                isAnnual ? "bg-brand" : "bg-bdr"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-surface shadow-sm transition-transform ${
                  isAnnual ? "translate-x-7" : "translate-x-0"
                }`}
              />
            </button>

            <span
              className={`text-sm font-medium transition-colors ${
                isAnnual ? "text-txt" : "text-txt-3"
              }`}
            >
              Anual
            </span>

            <span className="bg-brand-soft text-brand-soft-text text-xs px-2 py-0.5 rounded-full font-semibold">
              -{ANNUAL_DISCOUNT}%
            </span>
          </div>

          {isAnnual && (
            <p className="text-txt-3 text-sm text-center mt-2">
              Ahorra {ANNUAL_DISCOUNT}% pagando anual
            </p>
          )}
        </AnimateOnScroll>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mt-12 max-w-5xl mx-auto">
          {PRICING_TIERS.map((tier, i) => (
            <AnimateOnScroll key={tier.name} animation="fade-up" delay={i * 0.1}>
              <PricingCard tier={tier} isAnnual={isAnnual} />
            </AnimateOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
