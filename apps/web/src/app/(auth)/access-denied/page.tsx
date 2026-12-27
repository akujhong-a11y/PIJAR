import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/button";
import { PublicState } from "@/components/public-state";

export default function AccessDeniedPage() {
  return (
    <PublicState
      title="Akses ditolak"
      description="Akun ini belum memiliki izin untuk membuka halaman tersebut. Lihat area yang tersedia untuk akun Anda di profil."
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild>
          <Link href="/profile" prefetch={false}>
            Buka profil saya <ArrowRight size={16} aria-hidden />
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </PublicState>
  );
}
