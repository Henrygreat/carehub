import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Platform Terms of Service for ${brand.name} care provider organisations.`,
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/login" className="flex items-center gap-2.5">
            <span
              className="grid size-9 place-items-center rounded-xl text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg, #1B8754, #237E78)" }}
            >
              E
            </span>
            <span className="text-sm font-bold text-slate-900">{brand.name}</span>
          </Link>
          <Link
            href="/apply"
            className="text-xs font-semibold text-[#1B8754] hover:underline"
          >
            Register organisation
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <article className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCF0FE] px-3 py-1 text-xs font-semibold text-[#0C4A6E]">
            <FileText size={14} /> Platform Agreement
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Terms of Service
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            Last updated: December 2026
          </p>

          <div className="mt-6 space-y-5 text-sm leading-6 text-slate-600">
            <section>
              <h2 className="text-base font-bold text-slate-900">1. Organisation onboarding &amp; approval</h2>
              <p className="mt-1">
                Access to {brand.name} is granted to verified care providers following Platform
                Admin review and approval. Organisations must provide accurate company, contact,
                and regulatory registration details during application.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">2. Authorised use &amp; account security</h2>
              <p className="mt-1">
                Organisation administrators are responsible for managing staff invitations,
                assigning appropriate role permissions, and promptly deactivating accounts when
                staff leave employment. Credentials must never be shared between individuals.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">3. Clinical &amp; regulatory responsibility</h2>
              <p className="mt-1">
                {brand.name} provides software tools to support care delivery, eMAR logging, and
                incident reporting. Clinical governance, statutory notifications (including CQC
                and RIDDOR), and safeguarding duties remain the responsibility of the registered
                care provider.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">4. Service availability</h2>
              <p className="mt-1">
                We strive to maintain high availability and auditability of all care records.
                Organisations may export their visit, eMAR, incident, and audit trail records at
                any time from the Reports &amp; Exports centre.
              </p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
