import { cx } from "../../lib/format";

export function ProgressBar({
  value,
  className,
  barClassName,
  height = "h-1.5",
  shimmer = false,
}: {
  value: number;
  className?: string;
  barClassName?: string;
  height?: string;
  shimmer?: boolean;
}) {
  const safe = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div className={cx("relative w-full overflow-hidden rounded-full bg-white/[0.07]", height, className)}>
      <div
        className={cx(
          "relative h-full rounded-full accent-gradient transition-[width] duration-500 ease-out",
          shimmer && "achievement-shine",
          barClassName,
        )}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 42,
  stroke = 3,
  children,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  className?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className={cx("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (safe / 100) * circumference}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[9px] font-semibold text-white/70">
        {children ?? `${Math.round(safe)}%`}
      </span>
    </div>
  );
}
