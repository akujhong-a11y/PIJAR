import { Slot } from "@radix-ui/react-slot";
import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean };

export function Button({
  asChild = false,
  className = "",
  type = "button",
  ...props
}: Props) {
  const style = `inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-support disabled:cursor-wait disabled:opacity-70 ${className}`;
  if (asChild) return <Slot className={style} {...props} />;
  return <button type={type} className={style} {...props} />;
}
