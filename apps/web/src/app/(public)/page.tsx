import { ArrowDown, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/button";
import { accountNavigation } from "@/services/auth-client";

export default async function HomePage() {
  const { home, showSignIn } = await accountNavigation();
  const primary = showSignIn
    ? { href: "/login", label: "Masuk ke PIJAR" }
    : home !== "/"
      ? { href: home, label: "Buka portal akun" }
      : null;

  return (
    <>
      <section
        className="shell pt-9 pb-8 md:pt-13 md:pb-10"
        aria-labelledby="hero-title"
      >
        <div className="grid items-end gap-6 pb-7 editorial:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] editorial:gap-12 editorial:pb-9">
          <h1 id="hero-title" className="hero-title max-w-[15ch]">
            Foto acara,
            <br />
            <em>dalam satu tempat.</em>
          </h1>
          <div className="min-w-0 space-y-4 editorial:pb-1">
            <p className="max-w-md text-base leading-relaxed text-support md:text-lg">
              PIJAR membantu penyelenggara menata dokumentasi acara dan
              membagikan album kepada peserta yang diundang.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {primary && (
                <Button asChild>
                  <Link href={primary.href} prefetch={false}>
                    {primary.label} <ArrowRight size={16} aria-hidden />
                  </Link>
                </Button>
              )}
              <a
                href="#cara-kerja"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold underline underline-offset-4"
              >
                Cara kerja <ArrowDown size={14} aria-hidden />
              </a>
            </div>
          </div>
        </div>
        <figure>
          <div className="photo-frame aspect-[4/3] sm:aspect-video editorial:aspect-[2.6/1]">
            <Image
              src="/pijar-event.webp"
              alt="Meja panjang berlilin dan kursi rotan di taman sebelum acara dimulai"
              fill
              preload
              sizes="(min-width: 1512px) 1376px, calc(100vw - clamp(2rem, 9vw, 9rem))"
              className="object-[center_58%]"
            />
          </div>
          <figcaption className="mt-2.5 text-sm text-support">
            Ilustrasi suasana acara
          </figcaption>
        </figure>
      </section>
      <section
        id="cara-kerja"
        tabIndex={-1}
        className="shell scroll-mt-5 border-t border-border py-8 md:py-12"
        aria-labelledby="cara-kerja-title"
      >
        <h2
          id="cara-kerja-title"
          className="font-display text-page tracking-tight"
        >
          Dari acara ke album
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2 md:gap-10">
          <div className="border-t border-control pt-4">
            <h3 className="text-lg font-extrabold">Untuk penyelenggara</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-support marker:font-bold marker:text-accent-ink">
              <li>Buat acara dan susun album sesuai kebutuhan.</li>
              <li>Unggah foto atau impor dari Google Drive.</li>
              <li>
                Terbitkan acara, pilih foto yang boleh dilihat peserta, lalu
                bagikan undangan.
              </li>
            </ol>
          </div>
          <div className="border-t border-control pt-4">
            <h3 className="text-lg font-extrabold">Untuk peserta</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-support marker:font-bold marker:text-accent-ink">
              <li>Buka tautan atau QR dari penyelenggara.</li>
              <li>Masuk dengan akun Google dan terima undangan.</li>
              <li>
                Buka acara untuk melihat foto yang dibagikan kepada peserta.
              </li>
            </ol>
          </div>
        </div>
      </section>
      <section
        id="privasi"
        tabIndex={-1}
        className="scroll-mt-5 border-y border-border bg-paper"
        aria-labelledby="privasi-title"
      >
        <div className="shell grid gap-5 py-8 md:py-11 editorial:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] editorial:gap-12">
          <h2
            id="privasi-title"
            className="font-display text-page tracking-tight"
          >
            Privasi foto dan akun
          </h2>
          <div className="max-w-[64ch] space-y-3 text-support">
            <p>
              Foto disimpan secara privat. Peserta dapat melihat pratinjau foto
              yang dibagikan penyelenggara selama akses ke acara masih berlaku.
            </p>
            <p>
              Google memverifikasi akun saat Anda masuk. PIJAR menggunakan
              informasi akun untuk mengelola sesi, undangan, dan hak akses.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
