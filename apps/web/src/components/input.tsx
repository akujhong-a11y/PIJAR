import { useId, type ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "className"> & { label: string };

export function Input({ id, label, ...props }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <label htmlFor={fieldId} className="grid gap-2 text-sm font-bold">
      {label}
      <input
        {...props}
        id={fieldId}
        className="min-h-11 rounded-sm border border-support bg-surface px-3 text-base font-normal"
      />
    </label>
  );
}
