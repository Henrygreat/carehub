import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `Privacy notice and UK GDPR data protection commitments for ${brand.name}.`,
};

export default function PrivacyPage() {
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
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCF6E8] px-3 py-1 text-xs font-semibold text-[#146C43]">
            <ShieldCheck size={14} /> UK GDPR &amp; Care Data Protection
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            Last updated: December 2026
          </p>

          <div className="mt-6 space-y-5 text-sm leading-6 text-slate-600">
            <section>
              <h2 className="text-base font-bold text-slate-900">1. Who we are</h2>
              <p className="mt-1">
                {brand.name} provides multi-tenant domiciliary care rostering, eMAR, electronic
                call monitoring, and CQC compliance tooling for registered care providers in the
                United Kingdom. Each care organisation acts as Data Controller for its service
                users and staff records, while {brand.name} acts as Data Processor.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">2. Information we collect</h2>
              <p className="mt-1">
                When an organisation applies to join {brand.name}, we collect company details,
                CQC registration numbers, primary administrator contact details, and care service
                categories to verify eligibility and provision an isolated tenant workspace.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">3. Security &amp; tenant isolation</h2>
              <p className="mt-1">
                All data is strictly isolated per organisation in encrypted PostgreSQL storage,
                protected by role-based access controls, audit logging, and TLS encryption in
                transit. Access to client care plans, medication records, and incident reports is
                restricted to authorised staff assigned to care delivery.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">4. Your rights</h2>
              <p className="mt-1">
                Under the UK GDPR and Data Protection Act 2018, individuals have rights of access,
                rectification, erasure, restriction, and portability. Please contact your
                organisation&apos;s Registered Manager or our platform support team for any data
                requests.
              </p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
