import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, Volume1, Volume2, VolumeX } from "lucide-react";
import { assetUrl } from "../../lib/api";
import { cx } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import {
  applyMusicPrefs,
  setMusicVolume,
  toggleMusicMuted,
  useMusicPrefs,
} from "../../lib/musicPrefs";
import type { Profile } from "../../lib/types";

interface PopoverAnchor {
  right: number;
  bottom: number;
}

/**
 * Profile soundtrack widget used by both the owner's profile and friends'
 * profiles. Playback / mute are local to the widget, while the volume level
 * and mute state are stored globally (localStorage) so the chosen level is
 * applied identically on every profile page.
 *
 * Speaker icon:
 * - left click  → quick mute / unmute
 * - right click → animated glass popover with the volume slider
 */
export function ProfileMusic({
  profile,
  compact = false,
}: {
  profile: Pick<Profile, "musicUrl" | "musicTitle">;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const prefs = useMusicPrefs();
  const [playing, setPlaying] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const percent = Math.round(prefs.volume * 100);
  const silent = prefs.muted || prefs.volume <= 0;

  // The popover lives in a portal (profile header cards use `overflow-hidden`),
  // so its fixed position is derived from the speaker button.
  const placePopover = useCallback(() => {
    const button = speakerRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    setAnchor({
      right: Math.max(12, window.innerWidth - rect.right - 6),
      bottom: Math.max(12, window.innerHeight - rect.top + 10),
    });
  }, []);

  // Stop playback when leaving the profile page.
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  // Apply global volume / mute changes instantly to the live audio element.
  useEffect(() => {
    if (audioRef.current) applyMusicPrefs(audioRef.current, prefs);
  }, [prefs]);

  // Close the volume popover on outside click / Escape; keep it anchored.
  useEffect(() => {
    if (!volumeOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (speakerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setVolumeOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVolumeOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", placePopover);
    window.addEventListener("scroll", placePopover, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", placePopover);
      window.removeEventListener("scroll", placePopover, true);
    };
  }, [volumeOpen, placePopover]);

  function togglePopover() {
    if (volumeOpen) {
      setVolumeOpen(false);
      return;
    }
    placePopover();
    setVolumeOpen(true);
  }

  function togglePlayback() {
    if (!profile.musicUrl) return;
    if (!audioRef.current) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "none";
      audio.onended = () => setPlaying(false);
      applyMusicPrefs(audio, prefs);
      audioRef.current = audio;
    }
    const audio = audioRef.current;
    applyMusicPrefs(audio, prefs);
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    const src = assetUrl(profile.musicUrl);
    if (audio.dataset.track !== src) {
      audio.dataset.track = src;
      audio.src = src;
    }
    void audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => {
        setPlaying(false);
      });
  }

  return (
    <div
      className={cx(
        "flex items-center rounded-xl border border-white/10 bg-black/40 backdrop-blur-xl",
        compact ? "w-[212px] gap-2.5 px-2.5 py-1.5" : "max-w-md gap-3 px-3 py-2",
      )}
    >
      <button
        type="button"
        onClick={togglePlayback}
        className={cx(
          "grid shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/15 text-accent-soft transition hover:bg-accent/25",
          compact ? "h-7 w-7" : "h-8 w-8",
        )}
        title={playing ? t("Pause profile track") : t("Play profile track")}
      >
        {playing ? <Pause size={compact ? 9 : 11} /> : <Play size={compact ? 9 : 11} fill="currentColor" className="ml-0.5" />}
      </button>
      <div className={cx("flex items-end", compact ? "h-4 gap-0.5" : "h-5 gap-0.5")}>
        {[0.5, 0.9, 0.6, 1.1, 0.75].map((delay, index) => (
          <motion.span
            key={index}
            animate={playing ? { height: [3, 14, 6, 17, 5][index % 5] } : { height: 3 }}
            transition={playing ? { duration: 0.55 + delay * 0.2, repeat: Infinity, repeatType: "mirror" } : undefined}
            className="w-[3px] rounded-full bg-accent-soft/80"
            style={{ height: 3 }}
          />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className={cx("truncate font-medium text-white/70", compact ? "text-[10px]" : "text-[10.5px]")}>
          {profile.musicTitle || t("Profile soundtrack")}
        </div>
        <div
          className={cx(
            "uppercase tracking-[0.12em] text-white/25",
            compact ? "text-[7.5px]" : "text-[8.5px]",
          )}
        >
          {playing ? (silent ? t("Muted") : t("Now playing")) : t("Click to play")}
        </div>
      </div>

      {/* Speaker: left click = mute/unmute, right click = volume popover */}
      <button
        ref={speakerRef}
        type="button"
        onClick={toggleMusicMuted}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          togglePopover();
        }}
        aria-label={prefs.muted ? t("Unmute") : t("Mute")}
        aria-haspopup="dialog"
        aria-expanded={volumeOpen}
        title={t("Left click: mute · Right click: volume")}
        className={cx(
          "grid shrink-0 place-items-center rounded-lg transition-all duration-200",
          compact ? "h-6 w-6" : "h-7 w-7",
          volumeOpen
            ? "bg-accent/20 text-accent-soft shadow-[0_0_14px_-4px_rgb(var(--accent))]"
            : prefs.muted
              ? "text-rose-300/80 hover:bg-rose-500/10 hover:text-rose-200"
              : "text-white/30 hover:bg-white/[0.06] hover:text-white/85",
        )}
      >
        {silent ? (
          <VolumeX size={compact ? 12 : 14} />
        ) : prefs.volume < 0.5 ? (
          <Volume1 size={compact ? 12 : 14} />
        ) : (
          <Volume2 size={compact ? 12 : 14} />
        )}
      </button>

      {createPortal(
        <AnimatePresence>
          {volumeOpen && anchor && (
            <motion.div
              key="profile-music-volume"
              ref={popoverRef}
              role="dialog"
              aria-label={t("Volume")}
              initial={{ opacity: 0, y: 12, scale: 0.86 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.92, transition: { duration: 0.14, ease: "easeIn" } }}
              transition={{ type: "spring", stiffness: 480, damping: 30, mass: 0.7 }}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              style={{ right: anchor.right, bottom: anchor.bottom }}
              className="fixed z-[320] w-[180px] origin-bottom-right rounded-2xl border border-accent/35 bg-[#0c0a1a]/92 p-3 shadow-[0_16px_44px_-10px_rgba(139,92,246,0.65)] backdrop-blur-2xl"
            >
              <div className="pointer-events-none absolute inset-x-4 -bottom-px h-px bg-gradient-to-r from-transparent via-accent/60 to-transparent" />
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/45">
                  {silent ? (
                    <VolumeX size={11} className="text-rose-300/80" />
                  ) : (
                    <Volume2 size={11} className="text-accent-soft" />
                  )}
                  {t("Volume")}
                </span>
                <span
                  className={cx(
                    "rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                    silent
                      ? "border-rose-400/25 bg-rose-500/10 text-rose-200/85"
                      : "border-accent/30 bg-accent/10 text-accent-soft",
                  )}
                >
                  {silent ? t("Muted") : `${percent}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={percent}
                onChange={(event) => setMusicVolume(Number(event.currentTarget.value) / 100)}
                aria-label={t("Volume")}
                aria-valuetext={`${percent}%`}
                className="aether-volume-range"
                style={{ "--vol": `${percent}%` } as CSSProperties}
              />
              <div className="mt-1 flex items-center justify-between text-[8px] font-medium tabular-nums text-white/25">
                <span>0%</span>
                <span>100%</span>
              </div>
              <div className="mt-2 whitespace-nowrap text-center text-[8px] font-medium uppercase tracking-[0.1em] text-white/30">
                {t("Left click: mute")}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
