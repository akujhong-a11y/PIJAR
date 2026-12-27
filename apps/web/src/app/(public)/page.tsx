import {
  ArrowRight,
  ArrowUpRight,
  GalleryHorizontalEnd,
  ShieldCheck,
} from "lucide-react";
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
      <section className="hero" aria-labelledby="hero-title">
        <div className="min-w-0">
          <h1 id="hero-title" className="hero-title">
            Temukan dirimu dalam setiap <em>momen.</em>
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-support md:mt-7 md:text-lg">
            PIJAR sedang dibangun untuk membantu peserta menemukan foto mereka
            dalam koleksi acara yang diizinkan.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 md:mt-8">
            {primary && (
              <Button asChild>
                <Link href={primary.href} prefetch={false}>
                  {primary.label} <ArrowRight size={16} aria-hidden />
                </Link>
              </Button>
            )}
            <Link
              href="/status"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-bold underline decoration-border underline-offset-5 hover:decoration-accent-ink"
            >
              Lihat status layanan <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
        <figure>
          <div className="photo-frame">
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
      <section aria-label="Tujuan PIJAR" className="feature-strip">
        <div className="flex gap-4">
          <GalleryHorizontalEnd
            className="mt-0.5 shrink-0 text-accent-ink"
            aria-hidden
          />
          <div>
            <h2 className="font-display text-2xl">Dokumentasi acara</h2>
            <p className="text-support">
              Ruang untuk menyimpan dan berbagi foto dari satu acara.
            </p>
          </div>
        </div>
        <div className="flex gap-4">
          <ShieldCheck
            className="mt-0.5 shrink-0 text-accent-ink"
            aria-hidden
          />
          <div>
            <h2 className="font-display text-2xl">Akses berdasarkan izin</h2>
            <p className="text-support">
              Akses foto dirancang mengikuti izin dari penyelenggara.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
