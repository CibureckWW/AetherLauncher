import { assetUrl } from "../../lib/api";
import { cropStyle, type ImageCrop } from "../../lib/crop";
import { cx } from "../../lib/format";

/**
 * Single renderer for cropped avatars and banners. Every place that shows the
 * user's own artwork (profile page, editor previews, top bar) goes through this
 * component so the visible fragment is always the one picked in the cropper.
 */
export function CoverImage({
  src,
  crop,
  alt = "",
  className,
  style,
}: {
  src?: string | null;
  crop?: Partial<ImageCrop> | null;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (!src) return null;
  return (
    <img
      src={assetUrl(src)}
      alt={alt}
      draggable={false}
      className={cx("h-full w-full object-cover", className)}
      style={{ ...cropStyle(crop), ...style }}
    />
  );
}
