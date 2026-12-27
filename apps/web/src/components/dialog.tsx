import type { ComponentProps } from "react";

export function Dialog({ className = "", ...props }: ComponentProps<"dialog">) {
  return (
    <dialog
      {...props}
      className={`m-auto max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-[44rem] overflow-auto rounded-panel border border-control bg-surface text-primary backdrop:bg-primary/70 ${className}`}
    />
  );
}
