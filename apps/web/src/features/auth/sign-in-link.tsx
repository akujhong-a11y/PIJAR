"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { portals } from "@/lib/auth-contract";

const workspacePaths = new Set([
  "/profile",
  ...portals.map((portal) => "/" + portal),
]);

export function SignInLink() {
  if (workspacePaths.has(usePathname())) return null;
  return (
    <Link
      href="/login"
      className="inline-flex min-h-11 items-center text-sm font-bold underline-offset-4 hover:underline"
    >
      Masuk
    </Link>
  );
}
