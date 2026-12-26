import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { InvitationAcceptForm } from "@/components/auth-forms";

export const metadata: Metadata = {
  title: "Accept Team Invitation",
  robots: { index: false, follow: false },
};

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <AuthCard eyebrow="You’re invited" title="Join your care team" description="Create your secure EnCare account to accept this invitation.">
      <InvitationAcceptForm token={token} />
    </AuthCard>
  );
}
