import { LoaderCircle } from "lucide-react";

export default function ProfileLoading() {
  return (
    <div className="shell py-10 md:py-14">
      <p
        className="flex items-center gap-3 border-t border-border py-5 text-support"
        role="status"
      >
        <LoaderCircle
          size={18}
          aria-hidden
          className="text-accent-ink motion-safe:animate-spin"
        />
        Memeriksa sesi…
      </p>
    </div>
  );
}
