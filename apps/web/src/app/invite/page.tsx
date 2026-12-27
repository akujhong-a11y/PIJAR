import type { Metadata } from "next";
import { PublicState } from "@/components/public-state";
import { InvitationEntry } from "@/features/catalog/invitation-entry";
import { accountNavigation } from "@/services/auth-client";

export const metadata: Metadata = { title: "Undangan acara" };

export default async function InvitePage() {
  const { showSignIn } = await accountNavigation();
  return (
    <PublicState
      title="Undangan acara"
      description="Terima undangan dari penyelenggara untuk melihat foto yang dibagikan dalam acara."
    >
      <InvitationEntry guest={showSignIn} />
    </PublicState>
  );
}
