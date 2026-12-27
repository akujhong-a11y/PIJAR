import { InvitationEntry } from "@/features/catalog/invitation-entry";
import { accountNavigation } from "@/services/auth-client";

export default async function InvitePage() {
  const { showSignIn } = await accountNavigation();
  return (
    <section className="shell max-w-2xl space-y-4 py-10">
      <h1 className="font-display text-4xl tracking-tight">Undangan acara</h1>
      <InvitationEntry guest={showSignIn} />
    </section>
  );
}
