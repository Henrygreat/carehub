import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  MapPin,
  Pill,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { auth } from "@/auth";
import { brand } from "@/lib/brand";
import { EnCareLogo } from "@/components/encare-logo";
import { buildFaqJsonLd, HOMEPAGE_FAQS, SEO_DEFAULTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: SEO_DEFAULTS.defaultTitle,
  description: SEO_DEFAULTS.shortDescription,
  alternates: { canonical: "/" },
};

const FEATURES = [
  {
    icon: CalendarRange,
    title: "Smart Staff Rota & 7-Day Matrix",
    description:
      "Schedule domiciliary visits on hourly staff swimlanes or a 7-day staff matrix with drag-and-drop, double-up 2-carer calls, continuity-ranked Smart Auto-Fill, and 1-click sick Cover Runs.",
    badge: "bg-[#DCF6E8] text-[#146C43]",
    accent: "border-emerald-200/80",
  },
  {
    icon: Pill,
    title: "Digital eMAR & Controlled Drugs",
    description:
      "Replace paper MAR charts with real-time medication administration rounds, PRN reason tracking, Controlled Drug second-carer witness verification, and missed-dose alerts.",
    badge: "bg-[#ECE6FE] text-[#5B21B6]",
    accent: "border-violet-200/80",
  },
  {
    icon: MapPin,
    title: "Live GPS Call Monitoring (ECM)",
    description:
      "Track carer arrivals, departures, and duration variances live against scheduled visit times with GPS verification and instant late or missed call visibility.",
    badge: "bg-[#DCF0FE] text-[#0C4A6E]",
    accent: "border-sky-200/80",
  },
  {
    icon: ClipboardCheck,
    title: "Care Plans & Safeguarding Body Maps",
    description:
      "Maintain person-centred care plans, task checklists, and structured incident reports with interactive injury body maps and CQC/RIDDOR notification flags.",
    badge: "bg-[#FDE2DD] text-[#9A3412]",
    accent: "border-rose-200/80",
  },
  {
    icon: Users,
    title: "Multi-Branch & Role-Based Access",
    description:
      "Manage multiple branches with clear permissions for Account Owners, Registered Care Managers, Care Coordinators, and Care Workers inside isolated UK GDPR workspaces.",
    badge: "bg-[#FEF3C7] text-[#92400E]",
    accent: "border-amber-200/80",
  },
  {
    icon: FileSpreadsheet,
    title: "CQC Inspection & Payroll Exports",
    description:
      "Export inspection-ready CSV packs for timesheets, care visits, medication administration records, incidents, and complete audit trails in a single click.",
    badge: "bg-teal-100 text-teal-800",
    accent: "border-teal-200/80",
  },
];

const ONBOARDING_STEPS = [
  {
    step: "01",
    title: "Register your care agency",
    body: "Submit your company details, CQC registration info (if applicable), and service types via our quick onboarding form.",
  },
  {
    step: "02",
    title: "Platform Admin verification",
    body: "Our team verifies your provider application and approves your isolated EnCare organisation workspace.",
  },
  {
    step: "03",
    title: "Configure branches & team roles",
    body: "Accept your secure owner invitation, add branches, invite managers, coordinators, and carers, and set contracted hours.",
  },
  {
    step: "04",
    title: "Roster, monitor & deliver care",
    body: "Launch live rota scheduling, digital eMAR, GPS call monitoring, and CQC-ready reporting from day one.",
  },
];

export default async function HomePage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/dashboard");
  }

  const faqJsonLd = buildFaqJsonLd();

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <EnCareLogo variant="full" height={34} priority />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="transition hover:text-[#1B8754]">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-[#1B8754]">
              How it works
            </a>
            <a href="#faq" className="transition hover:text-[#1B8754]">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-[#1B8754] sm:text-sm"
            >
              Sign in
            </Link>
            <Link
              href="/apply"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#146C43] sm:px-5 sm:text-sm"
            >
              Register organisation
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-br from-white via-[#F4F7F6] to-[#DCF6E8]/60">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCF6E8] px-3.5 py-1 text-xs font-semibold text-[#146C43]">
                  <Sparkles size={14} aria-hidden="true" />
                  Built for UK Domiciliary Care &amp; Supported Living Teams
                </span>

                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
                  UK Domiciliary Care Software for Rostering, eMAR &amp; CQC Compliance
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  {brand.name} brings smart staff swimlane &amp; weekly matrix rostering, digital
                  eMAR with Controlled Drug witness checks, live GPS call monitoring (ECM), and
                  inspection-ready CQC exports into one colourful, easy-to-use workspace.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/apply"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#1B8754] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#146C43]"
                  >
                    <Building2 size={17} aria-hidden="true" />
                    Register your care organisation
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
                  >
                    Sign in to workspace
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>

                <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-600">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#1B8754]" aria-hidden="true" />
                    CQC &amp; UK GDPR aligned
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#1B8754]" aria-hidden="true" />
                    Double-up (2-carer) visits &amp; 1-click Cover Runs
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#1B8754]" aria-hidden="true" />
                    Verified multi-branch onboarding
                  </li>
                </ul>
              </div>

              {/* Hero Right Visual Summary Cards */}
              <div className="grid grid-cols-2 gap-3.5 lg:col-span-5">
                <div className="rounded-3xl bg-[#3D6B68] p-5 text-white shadow-sm">
                  <CalendarRange size={22} className="text-emerald-200" aria-hidden="true" />
                  <p className="mt-4 text-2xl font-bold">Day &amp; Matrix</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/80">
                    Drag-and-drop staff swimlanes, open-shift auto-fill &amp; sick cover runs.
                  </p>
                </div>
                <div className="rounded-3xl bg-[#F18D68] p-5 text-slate-950 shadow-sm">
                  <Pill size={22} className="text-slate-900" aria-hidden="true" />
                  <p className="mt-4 text-2xl font-bold">Digital eMAR</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-900/80">
                    Controlled Drug witness verification, PRN logging &amp; round alerts.
                  </p>
                </div>
                <div className="rounded-3xl bg-[#F8C572] p-5 text-slate-950 shadow-sm">
                  <MapPin size={22} className="text-slate-900" aria-hidden="true" />
                  <p className="mt-4 text-2xl font-bold">Live GPS ECM</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-900/80">
                    Real-time check-in/out variance monitoring across every care visit.
                  </p>
                </div>
                <div className="rounded-3xl bg-[#7E84B8] p-5 text-white shadow-sm">
                  <ShieldCheck size={22} className="text-indigo-100" aria-hidden="true" />
                  <p className="mt-4 text-2xl font-bold">CQC Ready</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/85">
                    Body-map incidents, RIDDOR flags, immutable audit logs &amp; CSV packs.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1B8754]">
              All-in-One Care Operations
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything your domiciliary care team needs to deliver safer, calmer care
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Built for UK home care coordinators, registered managers, and frontline care workers
              on desktop and mobile.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description, badge, accent }) => (
              <article
                key={title}
                className={`rounded-3xl border ${accent} bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md`}
              >
                <span className={`grid size-11 place-items-center rounded-2xl ${badge}`}>
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How Provider Onboarding Works */}
        <section id="how-it-works" className="border-y border-slate-200/70 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-[#1B8754]">
                  Verified Onboarding
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Launch your care organisation in four straightforward steps
                </h2>
              </div>
              <Link
                href="/apply"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#DCF6E8] px-4 py-2 text-xs font-bold text-[#146C43] transition hover:bg-emerald-200/70"
              >
                Start application
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {ONBOARDING_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-3xl border border-slate-200/80 bg-[#F4F7F6]/70 p-5"
                >
                  <span className="inline-flex rounded-xl bg-white px-2.5 py-1 text-xs font-extrabold text-[#1B8754] shadow-2xs ring-1 ring-slate-200/70">
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section (matches FAQPage JSON-LD) */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1B8754]">
              Frequently Asked Questions
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Common questions from UK care providers
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {HOMEPAGE_FAQS.map((item) => (
              <details
                key={item.question}
                className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900">
                  <span>{item.question}</span>
                  <span className="text-lg font-normal text-slate-400 transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-r from-[#182F42] via-[#234C56] to-[#1B8754] p-8 text-white shadow-md sm:p-12">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Ready to modernise your home care operations?
                </h2>
                <p className="mt-2 text-sm text-white/80 sm:text-base">
                  Register your organisation for Platform Admin approval and start scheduling smarter
                  rotas, digital eMAR, and CQC-ready records.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/apply"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-bold text-[#146C43] shadow-sm transition hover:bg-emerald-50"
                >
                  Register your organisation
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Semantic Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <EnCareLogo variant="icon" height={28} />
            <span className="font-semibold text-slate-800">{brand.name}</span>
            <span>· UK Domiciliary Care Management Software</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 font-medium">
            <Link href="/apply" className="hover:text-[#1B8754]">
              Register organisation
            </Link>
            <Link href="/login" className="hover:text-[#1B8754]">
              Sign in
            </Link>
            <Link href="/privacy" className="hover:text-[#1B8754]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#1B8754]">
              Terms of Service
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
