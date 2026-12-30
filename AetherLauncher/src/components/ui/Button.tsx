import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cx } from "../../lib/format";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
}

const variants: Record<Variant, string> = {
  primary:
    "accent-gradient text-white shadow-[0_10px_30px_-12px_rgb(var(--accent)/0.8)] hover:brightness-110 active:brightness-95 border border-white/10",
  secondary:
    "bg-white/[0.06] text-white/85 border border-white/[0.08] hover:bg-white/[0.1] hover:border-white/[0.14]",
  ghost: "text-white/55 hover:text-white hover:bg-white/[0.06] border border-transparent",
  outline:
    "border border-accent/40 bg-accent/10 text-white hover:bg-accent/20 hover:border-accent/60",
  danger:
    "border border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 hover:border-rose-500/50",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-6 text-[15px] rounded-xl gap-2.5",
  icon: "h-9 w-9 rounded-xl",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, iconRight, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 size={size === "sm" ? 13 : 16} className="animate-spin" /> : icon}
      {children}
      {iconRight}
    </button>
  );
});
