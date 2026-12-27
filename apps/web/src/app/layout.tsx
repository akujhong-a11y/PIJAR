import "@fontsource-variable/manrope";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@/styles/globals.css";
import { Aperture } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { accountNavigation } from "@/services/auth-client";

export const metadata: Metadata = {
  title: {
    default: "PIJAR — Temukan dirimu dalam setiap momen",
    template: "%s | PIJAR",
  },
  description:
    "Kelola album dokumentasi acara dan bagikan foto kepada peserta yang diundang.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { home, showSignIn } = await accountNavigation();

  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col">
        <a href="#content" className="skip-link">
          Lompat ke konten
        </a>
        <header className="border-b border-border">
          <div className="shell site-header">
            <Link
              href={home}
              prefetch={false}
              className="brand"
              aria-label={
                home === "/" ? "PIJAR, beranda" : "PIJAR, portal akun"
              }
            >
              <Aperture
                size={25}
                strokeWidth={1.55}
                className="text-accent-ink"
                aria-hidden
              />{" "}
              PIJAR
            </Link>
            <nav aria-label="Navigasi utama" className="site-nav">
              <Link
                href="/status"
                className="inline-flex min-h-11 items-center text-sm font-bold underline-offset-4 hover:underline"
              >
                Status layanan
              </Link>
              {showSignIn && (
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center text-sm font-bold underline-offset-4 hover:underline"
                >
                  Masuk
                </Link>
              )}
            </nav>
          </div>
        </header>
        <main id="content" tabIndex={-1} className="grow">
          {children}
        </main>
        <footer className="border-t border-border">
          <div className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 text-sm text-support md:py-5">
            <p>
              <strong className="font-extrabold tracking-widest text-primary">
                PIJAR
              </strong>
              <span className="mx-2" aria-hidden>
                ·
              </span>
              Dokumentasi acara
            </p>
            <nav
              aria-label="Informasi PIJAR"
              className="flex flex-wrap gap-x-4 gap-y-1"
            >
              <Link
                href="/#privasi"
                prefetch={false}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Privasi foto dan akun
              </Link>
              <Link
                href="/status"
                prefetch={false}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Status layanan
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
