import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Compass,
  DownloadCloud,
  Gamepad2,
  LibraryBig,
  Rss,
  Search,
  Settings,
  ShieldCheck,
  Square,
  Trophy,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { AetherLogo } from "../ui/AetherLogo";
import { assetUrl } from "../../lib/api";
import { api } from "../../lib/api";
import { cx, elapsed, initials } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { CoverImage } from "../profile/CoverImage";

const nav = [
  { to: "/", label: "Discover", icon: Compass, end: true },
  { to: "/search", label: "Search", icon: Search },
  { to: "/library", label: "Library", icon: LibraryBig },
  { to: "/achievements", label: "Achievements", icon: Trophy },
  { to: "/downloads", label: "Downloads", icon: DownloadCloud },
  { to: "/sources", label: "Sources", icon: Rss },
  { to: "/friends", label: "Friends", icon: UsersRound },
];

export function Sidebar() {
  const { t } = useI18n();
  const libraryCount = useAppStore((state) => state.games.length);
  const unlockedAchievements = useAppStore((state) =>
    state.games.reduce((sum, game) => sum + game.achievementUnlocked, 0),
  );
  const activeDownloads = useAppStore(
    (state) =>
      state.downloads.filter((download) =>
        ["downloading", "paused", "extracting", "queued"].includes(download.status),
      ).length,
  );
  const profile = useAppStore((state) => state.profile);
  const activeSession = useAppStore((state) => state.activeSession);
  const refreshGames = useAppStore((state) => state.refreshGames);
  const refreshStats = useAppStore((state) => state.refreshStats);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();

  const counts: Record<string, number> = {
    "/library": libraryCount,
    "/downloads": activeDownloads,
    "/achievements": unlockedAchievements,
  };

  async function stopGame() {
    try {
      await api.stopGame();
      await Promise.all([refreshGames(), refreshStats()]);
      pushToast({ kind: "info", title: t("Session ended"), message: t("Your playtime has been saved.") });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not stop the session"), message: String(error) });
    }
  }

  return (
    <aside className="relative z-20 flex w-[236px] shrink-0 flex-col border-r border-white/[0.055] bg-[#06060c]/50 backdrop-blur-xl">
      <div className="flex items-center gap-2.5 px-5 pb-4 pt-5">
        <div className="relative h-9 w-9">
          <AetherLogo className="h-full w-full" />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-[#06060c] bg-cyan-300" />
        </div>
        <div>
          <div className="font-display text-[15px] font-bold tracking-[0.16em] text-white">AETHER</div>
          <div className="text-[8px] font-medium uppercase tracking-[0.32em] text-white/30">Launcher</div>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 px-3">
        {nav.map((item) => {
          const Icon = item.icon;
          const count = counts[item.to];
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx("nav-item group", isActive && "nav-item-active")}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      transition={{ type: "spring", stiffness: 400, damping: 34 }}
                      className="absolute inset-0 rounded-xl border border-accent/20 bg-accent/[0.09]"
                    >
                      <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent shadow-[0_0_10px_rgb(var(--accent))]" />
                    </motion.span>
                  )}
                  <Icon
                    size={16}
                    className={cx("relative z-10 shrink-0 transition-colors", isActive ? "text-accent-soft" : "text-white/35 group-hover:text-white/65")}
                  />
                  <span className="relative z-10 flex-1">{t(item.label)}</span>
                  {typeof count === "number" && count > 0 && (
                    <span
                      className={cx(
                        "relative z-10 min-w-[20px] rounded-md px-1 py-0.5 text-center text-[9px] font-semibold",
                        isActive ? "bg-accent/20 text-accent-soft" : "bg-white/[0.05] text-white/35",
                      )}
                    >
                      {count > 999 ? `${Math.floor(count / 1000)}k` : count}
                    </span>
                  )}
                  {item.to === "/downloads" && activeDownloads > 0 && (
                    <span className="relative z-10 h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="mx-3 mt-4">
        <div className="rounded-xl border border-emerald-400/15 bg-gradient-to-br from-emerald-400/[0.08] to-transparent p-3">
          <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-emerald-300/80">
            <ShieldCheck size={12} /> {t("Fully unlocked")}
          </div>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-white/35">
            {t("Every feature, forever free. No subscriptions, no paywalls, no limits.")}
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1" />

      {activeSession && (
        <div className="mx-3 mb-3">
          <div className="relative overflow-hidden rounded-xl border border-accent/25 bg-accent/[0.08] p-3">
            <div className="absolute inset-0 bg-gradient-to-br from-accent/10 to-transparent" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  </span>
                  {t("In game")}
                </span>
                <InGameTimer startedAt={activeSession.startedAt} />
              </div>
              <button
                onClick={() => navigate(`/game/${activeSession.gameId}`)}
                className="mt-1.5 block max-w-full truncate text-left text-[12px] font-medium text-white hover:text-accent-soft"
              >
                {activeSession.title}
              </button>
              <div className="mt-2 flex gap-1.5">
                <button
                  onClick={() => navigate(`/game/${activeSession.gameId}`)}
                  className="flex-1 rounded-lg border border-white/10 bg-white/[0.05] py-1 text-[10px] text-white/65 transition hover:bg-white/10"
                >
                  <Gamepad2 size={10} className="mr-1 inline" /> {t("Details")}
                </button>
                <button
                  onClick={() => void stopGame()}
                  className="grid h-6 w-6 place-items-center rounded-lg border border-rose-400/20 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20"
                  title={t("Stop session")}
                >
                  <Square size={8} fill="currentColor" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-white/[0.055] p-3">
        <div className="group flex items-center gap-2.5 rounded-xl p-1.5 transition hover:bg-white/[0.04]">
          <Link to="/profile" className="relative shrink-0">
            {profile?.avatarUrl ? (
              <span className="block h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-white/10">
                <CoverImage src={profile.avatarUrl} crop={profile.avatarCrop} />
              </span>
            ) : (
              <div className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-accent/15 text-xs font-semibold text-accent-soft">
                {initials(profile?.displayName ?? "A")}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#08080f] bg-emerald-400" />
          </Link>
          <Link to="/profile" className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-semibold text-white/85">{profile?.displayName ?? t("Player")}</div>
            <div className="truncate text-[9.5px] text-white/35">{profile?.title ?? t("Aether member")}</div>
          </Link>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              cx(
                "grid h-7 w-7 place-items-center rounded-lg text-white/30 transition hover:bg-white/[0.06] hover:text-white/70",
                isActive && "bg-white/[0.06] text-white/80",
              )
            }
          >
            <Settings size={14} />
          </NavLink>
        </div>
      </div>
    </aside>
  );
}

function InGameTimer({ startedAt }: { startedAt: number }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="font-mono text-[10px] tabular-nums text-emerald-200/80">{elapsed(startedAt)}</span>;
}
