import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Award, Check, Crown, Flame, Lock, RefreshCw, Sparkles, Trophy } from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader } from "../components/ui/PageHeader";
import { AchievementIcon } from "../components/ui/AchievementIcon";
import { ProgressBar } from "../components/ui/ProgressBar";
import { completionPercent, cx, formatHours, timeAgo } from "../lib/format";
import { xpForRarity } from "../lib/xp";
import { useI18n } from "../i18n/useI18n";

export function AchievementsPage() {
  const { t } = useI18n();
  const games = useAppStore((state) => state.games);
  const globalAchievements = useAppStore((state) => state.globalAchievements);
  const stats = useAppStore((state) => state.stats);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const markAchievementsSeen = useAppStore((state) => state.markAchievementsSeen);
  const scanProgress = useAppStore((state) => state.scanProgress);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [filter, setFilter] = useState<"all" | "unlocked" | "locked">("unlocked");

  useEffect(() => {
    markAchievementsSeen();
  }, [markAchievementsSeen]);

  const unlocked = useMemo(
    () => globalAchievements.filter((achievement) => achievement.unlocked),
    [globalAchievements],
  );
  const recent = useMemo(
    () => [...unlocked].sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0)).slice(0, 12),
    [unlocked],
  );
  const visible = useMemo(
    () =>
      filter === "all"
        ? globalAchievements.slice(0, 30)
        : globalAchievements
            .filter((achievement) => (filter === "unlocked" ? achievement.unlocked : !achievement.unlocked))
            .slice(0, 30),
    [globalAchievements, filter],
  );
  const rare = useMemo(
    () => unlocked.filter((achievement) => achievement.rarity > 0 && achievement.rarity < 10).length,
    [unlocked],
  );

  const completion = useMemo(() => {
    return [...games]
      .filter((game) => game.achievementTotal > 0)
      .sort((a, b) => completionPercent(b) - completionPercent(a));
  }, [games]);

  const rarityBuckets = useMemo(() => {
    const buckets = [
      { label: "Legendary", range: "< 5%", value: unlocked.filter((a) => a.rarity < 5).length, color: "from-pink-400 to-fuchsia-500" },
      { label: "Rare", range: "5–10%", value: unlocked.filter((a) => a.rarity >= 5 && a.rarity < 10).length, color: "from-amber-300 to-orange-500" },
      { label: "Uncommon", range: "10–25%", value: unlocked.filter((a) => a.rarity >= 10 && a.rarity < 25).length, color: "from-violet-400 to-purple-600" },
      { label: "Common", range: "25%+", value: unlocked.filter((a) => a.rarity >= 25).length, color: "from-cyan-300 to-blue-500" },
    ];
    const max = Math.max(1, ...buckets.map((bucket) => bucket.value));
    return { buckets, max };
  }, [unlocked]);

  async function scan() {
    setScanning(true);
    try {
      const summary = await api.scanAchievements();
      await refreshAll();
      pushToast({
        kind: summary.newlyUnlocked > 0 ? "success" : "info",
        title: summary.newlyUnlocked ? t("{n} new unlocks", { n: summary.newlyUnlocked }) : t("Everything is up to date"),
        message: t("{files} files scanned · {games} games matched", {
          files: summary.filesScanned,
          games: summary.gamesMatched,
        }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Scan failed"), message: String(error) });
    } finally {
      setScanning(false);
    }
  }

  if (!games.length) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={t("Achievement engine")}
          title={t("Every trophy, every game")}
          description={t(
            "Aether reads emulator achievement files locally — no online account, no subscription, no third-party service.",
          )}
        />
        <EmptyState
          icon={<Trophy size={24} />}
          title={t("Add a game to start earning")}
          description={t(
            "Achievements are read from Goldberg, CODEX, RUNE and EMPRESS folders automatically. Add a game to see the full experience.",
          )}
          action={
            <Button variant="primary" onClick={() => navigate("/")} icon={<Sparkles size={14} />}>
              {t("Explore Discover")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("Achievement engine")}
        title={t("Trophy room")}
        description={t(
          "Local achievements, real progress. Every unlock stays on your PC and can be placed in your profile showcase.",
        )}
        actions={
          <div className="flex items-center gap-2.5">
            {scanProgress && (
              <span className="text-[10px] tabular-nums text-white/40">
                {t("Scanning {done}/{total}…", {
                  done: scanProgress.processed,
                  total: scanProgress.total,
                })}
              </span>
            )}
            <Button variant="primary" loading={scanning} icon={<RefreshCw size={14} />} onClick={() => void scan()}>
              {t("Scan folders")}
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: "Aether level",
            value: String(stats?.level ?? 1),
            suffix: `${stats?.totalXp ?? 0} XP · ${stats?.levelProgressPercent ?? 0}/100`,
            icon: Sparkles,
            tone: "text-accent-soft",
          },
          {
            label: "Unlocked",
            value: String(stats?.achievementsUnlocked ?? unlocked.length),
            suffix: `/ ${stats?.achievementsTotal ?? globalAchievements.length}`,
            icon: Trophy,
            tone: "text-amber-300",
          },
          {
            label: "Completion",
            value: `${stats?.achievementsTotal ? Math.round(((stats.achievementsUnlocked ?? 0) / stats.achievementsTotal) * 100) : 0}%`,
            suffix: t("of all achievements"),
            icon: Sparkles,
            tone: "text-accent-soft",
          },
          { label: "Perfect games", value: String(stats?.perfectGames ?? 0), suffix: t("100% complete"), icon: Crown, tone: "text-pink-300" },
          { label: "Rare unlocks", value: String(rare), suffix: t("under 10% rarity"), icon: Flame, tone: "text-orange-300" },
        ].map((entry) => (
          <div key={entry.label} className="glass relative overflow-hidden rounded-2xl p-4">
            <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-accent/10 blur-2xl" />
            <div className={cx("mb-3 grid h-8 w-8 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03]", entry.tone)}>
              <entry.icon size={15} />
            </div>
            <div className="font-display text-[24px] font-semibold leading-none tracking-tight text-white">
              {entry.value} <span className="text-[11px] font-normal text-white/30">{entry.suffix}</span>
            </div>
            <div className="mt-1.5 text-[9.5px] uppercase tracking-[0.14em] text-white/30">{t(entry.label)}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">{t("Unlocks")}</h2>
              <p className="mt-0.5 text-[10.5px] text-white/30">{t("Most recent first · click a row to open the game")}</p>
            </div>
            <div className="flex rounded-lg border border-white/[0.06] bg-black/20 p-0.5">
              {(["unlocked", "locked", "all"] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setFilter(option)}
                  className={cx(
                    "rounded-md px-2.5 py-1 text-[9.5px] font-medium capitalize transition",
                    filter === option ? "bg-white/[0.08] text-white" : "text-white/30 hover:text-white/60",
                  )}
                >
                  {t(option)}
                </button>
              ))}
            </div>
          </div>

          {visible.length ? (
            <div className="space-y-1.5">
              {visible.map((achievement, index) => (
                <motion.button
                  key={achievement.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.02, 0.2) }}
                  onClick={() => navigate(`/game/${achievement.gameId}`)}
                  className="flex w-full items-center gap-3 rounded-xl border border-transparent px-2 py-2 text-left transition hover:border-white/[0.06] hover:bg-white/[0.03]"
                >
                  <AchievementIcon achievement={achievement} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={cx("truncate text-[12px] font-medium", achievement.unlocked ? "text-white/85" : "text-white/40")}>
                        {achievement.title}
                      </span>
                      {!achievement.unlocked && <Lock size={9} className="shrink-0 text-white/20" />}
                    </div>
                    <div className="truncate text-[9.5px] text-white/30">
                      {achievement.gameTitle} · {achievement.description}
                    </div>
                  </div>
                  <div className="hidden shrink-0 text-right sm:block">
                    <div className="flex items-center justify-end gap-1.5">
                      {achievement.unlocked && (
                        <span className="rounded border border-accent/20 bg-accent/[0.08] px-1 py-0.5 text-[8px] font-semibold text-accent-soft">
                          +{xpForRarity(achievement.rarity)} XP
                        </span>
                      )}
                      <span
                        className={cx(
                          "text-[10px] font-semibold",
                          achievement.rarity < 5 ? "text-pink-300" : achievement.rarity < 10 ? "text-amber-300" : "text-white/45",
                        )}
                      >
                        {achievement.rarity.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-[8.5px] text-white/25">{achievement.unlockedAt ? timeAgo(achievement.unlockedAt) : t("Locked")}</div>
                  </div>
                  <Chevron />
                </motion.button>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-[11px] text-white/25">
              {filter === "locked" ? t("No locked achievements — impressive.") : t("No achievements to show yet.")}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="glass rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="section-title">{t("Completion by game")}</h2>
              <span className="text-[9px] text-white/25">{t("{n} tracked", { n: completion.length })}</span>
            </div>
            <div className="space-y-3">
              {completion.slice(0, 6).map((game) => {
                const percent = completionPercent(game);
                return (
                  <button key={game.id} onClick={() => navigate(`/game/${game.id}`)} className="group w-full text-left">
                    <div className="mb-1.5 flex items-center gap-2">
                      <img src={assetUrl(game.coverUrl)} alt="" className="h-7 w-5 rounded border border-white/10 object-cover" />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-white/65 group-hover:text-white">{game.title}</span>
                      <span className="text-[9px] text-white/30">{game.achievementUnlocked}/{game.achievementTotal}</span>
                      <span className={cx("w-8 text-right text-[9px] font-semibold", percent === 100 ? "text-emerald-300" : "text-white/45")}>{percent}%</span>
                    </div>
                    <ProgressBar value={percent} height="h-1" />
                  </button>
                );
              })}
              {!completion.length && <div className="py-6 text-center text-[10px] text-white/25">{t("No tracked achievements yet.")}</div>}
            </div>
          </div>

          <div className="glass rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="section-title">{t("Rarity mix")}</h2>
              <Award size={15} className="text-accent-soft" />
            </div>
            <div className="space-y-3">
              {rarityBuckets.buckets.map((bucket) => (
                <div key={bucket.label}>
                  <div className="mb-1 flex items-center justify-between text-[9.5px]">
                    <span className="text-white/45">{t(bucket.label)} <span className="text-white/20">{bucket.range}</span></span>
                    <span className="text-white/45">{bucket.value}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={cx("h-full rounded-full bg-gradient-to-r", bucket.color)}
                      style={{ width: `${(bucket.value / rarityBuckets.max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => navigate("/profile")}
              className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent/25 bg-accent/[0.08] py-2 text-[10.5px] font-medium text-accent-soft transition hover:bg-accent/15"
            >
              {t("Build a trophy showcase")} <ArrowRight size={11} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-2.5 text-[10px] text-white/25">
        <span className="flex items-center gap-1.5"><Check size={10} className="text-emerald-400" /> {t("Scanned locally · Goldberg, CODEX, RUNE, EMPRESS, Steamless")}</span>
        <span>{t("{time} tracked across {n} games", { time: formatHours(stats?.totalPlaySeconds ?? 0), n: games.length })}</span>
      </div>
    </div>
  );
}

function Chevron() {
  return <ArrowRight size={12} className="shrink-0 text-white/15 transition group-hover:text-white/40" />;
}
