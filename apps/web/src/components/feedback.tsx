import { CircleAlert, CircleCheck, Info, LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

const tones = {
  neutral: { style: "border-control bg-paper text-primary", icon: Info },
  success: {
    style: "border-success-ink bg-success-fill text-success-ink",
    icon: CircleCheck,
  },
  warning: {
    style: "border-warning-ink bg-warning-fill text-warning-ink",
    icon: CircleAlert,
  },
  danger: {
    style: "border-danger-ink bg-danger-fill text-danger-ink",
    icon: CircleAlert,
  },
};

type Tone = keyof typeof tones;

export function Alert({
  tone = "neutral",
  className = "",
  children,
  ...props
}: ComponentProps<"div"> & { tone?: Tone }) {
  const { style, icon: Icon } = tones[tone];
  return (
    <div
      {...props}
      className={`flex min-w-0 items-start gap-2.5 border-s-2 px-3.5 py-3 text-sm ${style} ${className}`}
    >
      <Icon aria-hidden size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2 py-0.5 text-sm font-bold ${tones[tone].style}`}
    >
      {children}
    </span>
  );
}

export function LoadingState({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2.5 text-sm text-support">
      <LoaderCircle
        size={18}
        aria-hidden
        className="shrink-0 text-accent-ink motion-safe:animate-spin"
      />
      {children}
    </p>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`block rounded-sm bg-border motion-safe:animate-pulse ${className}`}
    />
  );
}

export function ProgressBar({
  className = "",
  ...props
}: ComponentProps<"progress">) {
  return <progress {...props} className={`ui-progress ${className}`} />;
}
