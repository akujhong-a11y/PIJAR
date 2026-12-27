import { ArrowRight, LockKeyhole } from "lucide-react";
import Link from "next/link";

export default function AccessDeniedPage() {
  return (
    <section className="shell py-10 md:py-20" aria-labelledby="access-title">
      <div className="mx-auto max-w-xl space-y-5 border-t-2 border-primary bg-paper p-5 sm:p-8 md:p-10">
        <LockKeyhole size={26} aria-hidden className="text-accent-ink" />
        <h1 id="access-title" className="workspace-title">
          Akses ditolak
        </h1>
        <p className="max-w-md text-support">
          Akun ini tidak memiliki izin untuk membuka area tersebut. Lihat area
          yang tersedia di profil Anda.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-bold">
          <Link
            href="/profile"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 underline"
          >
            Buka profil saya
            <ArrowRight size={16} aria-hidden />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center underline"
          >
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </section>
  );
}
