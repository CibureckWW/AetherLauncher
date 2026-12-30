import type { CSSProperties } from "react";

/**
 * Avatar / banner framing data, stored in the profile JSON.
 *
 * x and y are offsets in percent of the frame (-50..50) and zoom is a plain
 * scale (1 = the image exactly covers the frame). Keeping the same numbers in
 * the cropper, the editor preview and the profile page is what makes the
 * preview match the real result.
 */
export interface ImageCrop {
  x: number;
  y: number;
  zoom: number;
}

export const defaultCrop: ImageCrop = { x: 0, y: 0, zoom: 1 };

export const MIN_CROP_ZOOM = 1;
export const MAX_CROP_ZOOM = 3;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeCrop(crop?: Partial<ImageCrop> | null): ImageCrop {
  return {
    x: clamp(Number(crop?.x ?? 0), -50, 50),
    y: clamp(Number(crop?.y ?? 0), -50, 50),
    zoom: clamp(Number(crop?.zoom ?? 1), MIN_CROP_ZOOM, MAX_CROP_ZOOM),
  };
}

/** Style applied to an <img> rendered with object-fit: cover. */
export function cropStyle(crop?: Partial<ImageCrop> | null): CSSProperties {
  const value = normalizeCrop(crop);
  const origin = `${50 + value.x}% ${50 + value.y}%`;
  return {
    objectPosition: origin,
    transform: `scale(${value.zoom})`,
    transformOrigin: origin,
  };
}
