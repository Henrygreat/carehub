import { InvitationForm } from "@/components/invitation-form";
import { UsersManagement } from "@/components/users-management";
import { assertPermission } from "@/lib/permissions";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function UsersSettingsPage() {
  const context = await resolveTenantContext();
  assertPermission(context.membership, "users:invite");
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700 dark:text-teal-400">Access</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Users &amp; access
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Invite trusted people, manage roles, and resend or revoke pending invitations.
        </p>
      </div>
      <InvitationForm />
      <UsersManagement currentUserId={context.userId} />
    </div>
  );
}
