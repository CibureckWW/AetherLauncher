import type { HTMLAttributes } from "react";
import { cx } from "../../lib/format";

export function GlassCard({ className, children, hover, ...props }: HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div className={cx("glass rounded-2xl", hover && "glass-hover", className)} {...props}>
      {children}
    </div>
  );
}
