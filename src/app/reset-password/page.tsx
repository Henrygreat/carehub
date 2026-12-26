import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { ResetPasswordClient } from "@/components/reset-password-client";

export const metadata: Metadata = {
  title: "Choose a New Password",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthCard eyebrow="Account recovery" title="Choose a new password" description="Set a new password to securely access your workspace.">
      <ResetPasswordClient />
    </AuthCard>
  );
}
