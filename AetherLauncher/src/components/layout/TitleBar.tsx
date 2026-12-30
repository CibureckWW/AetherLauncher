import { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import {
  closeMainWindow,
  isTauri,
  minimizeMainWindow,
  toggleMaximizeMainWindow,
} from "../../lib/api";
import { useAppStore } from "../../store/useAppStore";
import { LANGUAGES } from "../../i18n";
import { useI18n } from "../../i18n/useI18n";

export function TitleBar() {
  const profile = useAppStore((state) => state.profile);
  const { language, setLanguage, t } = useI18n();
  const [maximized, setMaximized] = useState(false);

  // Keep the maximize/restore glyph in sync without extra event permissions.
  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    const sync = async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const value = await getCurrentWindow().isMaximized();
      if (!cancelled) setMaximized(value);
    };
    void sync();
    const onChange = () => void sync();
    window.addEventListener("resize", onChange);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onChange);
    };
  }, []);

  return (
    <div
      data-tauri-drag-region
      onDoubleClick={(event) => {
        if (!isTauri) return;
        if ((event.target as HTMLElement).closest("button")) return;
        void toggleMaximizeMainWindow();
      }}
      className="relative z-50 flex h-9 shrink-0 items-center justify-between border-b border-white/[0.05] bg-[#06060b]/80 px-3 backdrop-blur-xl select-none"
    >
      <div data-tauri-drag-region className="flex min-w-0 items-center gap-2">
        <div className="grid h-[18px] w-[18px] place-items-center rounded-[5px] accent-gradient shadow-glow-sm">
          <span className="font-display text-[10px] font-bold text-white">A</span>
        </div>
        <span data-tauri-drag-region className="truncate font-display text-[10px] font-semibold tracking-[0.28em] text-white/55">
          AETHER LAUNCHER
        </span>
        {!isTauri && (
          <span className="rounded border border-cyan-400/20 bg-cyan-400/10 px-1.5 py-[1px] text-[8px] font-semibold uppercase tracking-wider text-cyan-300/80">
            {t("Browser preview")}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div
          className="flex items-center overflow-hidden rounded-md border border-white/10 bg-white/[0.03] p-0.5"
          title={t("Language")}
        >
          {LANGUAGES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setLanguage(entry.id)}
              className={`grid h-6 w-8 place-items-center rounded text-[9px] font-semibold tracking-wider transition ${
                language === entry.id
                  ? "bg-white/10 text-white"
                  : "text-white/35 hover:text-white/70"
              }`}
              aria-pressed={language === entry.id}
              title={entry.label}
            >
              {entry.short}
            </button>
          ))}
        </div>

        {isTauri ? (
          <div className="flex items-center">
            <button
              onClick={() => void minimizeMainWindow()}
              className="grid h-9 w-11 place-items-center text-white/35 transition hover:bg-white/[0.06] hover:text-white/80"
              aria-label={t("Minimize")}
              title={t("Minimize")}
            >
              <Minus size={13} />
            </button>
            <button
              onClick={() => void toggleMaximizeMainWindow()}
              className="grid h-9 w-11 place-items-center text-white/35 transition hover:bg-white/[0.06] hover:text-white/80"
              aria-label={maximized ? t("Restore") : t("Maximize")}
              title={maximized ? t("Restore") : t("Maximize")}
            >
              {maximized ? <Copy size={10} /> : <Square size={10} />}
            </button>
            <button
              onClick={() => void closeMainWindow()}
              className="grid h-9 w-11 place-items-center text-white/35 transition hover:bg-rose-500/80 hover:text-white"
              aria-label={t("Close")}
              title={t("Close")}
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[9px] text-white/25">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
            {t("Mock backend · localStorage")}
            {profile && <span className="text-white/15">/ {profile.displayName}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
