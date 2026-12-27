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
    "Fondasi PIJAR, platform dokumentasi acara dengan akses terkontrol.",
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
          <div className="shell flex min-h-16 items-center justify-between gap-3 md:min-h-18 md:gap-4">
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
            <nav
              aria-label="Navigasi utama"
              className="flex items-center gap-3 md:gap-5"
            >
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
          <div className="shell py-5 text-sm text-support">
            PIJAR · Dokumentasi acara
          </div>
        </footer>
      </body>
    </html>
  );
}
