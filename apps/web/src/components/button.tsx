import { Slot } from "@radix-ui/react-slot";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "quiet" | "danger";
type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: Variant;
  iconOnly?: boolean;
};

const variants: Record<Variant, string> = {
  primary: "border-primary bg-primary text-surface hover:bg-support",
  secondary: "border-control bg-surface text-primary hover:bg-paper",
  quiet: "border-transparent text-primary hover:bg-paper",
  danger: "border-danger-ink bg-danger-ink text-surface hover:bg-primary",
};

export function Button({
  asChild = false,
  variant = "primary",
  iconOnly = false,
  className = "",
  type = "button",
  ...props
}: Props) {
  const size = iconOnly ? "min-w-11 p-2" : "px-4 py-2.5";
  const style = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border text-center text-sm font-bold transition-colors duration-(--motion-quick) disabled:cursor-not-allowed disabled:border-border disabled:bg-paper disabled:text-muted aria-busy:cursor-progress disabled:aria-busy:cursor-progress ${variants[variant]} ${size} ${className}`;
  if (asChild) return <Slot className={style} {...props} />;
  return <button type={type} className={style} {...props} />;
}

export function IconButton({
  label,
  ...props
}: Omit<Props, "asChild" | "iconOnly" | "aria-label"> & { label: string }) {
  return <Button variant="quiet" {...props} iconOnly aria-label={label} />;
}
