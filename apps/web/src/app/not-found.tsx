import Link from "next/link";
import { Button } from "@/components/button";
import { PublicState } from "@/components/public-state";

export default function NotFound() {
  return (
    <PublicState
      title="Halaman tidak ditemukan"
      description="Periksa kembali alamat yang Anda buka. Jika yang Anda cari adalah album acara, buka tautan undangan dari penyelenggara."
    >
      <Button asChild>
        <Link href="/">Kembali ke beranda</Link>
      </Button>
    </PublicState>
  );
}
