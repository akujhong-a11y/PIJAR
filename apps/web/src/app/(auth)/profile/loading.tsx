import { LoadingState } from "@/components/feedback";
import { PublicState } from "@/components/public-state";

export default function ProfileLoading() {
  return (
    <PublicState
      title="Memuat profil"
      description="PIJAR sedang memeriksa sesi dan akses akun Anda."
    >
      <LoadingState>Memeriksa sesi…</LoadingState>
    </PublicState>
  );
}
