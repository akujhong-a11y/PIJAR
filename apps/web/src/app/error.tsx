"use client";

import Link from "next/link";
import { Button } from "@/components/button";
import { PublicState } from "@/components/public-state";

export default function RouteError({ reset }: { reset: () => void }) {
  return (
    <PublicState
      title="Halaman gagal dimuat"
      description="Coba muat ulang bagian ini. Jika masih gagal, periksa status layanan PIJAR."
    >
      <div className="flex flex-wrap gap-2">
        <Button onClick={reset}>Coba lagi</Button>
        <Button variant="secondary" asChild>
          <Link href="/status">Periksa status layanan</Link>
        </Button>
      </div>
    </PublicState>
  );
}
