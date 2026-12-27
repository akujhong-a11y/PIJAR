import { LoadingState } from "@/components/feedback";

export default function ProfileLoading() {
  return (
    <div className="shell py-10 md:py-14">
      <div className="border-t border-border py-5">
        <LoadingState>Memeriksa sesi…</LoadingState>
      </div>
    </div>
  );
}
