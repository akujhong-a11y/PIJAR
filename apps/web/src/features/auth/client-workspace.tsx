import { ArrowRight, Images } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Profile } from "@/lib/auth-contract";
import { AccountMenu } from "./account-menu";

export function ClientWorkspace({ profile }: { profile: Profile }) {
  return (
    <div className="shell pb-12">
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-border py-1.5">
        <nav aria-label="Navigasi peserta">
          <ul className="flex flex-wrap items-center gap-x-3 sm:gap-x-5">
            <li>
              <Link
                href="/client"
                aria-current="page"
                className="inline-flex min-h-11 items-center text-sm font-extrabold underline decoration-accent-ink underline-offset-4"
              >
                Beranda
              </Link>
            </li>
            <li>
              <a
                href="#akses-saya"
                className="inline-flex min-h-11 items-center text-sm font-bold underline-offset-4 hover:underline"
              >
                Akses saya
              </a>
            </li>
          </ul>
        </nav>
        <AccountMenu name={profile.display_name} />
      </div>
      <div className="grid items-center gap-5 py-6 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] md:gap-9 md:py-8 lg:gap-12">
        <header className="min-w-0 space-y-2">
          <p className="text-sm font-bold text-accent-ink">CLIENT · Peserta</p>
          <h1 className="font-display text-3xl leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            Area peserta
          </h1>
          <p className="text-sm text-support [overflow-wrap:anywhere] sm:text-base">
            Selamat datang, {profile.display_name}.
          </p>
        </header>
        <figure className="min-w-0">
          <div className="relative aspect-[2.25/1] overflow-hidden bg-paper">
            <Image
              src="/pijar-event.webp"
              alt="Meja dan kursi rotan di taman sebelum acara dimulai"
              fill
              preload
              sizes="(min-width: 1510px) 866px, (min-width: 768px) 60vw, 91vw"
              className="object-cover object-[center_58%]"
            />
          </div>
          <figcaption className="pt-1.5 text-xs text-support">
            Ilustrasi suasana acara
          </figcaption>
        </figure>
      </div>
      <section
        id="akses-saya"
        aria-labelledby="client-access-title"
        tabIndex={-1}
        className="workspace-section grid gap-4 border-y border-border bg-paper px-4 py-5 sm:px-6 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] md:gap-9"
      >
        <h2
          id="client-access-title"
          className="font-display text-2xl leading-tight"
        >
          Akses saya
        </h2>
        <div className="flex min-w-0 items-start gap-3">
          <Images
            size={21}
            className="mt-0.5 shrink-0 text-accent-ink"
            aria-hidden
          />
          <div>
            <h3 className="font-extrabold">Dokumentasi acara belum tersedia</h3>
            <p className="mt-1 text-sm text-support">
              Akun Anda sudah memiliki akses peserta. Rincian akses tersedia
              pada profil.
            </p>
            <Link
              href="/client/events"
              prefetch={false}
              className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-bold underline underline-offset-4"
            >
              Lihat acara saya <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
