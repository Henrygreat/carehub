import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { OrganisationInvitationAcceptForm } from "@/components/organisation-invitation-accept-form";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Set Up Your Organisation",
  robots: { index: false, follow: false },
};

export default async function OrganisationInvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <AuthCard
      eyebrow={`Welcome to ${brand.name}`}
      title="Set up your organisation"
      description="Create your administrator account to complete your organisation setup."
    >
      <OrganisationInvitationAcceptForm token={token} />
    </AuthCard>
  );
}
