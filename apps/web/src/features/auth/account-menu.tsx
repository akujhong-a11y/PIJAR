import { ChevronDown, CircleUserRound } from "lucide-react";
import Link from "next/link";
import { LogoutButton } from "./logout-button";

export function AccountMenu({
  name,
  onProfilePage = false,
}: {
  name: string;
  onProfilePage?: boolean;
}) {
  return (
    <details className="relative shrink-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-sm px-1.5 text-sm font-bold hover:bg-paper [&::-webkit-details-marker]:hidden">
        <CircleUserRound size={18} aria-hidden />
        Menu akun
        <ChevronDown size={14} aria-hidden />
      </summary>
      <div className="absolute end-0 z-(--layer-menu) mt-1 w-[min(15rem,calc(100vw-3rem))] space-y-2 rounded-panel border border-border border-t-primary bg-surface p-4 shadow-menu">
        <p className="break-words text-sm font-bold">{name}</p>
        {!onProfilePage && (
          <Link
            href="/profile"
            prefetch={false}
            className="flex min-h-11 items-center text-sm font-bold underline-offset-4 hover:underline"
          >
            Profil saya
          </Link>
        )}
        <LogoutButton />
      </div>
    </details>
  );
}
