import { useId, type ComponentProps, type ReactNode } from "react";

export const controlClass = "control";
export const choiceClass = "choice-control";

export function Field({
  label,
  children,
  htmlFor,
}: {
  label: string;
  children?: ReactNode;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="grid min-w-0 gap-1.5 text-sm font-bold">
      {label}
      {children}
    </label>
  );
}

type Props = ComponentProps<"input"> & { label: string; hint?: string };

export function Input({ id, label, hint, className = "", ...props }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div className="min-w-0 space-y-1.5">
      <Field htmlFor={fieldId} label={label} />
      <input
        {...props}
        id={fieldId}
        className={`${controlClass} ${className}`}
        aria-describedby={
          hint
            ? `${fieldId}-hint ${props["aria-describedby"] ?? ""}`.trim()
            : props["aria-describedby"]
        }
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="text-sm text-support">
          {hint}
        </p>
      )}
    </div>
  );
}
