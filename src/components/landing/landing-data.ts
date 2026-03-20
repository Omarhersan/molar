export interface ProductFeature {
  number: string;
  title: string;
  description: string;
  icon: string;
}

export interface PricingTier {
  name: string;
  price: string;
  currency: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  ctaHref: string;
  highlighted: boolean;
  badge?: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export const NAV_LINKS = [
  { label: "Producto", href: "#producto" },
  { label: "Precios", href: "#precios" },
  { label: "FAQ", href: "#faq" },
] as const;

export const PRODUCT_FEATURES: ProductFeature[] = [
  {
    number: "01",
    title: "Agenda",
    description:
      "Calendario multi-doctor con columnas por profesional. Reagenda con un clic, detecta citas huérfanas y visualiza el día completo de tu clínica.",
    icon: "calendar",
  },
  {
    number: "02",
    title: "Pacientes",
    description:
      "Expediente digital completo: datos personales, antecedentes médicos, historial de tratamientos y saldo. Búsqueda instantánea por nombre o expediente.",
    icon: "users",
  },
  {
    number: "03",
    title: "Tratamientos",
    description:
      "Planes de tratamiento con etapas, seguimiento de avance y notas de evolución. Vincula presupuestos y pagos automáticamente.",
    icon: "clipboard",
  },
  {
    number: "04",
    title: "Presupuestos",
    description:
      "Crea presupuestos detallados con plan de pagos. Flujo de aprobación integrado y seguimiento de saldo pendiente por paciente.",
    icon: "document",
  },
  {
    number: "05",
    title: "Caja",
    description:
      "Registro de cobros y cargos en tiempo real. Cierre diario, pagos multi-concepto y waterfall automático sobre presupuestos activos.",
    icon: "cash",
  },
  {
    number: "06",
    title: "Reportes",
    description:
      "Reportes financieros y de producción: ingresos por período, transacciones consolidadas, producción por doctor. Exporta e imprime.",
    icon: "chart",
  },
  {
    number: "07",
    title: "Catálogo",
    description:
      "Define tus tratamientos con precios, categorías y colores. Configura una vez y úsalos en presupuestos, citas y reportes.",
    icon: "grid",
  },
  {
    number: "08",
    title: "Usuarios y Roles",
    description:
      "5 roles con permisos granulares: owner, admin, doctor, recepción y contador. Cada quien ve solo lo que necesita.",
    icon: "shield",
  },
  {
    number: "09",
    title: "Evoluciones",
    description:
      "Notas clínicas por visita con firma digital vía NIP. Historial completo de cada tratamiento, verificable y auditable.",
    icon: "pencil",
  },
];

export const METRICS = [
  { value: "9", label: "Módulos integrados" },
  { value: "5", label: "Roles configurables" },
  { value: "100%", label: "En la nube" },
  { value: "24/7", label: "Acceso desde cualquier lugar" },
] as const;

export const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Registra tu clínica",
    description:
      "Crea tu cuenta y configura tu catálogo de tratamientos en minutos.",
  },
  {
    step: "02",
    title: "Organiza tu equipo",
    description:
      "Invita doctores, recepcionistas y contadores con permisos por rol.",
  },
  {
    step: "03",
    title: "Empieza a gestionar",
    description:
      "Agenda citas, registra pacientes, cobra y genera reportes al instante.",
  },
] as const;

export const PRICING_TIERS: PricingTier[] = [
  {
    name: "Gratis",
    price: "$0",
    currency: "MXN",
    period: "",
    description: "Para probar Molar sin compromiso",
    features: [
      "Todas las funcionalidades",
      "Hasta 10 pacientes",
      "1 usuario",
      "Soporte por email",
    ],
    cta: "Crear cuenta gratis",
    ctaHref: "/signup",
    highlighted: false,
    badge: "Prueba 14 días",
  },
  {
    name: "Clínica",
    price: "$699",
    currency: "MXN",
    period: "/ mes",
    description: "Para clínicas independientes",
    features: [
      "Pacientes ilimitados",
      "Hasta 10 usuarios",
      "Agenda multi-doctor",
      "Presupuestos y cobros",
      "Reportes completos",
      "Catálogo personalizable",
      "Evoluciones con firma digital",
      "Soporte prioritario",
    ],
    cta: "Comenzar ahora",
    ctaHref: "/signup",
    highlighted: true,
    badge: "Popular",
  },
  {
    name: "Grupo",
    price: "Personalizado",
    currency: "",
    period: "",
    description: "Para cadenas y grupos dentales",
    features: [
      "Todo en Clínica",
      "Multi-sucursal",
      "Usuarios ilimitados",
      "Reportes consolidados",
      "API e integraciones",
      "Soporte dedicado",
      "SLA garantizado",
      "Onboarding personalizado",
    ],
    cta: "Contactar ventas",
    ctaHref: "mailto:contacto@molar.mx",
    highlighted: false,
  },
];

export const ANNUAL_DISCOUNT = 20;

export const FAQ_ITEMS: FAQItem[] = [
  {
    question: "¿Necesito instalar algo?",
    answer:
      "No. Molar es 100% web — funciona desde cualquier navegador moderno en computadora, tablet o celular. No necesitas descargar ni instalar nada.",
  },
  {
    question: "¿Funciona en celular?",
    answer:
      "Sí. Molar es responsive — los doctores pueden revisar su agenda y notas clínicas desde el celular. La recepción trabaja mejor en desktop, pero todo funciona en cualquier pantalla.",
  },
  {
    question: "¿Mis datos están seguros?",
    answer:
      "Tu información se almacena con cifrado en tránsito y en reposo. Usamos infraestructura de nivel empresarial con backups automáticos y aislamiento total entre clínicas.",
  },
  {
    question: "¿Qué roles puedo configurar?",
    answer:
      "Molar incluye 5 roles: owner (dueño), administrador, doctor, recepción y contador. Cada rol tiene permisos específicos — recepción no ve reportes financieros, los doctores no acceden a caja, etc.",
  },
  {
    question: "¿Puedo cancelar en cualquier momento?",
    answer:
      "Sí. No hay contratos de permanencia. Puedes cancelar tu plan cuando quieras y tus datos se conservan por 90 días.",
  },
];
