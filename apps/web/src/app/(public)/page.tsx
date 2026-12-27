import { ArrowRight } from "lucide-react";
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
    <div className="shell">
      <section
        className="hero editorial:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]"
        aria-labelledby="hero-title"
      >
        <div className="min-w-0">
          <h1 id="hero-title" className="hero-title">
            Temukan dirimu dalam setiap <em>momen.</em>
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-support md:mt-7 md:text-lg">
            Buka album acara yang dibagikan penyelenggara dan lihat kembali
            momen yang Anda hadiri.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 md:mt-8">
            {primary && (
              <Button asChild>
                <Link href={primary.href} prefetch={false}>
                  {primary.label} <ArrowRight size={16} aria-hidden />
                </Link>
              </Button>
            )}
          </div>
        </div>
        <figure>
          <div className="photo-frame aspect-[4/3]">
            <Image
              src="/pijar-event.webp"
              alt="Meja panjang berlilin dan kursi rotan di taman sebelum acara dimulai"
              fill
              preload
              sizes="(min-width: 1440px) 720px, (min-width: 864px) 51vw, 91vw"
            />
          </div>
          <figcaption className="mt-2.5 border-t border-border pt-2 text-sm text-support">
            Ilustrasi suasana acara
          </figcaption>
        </figure>
      </section>
      <section
        aria-label="Tujuan PIJAR"
        className="feature-strip editorial:grid-cols-2 editorial:[&>:last-child]:border-l editorial:[&>:last-child]:border-border editorial:[&>:last-child]:pl-8"
      >
        <div className="space-y-1">
          <h2 className="font-display text-2xl">Untuk peserta</h2>
          <p className="text-support">
            Buka tautan atau QR undangan dari penyelenggara untuk melihat album
            acara.
          </p>
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-2xl">Untuk penyelenggara</h2>
          <p className="text-support">
            Kelola album di satu tempat dan tentukan foto mana yang dapat
            dilihat peserta.
          </p>
        </div>
      </section>
    </div>
  );
}
