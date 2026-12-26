import { brand } from "@/lib/brand";

const FALLBACK_SITE_URL = "https://app.myencare.com";

export function getSiteUrl(): string {
  const raw = process.env.APP_URL || process.env.NEXTAUTH_URL || FALLBACK_SITE_URL;
  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export const SEO_DEFAULTS = {
  siteName: brand.name,
  defaultTitle: "EnCare — UK Domiciliary Care, Rota, eMAR & CQC Software",
  shortDescription:
    "Modern UK domiciliary care management software for smart staff rostering, digital eMAR, live GPS call monitoring (ECM), care plans, and CQC compliance.",
  keywords: [
    "domiciliary care software UK",
    "home care management software",
    "CQC compliant care software",
    "care rostering software UK",
    "domiciliary care rota system",
    "eMAR electronic medication administration record",
    "electronic call monitoring ECM",
    "care agency software UK",
    "double up care visit scheduling",
    "UK home care app",
    "EnCare",
  ],
};

export const HOMEPAGE_FAQS = [
  {
    question: "Is EnCare built for UK CQC-regulated domiciliary care providers?",
    answer:
      "Yes. EnCare is designed specifically for UK home care and supported living agencies, with CQC-aligned care plans, digital eMAR with Controlled Drug witness verification, safeguarding incident body maps with RIDDOR/CQC flags, and 1-click audit and inspection CSV exports.",
  },
  {
    question: "How does EnCare handle staff rostering and last-minute carer sickness?",
    answer:
      "Coordinators can schedule via an hourly Day Swimlane view or a 7-day Staff × Week Matrix with drag-and-drop, double-up 2-carer visits, continuity-ranked Smart Auto-Fill suggestions, and 1-click Cover Runs to move an absent carer's scheduled visits into Open Shifts.",
  },
  {
    question: "Does EnCare include digital eMAR and Electronic Call Monitoring (ECM)?",
    answer:
      "Yes. Care workers can log visit start/end times with GPS verification, view arrival and duration variances on the Live Monitoring board, complete visit tasks, and record medication rounds including Controlled Drug witness sign-off.",
  },
  {
    question: "How does a care company register on EnCare?",
    answer:
      "Care providers submit a short application via the Register Your Organisation page. Our Platform Admin team verifies the provider and approves the application, sending a secure setup invitation to launch your isolated multi-branch workspace.",
  },
  {
    question: "How is client and staff data protected under UK GDPR?",
    answer:
      "Every organisation operates in an isolated multi-tenant workspace with strict role-based access control (Account Owner, Care Manager, Care Coordinator, Care Worker), encrypted transport, hashed passwords, and immutable audit logs.",
  },
] as const;

export function buildOrganizationJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: brand.name,
    url: siteUrl,
    logo: `${siteUrl}/icon-512.png`,
    description: SEO_DEFAULTS.shortDescription,
    areaServed: {
      "@type": "Country",
      name: "United Kingdom",
    },
  };
}

export function buildSoftwareApplicationJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: brand.name,
    applicationCategory: "HealthApplication",
    applicationSubCategory: "Domiciliary Care Management & Rostering Software",
    operatingSystem: "Web, iOS, Android",
    url: siteUrl,
    description: SEO_DEFAULTS.shortDescription,
    featureList: [
      "Staff Swimlane & 7-Day Weekly Matrix Rota",
      "Smart Carer Matching & 1-Click Sick Cover Runs",
      "Double-Up (2-Carer) Visit Scheduling",
      "Digital eMAR with Controlled Drug Witness Verification",
      "GPS Electronic Call Monitoring (ECM) & Live Variance Alerts",
      "CQC Inspection, Timesheet & Audit Trail CSV Exports",
      "Multi-Branch Organisation Management",
    ],
    publisher: {
      "@type": "Organization",
      name: brand.name,
      url: siteUrl,
    },
  };
}

export function buildWebsiteJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: brand.name,
    url: siteUrl,
    inLanguage: "en-GB",
  };
}

export function buildFaqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOMEPAGE_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
