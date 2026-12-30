import { Sparkles } from "lucide-react";
import { cx, initials } from "../../lib/format";
import { CoverImage } from "./CoverImage";
import type { Profile } from "../../lib/types";

/**
 * Shared avatar renderer for the profile page and the live editor preview.
 *
 * Every frame style must look clearly different in motion:
 *  - aurora   rotating conic halo
 *  - neon     pulsing coloured glow
 *  - dual     two rings spinning in opposite directions
 *  - minimal  static hairline border, no glow, no motion
 *
 * The frame style alone drives the animation; there is no separate avatar
 * animation setting any more.
 */
export function AvatarFrame({
  profile,
  size = 124,
  showBadge = false,
  className,
}: {
  profile: Profile;
  size?: number;
  showBadge?: boolean;
  className?: string;
}) {
  const hasAvatar = Boolean(profile.avatarUrl);
  const glow = profile.frameColor || "#a78bfa";
  const speed = Math.max(0.2, profile.pulseSpeed || 1);
  const radius = Math.round(size * 0.21);
  const inset = Math.max(3, Math.round(size * 0.05));
  const style = profile.frameStyle || "aurora";

  return (
    <div className={cx("relative shrink-0", className)} style={{ width: size, height: size }}>
      {style === "aurora" && (
        <div
          className="absolute"
          style={{
            inset: -inset,
            borderRadius: radius + inset,
            background: `conic-gradient(from 0deg, ${glow}, #22d3ee, #f472b6, ${glow})`,
            animation: `spin ${(9 / speed).toFixed(2)}s linear infinite`,
            filter: "blur(2px)",
            opacity: 0.9,
          }}
        />
      )}

      {style === "dual" && (
        <>
          <div
            className="absolute border-2 border-dashed"
            style={{
              inset: -inset,
              borderRadius: radius + inset,
              borderColor: glow,
              animation: `spin ${(7 / speed).toFixed(2)}s linear infinite`,
              opacity: 0.85,
            }}
          />
          <div
            className="absolute border"
            style={{
              inset: -inset * 2,
              borderRadius: radius + inset * 2,
              borderColor: `${glow}66`,
              animation: `spinReverse ${(11 / speed).toFixed(2)}s linear infinite`,
              opacity: 0.7,
            }}
          />
        </>
      )}

      {style === "neon" && (
        <div
          className="absolute"
          style={{
            inset: -inset,
            borderRadius: radius + inset,
            boxShadow: `0 0 ${Math.round(size * 0.22)}px ${Math.round(size * 0.03)}px ${glow}aa, 0 0 ${Math.round(size * 0.5)}px ${glow}44`,
            animation: `frameGlow ${(2.4 / speed).toFixed(2)}s ease-in-out infinite`,
          }}
        />
      )}

      <div
        className="relative h-full w-full overflow-hidden border bg-ink-800"
        style={{
          borderRadius: radius,
          borderColor: `${glow}66`,
          boxShadow:
            style === "none"
              ? "0 0 0 1px rgba(255,255,255,.16)"
              : style === "aurora"
                ? `0 0 26px ${glow}55`
                : style === "neon"
                  ? `0 0 18px ${glow}55`
                  : `0 0 0 3px ${glow}, 0 0 0 7px ${glow}22`,
        }}
      >
        {hasAvatar ? (
          <CoverImage src={profile.avatarUrl} crop={profile.avatarCrop} alt={profile.displayName} />
        ) : (
          <div
            className="grid h-full w-full place-items-center font-display font-semibold text-white/30"
            style={{ fontSize: Math.max(12, Math.round(size * 0.26)) }}
          >
            {initials(profile.displayName)}
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/15" style={{ borderRadius: radius }} />
      </div>

      {showBadge && (
        <span
          className="absolute grid place-items-center rounded-full border border-[#0a0a12] bg-accent text-white shadow-glow-sm"
          style={{
            right: -Math.round(size * 0.02),
            bottom: -Math.round(size * 0.02),
            width: Math.max(16, Math.round(size * 0.19)),
            height: Math.max(16, Math.round(size * 0.19)),
          }}
        >
          <Sparkles size={Math.max(8, Math.round(size * 0.08))} />
        </span>
      )}
    </div>
  );
}
