import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Clock3,
  Gamepad2,
  GripHorizontal,
  Keyboard,
  Lock,
  Save,
  StickyNote,
  Trophy,
  X,
} from "lucide-react";
import { api, assetUrl, hideOverlayWindow, on } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { AchievementIcon } from "./ui/AchievementIcon";
import { AetherLogo } from "./ui/AetherLogo";
import { ProgressBar, ProgressRing } from "./ui/ProgressBar";
import { cx, elapsed, completionPercent, timeAgo } from "../lib/format";
import type { Achievement } from "../lib/types";

export function OverlayApp() {
  const { t } = useI18n();
  const bootstrap = useAppStore((state) => state.bootstrap);
  const activeSession = useAppStore((state) => state.activeSession);
  const games = useAppStore((state) => state.games);
  const achievementVersion = useAppStore((state) => state.achievementVersion);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [tab, setTab] = useState<"achievements" | "notes">("achievements");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // The overlay window is created hidden at startup and may stay hidden for
  // hours before Alt+X shows it. Refresh the active game and its achievements
  // every time the Rust side reveals the window.
  useEffect(() => {
    let dispose: (() => void) | undefined;
    void on("overlay:shown", () => {
      // The hidden overlay window was created at app start, possibly before
      // sign-in and long before the game session began. Re-read the account
      // gate and every data slice on each reveal instead of trusting the
      // snapshot captured at startup.
      const state = useAppStore.getState();
      void (async () => {
        await state.refreshAuth();
        const auth = useAppStore.getState().auth;
        if (auth && (auth.authenticated || auth.offlineGuest)) {
          await useAppStore.getState().refreshAll();
        }
        useAppStore.getState().bumpAchievements();
      })();
    }).then((unlisten) => {
      dispose = unlisten;
    });
    return () => dispose?.();
  }, []);

  const game = useMemo(
    () => games.find((entry) => entry.id === activeSession?.gameId) ?? games.find((entry) => entry.lastPlayed) ?? null,
    [games, activeSession],
  );

  useEffect(() => {
    if (!game) return;
    void api.listAchievements(game.id).then(setAchievements).catch(console.error);
    void api.getNotes(game.id).then((value) => setNote(value?.content ?? "")).catch(console.error);
  }, [game?.id, achievementVersion]);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!game) return;
    const timer = window.setTimeout(() => {
      void api.saveNote(game.id, note).then(() => setSaved(true)).catch(console.error);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [note, game?.id]);

  const percent = game ? completionPercent(game) : 0;
  const unlocked = achievements.filter((achievement) => achievement.unlocked).length;

  return (
    <div className="flex h-full w-full">
      <div className="relative flex h-full w-full flex-col overflow-hidden border border-white/[0.06] bg-[#07070c]">
        <div
          data-tauri-drag-region
          className="flex h-11 shrink-0 items-center justify-between border-b border-white/[0.06] px-3.5 select-none"
        >
          <div data-tauri-drag-region className="flex items-center gap-2">
            <AetherLogo className="h-6 w-6" glow="sm" alt="" />
            <span data-tauri-drag-region className="font-display text-[10px] font-semibold tracking-[0.24em] text-white/60">
              AETHER OVERLAY
            </span>
            <GripHorizontal size={12} className="text-white/15" />
          </div>
          <div className="flex items-center gap-1.5">
            {activeSession && (
              <span className="flex items-center gap-1.5 rounded-md border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[8.5px] font-medium text-emerald-300">
                <span className="h-1 w-1 animate-pulse rounded-full bg-emerald-400" /> {t("LIVE")}
              </span>
            )}
            <button
              onClick={() => void hideOverlayWindow()}
              className="grid h-6 w-6 place-items-center rounded-md text-white/30 transition hover:bg-white/[0.06] hover:text-white"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {game ? (
          <>
            <div className="shrink-0 px-4 pb-3 pt-3.5">
              <div className="flex items-center gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10">
                  <img src={assetUrl(game.coverUrl)} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[8.5px] uppercase tracking-[0.16em] text-accent-soft/80">
                    {activeSession ? t("Current session") : t("Last played")}
                  </div>
                  <h2 className="truncate font-display text-[16px] font-semibold leading-tight text-white">{game.title}</h2>
                  <div className="mt-0.5 flex items-center gap-2 text-[9px] text-white/30">
                    <span className="flex items-center gap-1">
                      <Clock3 size={9} />
                      {activeSession ? elapsed(activeSession.startedAt) : timeAgo(game.lastPlayed)}
                    </span>
                    <span className="h-0.5 w-0.5 rounded-full bg-white/20" />
                    <span>{t("{unlocked}/{total} achievements", { unlocked, total: achievements.length })}</span>
                  </div>
                </div>
                <ProgressRing value={percent} size={42} stroke={3} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <ProgressBar value={percent} height="h-1" className="flex-1" />
                <span className="text-[8.5px] text-white/25">{percent}%</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.06] px-3">
              {[
                { id: "achievements" as const, label: "Achievements", icon: Trophy, count: achievements.length },
                { id: "notes" as const, label: "Notes", icon: StickyNote, count: undefined },
              ].map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => setTab(entry.id)}
                  className={cx(
                    "relative flex items-center gap-1.5 px-3 py-2.5 text-[10px] font-medium transition",
                    tab === entry.id ? "text-white" : "text-white/30 hover:text-white/65",
                  )}
                >
                  <entry.icon size={11} />
                  {t(entry.label)}
                  {entry.count !== undefined && <span className="text-[8px] text-white/20">{entry.count}</span>}
                  {tab === entry.id && <motion.span layoutId="overlay-tab" className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-accent" />}
                </button>
              ))}
              <div className="flex-1" />
              {tab === "notes" && (
                <span className="flex items-center gap-1 text-[8px] text-white/20">
                  {saved ? <><Check size={8} className="text-emerald-400" /> {t("saved")}</> : <><Save size={8} /> {t("autosave")}</>}
                </span>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {tab === "achievements" ? (
                achievements.length ? (
                  <div className="space-y-1">
                    {achievements.map((achievement) => (
                      <div
                        key={achievement.id}
                        className={cx(
                          "flex items-center gap-2.5 rounded-lg border p-2",
                          achievement.unlocked ? "border-white/[0.05] bg-white/[0.02]" : "border-transparent bg-black/10 opacity-50",
                        )}
                      >
                        <AchievementIcon achievement={achievement} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[10.5px] font-medium text-white/75">{achievement.title}</span>
                            {achievement.unlocked ? <Check size={9} className="shrink-0 text-emerald-400" /> : <Lock size={8} className="shrink-0 text-white/20" />}
                          </div>
                          <div className="truncate text-[8.5px] text-white/25">{achievement.description}</div>
                        </div>
                        <span
                          className={cx(
                            "shrink-0 text-[8px]",
                            achievement.rarity < 5 ? "text-pink-300" : achievement.rarity < 10 ? "text-amber-300" : "text-white/20",
                          )}
                        >
                          {achievement.rarity.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid h-full place-items-center py-8 text-center">
                    <div>
                      <Trophy size={22} className="mx-auto mb-2 text-white/10" />
                      <p className="text-[10px] text-white/25">{t("No achievements defined for this game yet.")}</p>
                    </div>
                  </div>
                )
              ) : (
                <div className="flex h-full flex-col">
                  <textarea
                    value={note}
                    onChange={(event) => {
                      setNote(event.target.value);
                      setSaved(false);
                    }}
                    placeholder={t("Quick notes — boss patterns, build ideas, that one door code…")}
                    className="min-h-[180px] flex-1 resize-none rounded-xl border border-white/[0.07] bg-black/30 p-3 text-[10.5px] leading-relaxed text-white/60 outline-none placeholder:text-white/20 focus:border-accent/40"
                  />
                  <div className="mt-2 flex items-center gap-1.5 text-[8px] text-white/20">
                    <StickyNote size={9} /> {t("Notes are shared with the game page and saved to SQLite.")}
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between border-t border-white/[0.06] px-3.5 py-2 text-[8px] text-white/20">
              <span className="flex items-center gap-1.5"><Keyboard size={9} /> {t("Alt+X toggles this overlay")}</span>
              <span className="flex items-center gap-1.5"><Gamepad2 size={9} /> {t("Session tracked locally")}</span>
            </div>
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-8 text-center">
            <div>
              <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-accent-soft">
                <Gamepad2 size={20} />
              </div>
              <h2 className="font-display text-base font-semibold text-white">{t("No active session")}</h2>
              <p className="mx-auto mt-1.5 max-w-[240px] text-[10px] leading-relaxed text-white/35">
                {t(
                  "Launch a game from Aether and this overlay will show its achievements, progress and notes without leaving the action.",
                )}
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[9px] text-white/35">
                <Keyboard size={10} /> {t("Alt+X anywhere")}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
