import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Command, PictureInPicture2, RefreshCw, Search, Sparkles } from "lucide-react";
import { api, assetUrl } from "../../lib/api";
import { useAppStore } from "../../store/useAppStore";
import { cleanGenres, cx, timeAgo } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { CoverImage } from "../profile/CoverImage";
import { HistoryNavButtons } from "./HistoryNav";

const titles: Record<string, string> = {
  "/": "Discover",
  "/search": "Search",
  "/library": "Library",
  "/achievements": "Achievements",
  "/downloads": "Downloads",
  "/sources": "Download sources",
  "/profile": "Profile",
  "/friends": "Friends",
  "/settings": "Settings",
};

export function TopBar() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const games = useAppStore((state) => state.games);
  const profile = useAppStore((state) => state.profile);
  const globalAchievements = useAppStore((state) => state.globalAchievements);
  const achievementsSeenAt = useAppStore((state) => state.achievementsSeenAt);
  const markAchievementsSeen = useAppStore((state) => state.markAchievementsSeen);
  const auth = useAppStore((state) => state.auth);
  const sync = useAppStore((state) => state.sync);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [scanning, setScanning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const title = location.pathname.startsWith("/game/") ? "Game details" : titles[location.pathname] ?? "Aether";
  const recentUnlocks = useMemo(
    () =>
      globalAchievements.filter(
        (achievement) =>
          achievement.unlockedAt &&
          achievement.unlockedAt > achievementsSeenAt &&
          Date.now() / 1000 - achievement.unlockedAt < 86400 * 7,
      ).length,
    [globalAchievements, achievementsSeenAt],
  );

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return games
      .filter((game) => game.title.toLowerCase().includes(normalized) || cleanGenres(game.genres).some((genre) => genre.toLowerCase().includes(normalized)))
      .slice(0, 6);
  }, [games, query]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setFocused(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  async function scanAchievements() {
    if (scanning) return;
    setScanning(true);
    try {
      const summary = await api.scanAchievements();
      await refreshAll();
      pushToast({
        kind: summary.newlyUnlocked > 0 ? "success" : "info",
        title:
          summary.newlyUnlocked > 0
            ? summary.newlyUnlocked === 1
              ? t("1 new achievement found")
              : t("{n} new achievements found", { n: summary.newlyUnlocked })
            : t("Achievement scan complete"),
        message: t("{files} files scanned · {games} games matched · {total} unlocked in total", {
          files: summary.filesScanned,
          games: summary.gamesMatched,
          total: summary.totalUnlocked,
        }),
        icon: "🔎",
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Scan failed"), message: String(error) });
    } finally {
      setScanning(false);
    }
  }

  async function openOverlay() {
    try {
      await api.toggleOverlay();
      pushToast({
        kind: "info",
        title: t("Overlay toggled"),
        message: t("Use Alt+X while in-game to bring the quick access overlay back."),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Overlay unavailable"), message: String(error) });
    }
  }

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.055] bg-[#07070d]/65 px-6 backdrop-blur-2xl">
      <HistoryNavButtons />
      <div className="w-40 shrink-0">
        <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-white/25">Aether</div>
        <div className="font-display text-[15px] font-semibold tracking-tight text-white/90">{t(title)}</div>
      </div>

      <div className="relative w-[340px] max-w-[40vw]">
        <div
          className={cx(
            "flex h-9 items-center gap-2 rounded-xl border bg-black/25 px-3 transition-all",
            focused ? "border-accent/40 bg-black/40 ring-2 ring-accent/10" : "border-white/[0.07]",
          )}
        >
          <Search size={14} className="text-white/30" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 140)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                if (results[0]) navigate(`/game/${results[0].id}`);
                else if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
                setQuery("");
                setFocused(false);
              }
              if (event.key === "Escape") {
                setQuery("");
                inputRef.current?.blur();
              }
            }}
            placeholder={t("Search library or Steam Store…")}
            className="min-w-0 flex-1 bg-transparent text-[12px] text-white/80 outline-none placeholder:text-white/25"
          />
          <span className="flex items-center gap-0.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[9px] text-white/30">
            <Command size={9} /> K
          </span>
        </div>

        {focused && query.trim().length > 0 && (
          <div className="glass-strong absolute left-0 right-0 top-11 overflow-hidden rounded-xl p-1.5">
            {results.length > 0 ? (
              results.map((game) => {
                const genres = cleanGenres(game.genres);
                return (
                  <button
                    key={game.id}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      navigate(`/game/${game.id}`);
                      setQuery("");
                      setFocused(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition hover:bg-white/[0.06]"
                  >
                    <img
                      src={assetUrl(game.coverUrl)}
                      alt=""
                      className="h-9 w-7 rounded-md border border-white/10 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-medium text-white/85">{game.title}</div>
                      <div className="truncate text-[9.5px] text-white/30">
                        {genres.length > 0 ? `${genres.slice(0, 2).join(" · ")} · ` : ""}
                        {timeAgo(game.lastPlayed)}
                      </div>
                    </div>
                    <span className="text-[9px] text-white/25">{game.achievementUnlocked}/{game.achievementTotal}</span>
                  </button>
                );
              })
            ) : (
              <button
                onMouseDown={(event) => {
                  event.preventDefault();
                  navigate(`/search?q=${encodeURIComponent(query.trim())}`);
                  setQuery("");
                  setFocused(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-[11.5px] text-white/45 transition hover:bg-white/[0.06]"
              >
                <Sparkles size={13} className="text-accent" /> {t("Search Steam Store for “{query}”", { query })}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex-1" />

      <div className="hidden items-center gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 lg:flex">
        <SyncIndicator
          online={sync?.online ?? auth?.server.online ?? false}
          pending={sync?.pending ?? auth?.pendingEvents ?? 0}
          guest={Boolean(auth?.offlineGuest && !auth?.authenticated)}
          error={sync?.lastError ?? auth?.server.error ?? null}
        />
      </div>

      <button
        onClick={() => void scanAchievements()}
        className="icon-btn group relative"
        title={t("Scan achievement folders")}
      >
        <RefreshCw size={15} className={cx("transition-transform", scanning ? "animate-spin text-accent" : "group-hover:rotate-90")} />
      </button>
      <button onClick={() => void openOverlay()} className="icon-btn" title={t("Toggle overlay (Alt+X)")}>
        <PictureInPicture2 size={15} />
      </button>
      <button
        onClick={() => {
          markAchievementsSeen();
          navigate("/achievements");
        }}
        className="icon-btn relative"
        title={t("Recent achievements")}
      >
        <Bell size={15} />
        {recentUnlocks > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[8px] font-bold text-white shadow-glow-sm">
            {recentUnlocks > 9 ? "9+" : recentUnlocks}
          </span>
        )}
      </button>
      <div className="mx-1 h-6 w-px bg-white/[0.07]" />
      <button
        onClick={() => navigate("/profile")}
        className="flex items-center gap-2 rounded-xl border border-transparent p-1 pr-2 transition hover:border-white/[0.08] hover:bg-white/[0.04]"
      >
        {profile?.avatarUrl ? (
          <span className="block h-7 w-7 shrink-0 overflow-hidden rounded-lg border border-white/10">
            <CoverImage src={profile.avatarUrl} crop={profile.avatarCrop} />
          </span>
        ) : (
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-accent/15 text-[10px] text-accent-soft">A</div>
        )}
        <span className="max-w-[100px] truncate text-[11px] font-medium text-white/60">{profile?.displayName ?? t("Player")}</span>
      </button>
    </header>
  );
}

function SyncIndicator({
  online,
  pending,
  guest,
  error,
}: {
  online: boolean;
  pending: number;
  guest: boolean;
  error: string | null;
}) {
  const { language, t } = useI18n();
  const eventsWord = (value: number): string => {
    if (language === "en") return value === 1 ? "event" : "events";
    const mod10 = value % 10;
    const mod100 = value % 100;
    if (mod10 === 1 && mod100 !== 11) return "событие";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "события";
    return "событий";
  };
  const label = online
    ? t("Сервер онлайн")
    : pending > 0
      ? t("Офлайн-режим (в очереди на синхронизацию: {n} {events})", {
          n: pending,
          events: eventsWord(pending),
        })
      : guest
        ? t("Офлайн-режим (гость)")
        : t("Офлайн-режим (сервер хоста сейчас выключен)");

  return (
    <span className="inline-flex items-center gap-2 leading-none" title={error ?? undefined}>
      <span className="relative flex h-1.5 w-1.5 shrink-0 items-center justify-center" aria-hidden="true">
        {online && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-50" />
        )}
        <span
          className={cx(
            "relative block h-1.5 w-1.5 rounded-full",
            online ? "bg-emerald-400" : "bg-amber-400",
          )}
        />
      </span>
      <span className="block max-w-[340px] truncate text-[9.5px] font-medium leading-none text-white/40">{label}</span>
    </span>
  );
}
