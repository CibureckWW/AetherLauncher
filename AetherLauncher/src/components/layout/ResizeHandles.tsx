import type { CSSProperties } from "react";
import { isTauri } from "../../lib/api";

/**
 * Invisible resize grips for the frameless window.
 *
 * A Tauri window with `decorations: false` has no native resize frame on
 * Windows, so the launcher draws its own grips along every edge and corner.
 * The grips are a few pixels wide, sit above the layout and only start a
 * resize drag — clicks anywhere else pass straight through.
 */

type ResizeDirection =
  | "North"
  | "NorthEast"
  | "East"
  | "SouthEast"
  | "South"
  | "SouthWest"
  | "West"
  | "NorthWest";

const EDGE = 4;
const CORNER = 10;

const GRIPS: Array<{ direction: ResizeDirection; style: CSSProperties }> = [
  { direction: "North", style: { top: 0, left: CORNER, right: CORNER, height: EDGE, cursor: "ns-resize" } },
  { direction: "South", style: { bottom: 0, left: CORNER, right: CORNER, height: EDGE, cursor: "ns-resize" } },
  { direction: "West", style: { left: 0, top: CORNER, bottom: CORNER, width: EDGE, cursor: "ew-resize" } },
  { direction: "East", style: { right: 0, top: CORNER, bottom: CORNER, width: EDGE, cursor: "ew-resize" } },
  { direction: "NorthWest", style: { top: 0, left: 0, width: CORNER, height: CORNER, cursor: "nwse-resize" } },
  { direction: "NorthEast", style: { top: 0, right: 0, width: CORNER, height: CORNER, cursor: "nesw-resize" } },
  { direction: "SouthWest", style: { bottom: 0, left: 0, width: CORNER, height: CORNER, cursor: "nesw-resize" } },
  { direction: "SouthEast", style: { bottom: 0, right: 0, width: CORNER, height: CORNER, cursor: "nwse-resize" } },
];

function beginResize(direction: ResizeDirection) {
  void (async () => {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().startResizeDragging(direction);
  })();
}

export function ResizeHandles() {
  if (!isTauri) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]">
      {GRIPS.map(({ direction, style }) => (
        <div
          key={direction}
          role="presentation"
          className="pointer-events-auto absolute"
          style={style}
          onMouseDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            beginResize(direction);
          }}
        />
      ))}
    </div>
  );
}
