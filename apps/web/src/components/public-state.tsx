import { useId, type ReactNode } from "react";

export function PublicState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const titleId = useId();

  return (
    <section
      className="shell max-w-[46rem] py-8 md:py-14"
      aria-labelledby={titleId}
    >
      <div className="border-y border-border bg-paper px-5 py-6 sm:px-8 sm:py-8">
        <h1 id={titleId} className="font-display text-page tracking-tight">
          {title}
        </h1>
        <p className="mt-3 max-w-[56ch] text-support">{description}</p>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </section>
  );
}
