import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, X } from "lucide-react";
import { assetUrl } from "../../lib/api";
import { useI18n } from "../../i18n/useI18n";
import { cx } from "../../lib/format";

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

function ControlButton({
  children,
  onClick,
  disabled,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid h-8 w-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/**
 * Full-screen screenshot viewer with zoom, pan and keyboard navigation.
 * Used by the Steam Store modal so artwork can be inspected up close.
 */
export function ImageLightbox({
  images,
  index,
  onClose,
}: {
  images: string[];
  index: number | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [current, setCurrent] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    if (index == null) return;
    setCurrent(index);
  }, [index]);

  const reset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const step = useCallback((delta: number) => {
    setZoom((value) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((value + delta) * 100) / 100));
      if (next === MIN_ZOOM) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  useEffect(() => {
    reset();
  }, [current, reset]);

  useEffect(() => {
    if (index == null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "+" || event.key === "=") step(0.25);
      else if (event.key === "-") step(-0.25);
      else if (event.key === "0") reset();
      else if (event.key === "ArrowLeft") setCurrent((value) => Math.max(0, value - 1));
      else if (event.key === "ArrowRight") setCurrent((value) => Math.min(images.length - 1, value + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onClose, step, reset]);

  useEffect(() => {
    if (index == null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [index]);

  useEffect(() => {
    const node = surfaceRef.current;
    if (!node || index == null) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      step(event.deltaY < 0 ? 0.2 : -0.2);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [index, step]);

  if (index == null || images.length === 0) return null;
  const activeIndex = Math.min(current, images.length - 1);
  const image = images[activeIndex];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/90 backdrop-blur-md"
      onClick={onClose}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-[11px] font-medium tracking-wide text-white/55">
          {t("Screenshot {current} of {total}", { current: activeIndex + 1, total: images.length })}
        </span>
        <ControlButton
          label={t("Close")}
          onClick={() => {
            onClose();
          }}
        >
          <X size={18} />
        </ControlButton>
      </div>

      <div
        ref={surfaceRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-12"
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          if (zoom <= 1) return;
          dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag) return;
          setPan({ x: drag.panX + event.clientX - drag.x, y: drag.panY + event.clientY - drag.y });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        <img
          src={assetUrl(image)}
          alt=""
          draggable={false}
          onDoubleClick={() => {
            if (zoom > 1) reset();
            else setZoom(2);
          }}
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          className={cx(
            "max-h-full max-w-full select-none rounded-lg shadow-2xl transition-transform duration-150",
            zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
          )}
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label={t("Previous screenshot")}
              title={t("Previous screenshot")}
              disabled={activeIndex === 0}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setCurrent((value) => Math.max(0, value - 1));
              }}
              className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/50 text-white/70 backdrop-blur transition hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label={t("Next screenshot")}
              title={t("Next screenshot")}
              disabled={activeIndex === images.length - 1}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setCurrent((value) => Math.min(images.length - 1, value + 1));
              }}
              className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/50 text-white/70 backdrop-blur transition hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      <div className="flex items-center justify-center pb-5" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/60 p-1 backdrop-blur">
          <ControlButton label={t("Zoom out")} onClick={() => step(-0.25)} disabled={zoom <= MIN_ZOOM}>
            <Minus size={15} />
          </ControlButton>
          <span className="w-12 text-center text-[11px] font-medium tabular-nums text-white/60">
            {Math.round(zoom * 100)}%
          </span>
          <ControlButton label={t("Zoom in")} onClick={() => step(0.25)} disabled={zoom >= MAX_ZOOM}>
            <Plus size={15} />
          </ControlButton>
          <span className="mx-1 h-4 w-px bg-white/10" />
          <ControlButton label={t("Reset zoom")} onClick={reset}>
            <RotateCcw size={14} />
          </ControlButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
