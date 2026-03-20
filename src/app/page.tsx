import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DEFAULT_REDIRECT } from "@/config/permissions";

import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { FeatureShowcase } from "@/components/landing/FeatureShowcase";
import { Metrics } from "@/components/landing/Metrics";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { ProductFeatures } from "@/components/landing/ProductFeatures";
import { Pricing } from "@/components/landing/Pricing";
import { FAQ } from "@/components/landing/FAQ";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { Footer } from "@/components/landing/Footer";

export const metadata: Metadata = {
  title: "Molar | Sistema de Gestión Clínica Dental",
  description:
    "Gestiona tu clínica dental sin complicaciones. Agenda, pacientes, tratamientos, cobros y reportes en un solo lugar. Diseñado para clínicas en México.",
  openGraph: {
    title: "Molar | Sistema de Gestión Clínica Dental",
    description:
      "Agenda, pacientes, tratamientos, cobros y reportes. Todo en un solo lugar, diseñado para clínicas en México.",
    type: "website",
    locale: "es_MX",
  },
};

export default async function Home() {
  const session = await getSession();
  if (session) {
    redirect(DEFAULT_REDIRECT[session.role] || "/agenda");
  }

  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <FeatureShowcase />
        <Metrics />
        <HowItWorks />
        <ProductFeatures />
        <Pricing />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
