import type { Metadata } from "next";
import { ConnectionStatus } from "@/features/status/connection-status";

export const metadata: Metadata = { title: "Status layanan" };

export default function StatusPage() {
  return (
    <section className="shell py-14 md:py-20">
      <div className="max-w-xl space-y-5">
        <h1 className="font-display text-4xl tracking-tight md:text-6xl">
          Status layanan
        </h1>
        <p className="text-support">
          Pemeriksaan koneksi web PIJAR ke API lokal.
        </p>
        <ConnectionStatus />
      </div>
    </section>
  );
}
