import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, Sparkles, Trophy } from "lucide-react";
import { api, assetUrl, on } from "../lib/api";
import { useI18n } from "../i18n/useI18n";
import type { Achievement, XpAward } from "../lib/types";

interface LaunchPayload {
  gameTitle: string;
  iconUrl?: string | null;
  hudToken: number;
}

interface UnlockPayload {
  achievement: Achievement;
  gameTitle: string;
  hudToken: number;
  xp?: XpAward | null;
}

const CARD_MS = 5000;
const BANNER_MS = 5000;
const GAP_MS = 420;
const IDLE_HIDE_MS = 900;

/**
 * Full-monitor transparent HUD rendered in its own Tauri window.
 *
 * Rust keeps the window click-through and unfocusable; this component only
 * animates widgets and tells Rust when the queue is empty so the window can be
 * hidden again. Nothing here is interactive, which is deliberate: the player
 * must never lose mouse/keyboard control because of a notification.
 */
export function HudOverlayApp() {
  const { t } = useI18n();
  const [banner, setBanner] = useState<LaunchPayload | null>(null);
  const [queue, setQueue] = useState<UnlockPayload[]>([]);
  const [current, setCurrent] = useState<UnlockPayload | null>(null);
  const [hudToken, setHudToken] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];

    const register = async () => {
      const offBanner = await on<LaunchPayload>("game-started-hud", ({ payload }) => {
        setHudToken(payload.hudToken);
        setBanner(payload);
      });
      const offAchievement = await on<UnlockPayload>("achievement:toast", ({ payload }) => {
        setHudToken(payload.hudToken);
        setQueue((items) => [...items, payload]);
      });
      if (cancelled) {
        offBanner();
        offAchievement();
        return;
      }
      unlisteners.push(offBanner, offAchievement);
    };

    void register();
    return () => {
      cancelled = true;
      for (const off of unlisteners) off();
    };
  }, []);

  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [banner]);

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => setCurrent(null), CARD_MS);
    return () => window.clearTimeout(timer);
  }, [current]);

  useEffect(() => {
    if (current || queue.length === 0) return;
    const timer = window.setTimeout(() => {
      setCurrent(queue[0]);
      setQueue((items) => items.slice(1));
    }, GAP_MS);
    return () => window.clearTimeout(timer);
  }, [current, queue]);

  useEffect(() => {
    if (!hudToken) return;
    if (banner || current || queue.length > 0) return;
    const timer = window.setTimeout(() => {
      void api.hideHud(hudToken).catch(console.error);
    }, IDLE_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [hudToken, banner, current, queue.length]);

  const achievement = current?.achievement;
  const icon = assetUrl(achievement?.iconUrl);
  const bannerIcon = assetUrl(banner?.iconUrl);

  return (
    <div className="pointer-events-none relative h-screen w-screen overflow-hidden bg-transparent">
      <AnimatePresence>
        {banner && (
          <motion.div
            key={`launch-${banner.hudToken}`}
            initial={{ opacity: 0, x: -380, filter: "blur(6px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: -380, filter: "blur(6px)" }}
            transition={{ type: "spring", stiffness: 250, damping: 28 }}
            className="absolute left-0 top-1/2 z-40 w-[380px] -translate-y-1/2"
          >
            <div className="relative overflow-hidden rounded-r-2xl border-y border-r border-accent/30 bg-gradient-to-r from-[#0a0612]/96 via-[#120a20]/94 to-[#1c0d31]/88 shadow-[0_22px_80px_-18px_rgba(139,92,246,.65)] backdrop-blur-2xl">
              <div className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-accent-soft via-accent to-fuchsia-500" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-soft/70 to-transparent" />
              <div className="absolute -right-12 top-1/2 h-32 w-32 -translate-y-1/2 rounded-full bg-accent/20 blur-3xl" />
              <div className="relative flex items-center gap-3.5 px-5 py-4">
                <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-accent/35 bg-gradient-to-br from-accent/30 via-accent/10 to-transparent text-accent-soft shadow-[0_0_28px_-8px_rgba(139,92,246,.75)]">
                  <Sparkles size={20} />
                  {bannerIcon && (
                    <img src={bannerIcon} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.2em] text-accent-soft">
                    <Sparkles size={8} /> {t("AETHER OVERLAY ACTIVE")}
                  </div>
                  <div className="mt-0.5 truncate font-display text-[15px] font-semibold leading-tight text-white">
                    {banner.gameTitle}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[9.5px] text-white/45">
                    <Keyboard size={9} className="shrink-0 text-accent-soft/80" />
                    {t("Press Alt + X to open the overlay and achievements")}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {achievement && (
          <motion.div
            key={`${achievement.id}-${achievement.unlockedAt ?? 0}-${current?.hudToken ?? 0}`}
            initial={{ opacity: 0, y: 46, x: 44, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, x: 36, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
            className="absolute bottom-7 right-7 z-50 w-[390px]"
          >
            <div className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-[#121018]/95 shadow-[0_20px_70px_-20px_rgba(251,191,36,.4)] backdrop-blur-2xl">
              <div className="achievement-shine absolute inset-0" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
              <div className="relative flex items-center gap-3 p-3.5">
                <div className="relative grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-amber-300/30 bg-gradient-to-br from-amber-300/25 via-amber-500/10 to-transparent text-2xl shadow-[0_0_24px_-6px_rgba(251,191,36,.55)]">
                  {icon ? (
                    <img src={icon} alt="" className="h-full w-full rounded-[10px] object-cover" />
                  ) : (
                    <Trophy size={20} className="text-amber-200" />
                  )}
                  <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-amber-300 text-[9px] text-black">
                    <Sparkles size={9} />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[8.5px] font-semibold uppercase tracking-[0.18em] text-amber-300/80">
                    <Sparkles size={9} /> {t("Achievement unlocked")}
                  </div>
                  <div className="mt-0.5 truncate font-display text-[13px] font-semibold text-white">
                    {achievement.title}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 truncate text-[10.5px] text-white/45">
                    <span className="truncate">{current?.gameTitle} · {achievement.rarity.toFixed(1)}%</span>
                    {current?.xp && (
                      <span
                        className={
                          current.xp.levelUp
                            ? "shrink-0 rounded-md border border-amber-300/40 bg-amber-300/15 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.06em] text-amber-200"
                            : "shrink-0 rounded-md border border-accent/30 bg-accent/10 px-1.5 py-0.5 text-[8.5px] font-semibold text-accent-soft"
                        }
                      >
                        {current.xp.levelUp
                          ? t("+{n} XP (LEVEL UP!)", { n: current.xp.xpAwarded })
                          : t("+{n} XP", { n: current.xp.xpAwarded })}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
