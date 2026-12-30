import logoUrl from "../../assets/aether-launcher.png";
import { cx } from "../../lib/format";

type Glow = "md" | "sm" | "none";

interface AetherLogoProps {
  /** Sizing classes for the mark (for example `h-9 w-9`). */
  className?: string;
  /** Strength of the accent glow around the icon. */
  glow?: Glow;
  alt?: string;
}

const GLOW_CLASS: Record<Glow, string> = {
  md: "shadow-glow",
  sm: "shadow-glow-sm",
  none: "",
};

/**
 * Aether Launcher brand mark: the new Aether "A" artwork with rounded corners
 * and the same soft accent halo used by the launcher's glowing controls.
 */
export function AetherLogo({ className, glow = "md", alt = "Aether Launcher" }: AetherLogoProps) {
  return (
    <span
      className={cx(
        "relative inline-flex shrink-0 overflow-hidden rounded-[24%]",
        GLOW_CLASS[glow],
        className,
      )}
    >
      <img
        src={logoUrl}
        alt={alt}
        draggable={false}
        className="block h-full w-full select-none object-contain"
      />
    </span>
  );
}
