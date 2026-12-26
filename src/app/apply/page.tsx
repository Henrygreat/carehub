import { Metadata } from "next";
import Link from "next/link";
import { Building2, ShieldCheck } from "lucide-react";
import { ApplicationForm } from "@/components/application-form";
import { EnCareLogo } from "@/components/encare-logo";
import { brand } from "@/lib/brand";
import { MARKETING_SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Register Your Care Organisation",
  description:
    "Apply to join EnCare — the CQC-ready UK domiciliary care management platform for smart staff rostering, digital eMAR, and live GPS call monitoring.",
  alternates: { canonical: "/apply" },
  openGraph: {
    title: "Register Your Care Organisation | EnCare",
    description:
      "Apply to onboard your UK home care agency onto EnCare with smart rostering, eMAR, and CQC compliance exports.",
    url: "/apply",
  },
};

export default function ApplyPage() {
  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <a href={MARKETING_SITE_URL} className="flex items-center">
            <EnCareLogo variant="full" height={34} priority />
          </a>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-[#1B8754]"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-7">
          <div className="flex items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#DCF6E8] text-[#146C43]">
              <Building2 size={24} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCF0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#0C4A6E]">
                <ShieldCheck size={12} /> Verified provider onboarding
              </span>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Register your care organisation
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                Submit your details for Platform Admin review and approval.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-8">
          <div className="mb-6 rounded-2xl border border-emerald-200/80 bg-[#DCF6E8]/60 p-4">
            <h2 className="text-sm font-bold text-[#065F46]">How approval works</h2>
            <ol className="mt-2 grid gap-2 text-xs text-[#065F46]/90 sm:grid-cols-2">
              <li className="rounded-xl bg-white/80 px-3 py-2 font-medium">
                1. Submit your care agency details below
              </li>
              <li className="rounded-xl bg-white/80 px-3 py-2 font-medium">
                2. Platform Admin verifies &amp; approves your application
              </li>
              <li className="rounded-xl bg-white/80 px-3 py-2 font-medium">
                3. Receive your secure admin invitation email
              </li>
              <li className="rounded-xl bg-white/80 px-3 py-2 font-medium">
                4. Complete setup wizard &amp; start rostering care
              </li>
            </ol>
          </div>

          <ApplicationForm />
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#1B8754] hover:text-[#146C43]">
            Sign in here
          </Link>
        </p>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-8">
        <div className="mx-auto max-w-4xl px-5 text-center text-sm text-slate-500">
          <p>
            {brand.name} · {brand.tagline}
          </p>
          <p className="mt-2">
            <Link href="/privacy" className="hover:text-[#1B8754]">
              Privacy Policy
            </Link>
            {" · "}
            <Link href="/terms" className="hover:text-[#1B8754]">
              Terms of Service
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
