import type { Metadata } from "next";
import { PublicState } from "@/components/public-state";
import { ConnectionStatus } from "@/features/status/connection-status";

export const metadata: Metadata = { title: "Status layanan" };

export default function StatusPage() {
  return (
    <PublicState
      title="Status layanan"
      description="Periksa apakah situs dapat terhubung ke layanan PIJAR. Hasil di bawah diperbarui saat Anda membuka halaman ini atau memilih Periksa ulang."
    >
      <ConnectionStatus />
    </PublicState>
  );
}
