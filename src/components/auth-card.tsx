import Link from "next/link";
import { brand } from "@/lib/brand";
import { MARKETING_SITE_URL } from "@/lib/seo";
import { EnCareLogo } from "@/components/encare-logo";

export function AuthCard({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F4F7F6] px-4 py-10">
      <div className="w-full max-w-md">
        {/* Logo */}
        <a href={MARKETING_SITE_URL} className="mb-7 flex items-center justify-center">
          <EnCareLogo variant="full" height={40} priority />
        </a>

        {/* Card */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-sm sm:p-9">
          <span className="inline-flex rounded-full bg-[#DCF6E8] px-3 py-0.5 text-xs font-semibold text-[#146C43]">
            {eyebrow}
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">{description}</p>
          <div className="mt-6">{children}</div>
        </section>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-slate-400">
          {brand.tagline} ·{" "}
          <Link href="/privacy" className="hover:text-[#237E78]">
            Privacy
          </Link>{" "}
          ·{" "}
          <Link href="/terms" className="hover:text-[#237E78]">
            Terms
          </Link>
        </p>
      </div>
    </main>
  );
}
