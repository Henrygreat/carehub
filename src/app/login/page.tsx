import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to your EnCare UK domiciliary care workspace to manage staff rotas, eMAR rounds, live GPS call monitoring, and CQC records.",
  alternates: { canonical: "/login" },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthCard eyebrow="Welcome back" title="Sign in to your workspace" description="Your team, thoughtfully organised.">
      <LoginForm error={params.error} />
    </AuthCard>
  );
}
