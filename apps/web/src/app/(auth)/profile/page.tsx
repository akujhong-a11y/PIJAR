import type { Metadata } from "next";
import { PortalPage } from "@/features/auth/portal-page";

export const metadata: Metadata = { title: "Profil saya" };

export default function ProfilePage() {
  return <PortalPage />;
}
