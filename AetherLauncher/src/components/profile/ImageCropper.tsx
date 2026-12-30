import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Crop, RotateCcw } from "lucide-react";
import { useI18n } from "../../i18n/useI18n";
import { cropStyle, defaultCrop, normalizeCrop, type ImageCrop } from "../../lib/crop";
import { assetUrl } from "../../lib/api";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

type CropKind = "avatar" | "banner";

/**
 * Steam-style framing dialog. The viewport already has the final aspect ratio,
 * panning and zooming happen directly on the image, and the same normalized
 * values are used by the profile page, so what you see here is what you get.
 */
export function ImageCropper({
  open,
  src,
  crop,
  kind,
  onCancel,
  onApply,
}: {
  open: boolean;
  src: string;
  crop?: Partial<ImageCrop> | null;
  kind: CropKind;
  onCancel: () => void;
  onApply: (crop: ImageCrop) => void;
}) {
  const { t } = useI18n();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [value, setValue] = useState<ImageCrop>(() => normalizeCrop(crop));
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValue(normalizeCrop(crop));
    setFailed(false);
    dragRef.current = null;
    setDragging(false);
  }, [open, src, crop]);

  const aspect = kind === "avatar" ? 1 : 2.4;
  const maxWidth = kind === "avatar" ? 340 : 680;

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const start = dragRef.current;
    const frame = frameRef.current;
    if (!start || !frame) return;
    const rect = frame.getBoundingClientRect();
    const dx = ((event.clientX - start.px) / rect.width) * 100;
    const dy = ((event.clientY - start.py) / rect.height) * 100;
    setValue((current) => ({
      ...current,
      x: Math.max(-50, Math.min(50, start.x - dx)),
      y: Math.max(-50, Math.min(50, start.y - dy)),
    }));
  }

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={kind === "avatar" ? t("Crop avatar") : t("Crop banner")}
      subtitle={t("Drag the image to choose the visible part and zoom in if needed. The preview matches your profile exactly.")}
      size="lg"
      footer={
        <>
          <Button
            variant="ghost"
            className="mr-auto"
            icon={<RotateCcw size={13} />}
            onClick={() => setValue({ ...defaultCrop })}
          >
            {t("Reset")}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {t("Cancel")}
          </Button>
          <Button variant="primary" icon={<Crop size={14} />} onClick={() => onApply(normalizeCrop(value))}>
            {t("Apply")}
          </Button>
        </>
      }
    >
      <div
        ref={frameRef}
        className="relative mx-auto w-full touch-none select-none overflow-hidden rounded-xl border border-white/10 bg-black"
        style={{
          aspectRatio: String(aspect),
          maxWidth,
          cursor: dragging ? "grabbing" : "grab",
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = { px: event.clientX, py: event.clientY, x: value.x, y: value.y };
          setDragging(true);
        }}
        onPointerMove={move}
        onPointerUp={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragging(false);
        }}
      >
        {failed ? (
          <div className="grid h-full w-full place-items-center px-6 text-center text-[11px] text-white/40">
            {t("Could not load this image. Check the URL and try again.")}
          </div>
        ) : (
          <img
            src={assetUrl(src)}
            alt=""
            draggable={false}
            onError={() => setFailed(true)}
            className="pointer-events-none h-full w-full object-cover"
            style={cropStyle(value)}
          />
        )}

        {kind === "banner" && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, transparent 0%, transparent 76%, rgba(6,6,12,0.92) 100%)",
            }}
          />
        )}

        {/* Guides: third lines plus the rounded footprint of the avatar. */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/15" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/15" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/15" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/15" />
          <div className="absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]" />
          {kind === "avatar" && (
            <div className="absolute inset-[6%] rounded-[22%] border border-dashed border-white/45" />
          )}
        </div>
      </div>

      <div className="mx-auto mt-5 max-w-[680px]">
        <div className="mb-1.5 flex justify-between text-[10px]">
          <span className="label mb-0">{t("Zoom")}</span>
          <span className="text-white/40">{Math.round(value.zoom * 100)}%</span>
        </div>
        <input
          type="range"
          min={100}
          max={300}
          step={1}
          value={Math.round(value.zoom * 100)}
          onChange={(event) => {
            const zoom = Number(event.target.value) / 100;
            setValue((current) => ({ ...current, zoom }));
          }}
          className="w-full"
        />
        <div className="mt-2 text-[9.5px] text-white/25">
          {t("Drag inside the frame to reposition. Reset returns to the full image.")}
        </div>
      </div>
    </Modal>
  );
}
