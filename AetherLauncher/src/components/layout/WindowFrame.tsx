import type { ReactNode } from "react";
import { TitleBar } from "./TitleBar";
import { ResizeHandles } from "./ResizeHandles";

/**
 * Global window chrome. The launcher runs as a frameless Tauri window, so the
 * custom title bar (drag region + minimize/maximize/close) and the resize grips
 * must wrap every screen — including the account gate and splash — not just the
 * main shell.
 */
export function WindowFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#05050a]">
      <TitleBar />
      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
      <ResizeHandles />
    </div>
  );
}
