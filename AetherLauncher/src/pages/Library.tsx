import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Check,
  Clock3,
  Download,
  Gamepad2,
  Layers,
  LayoutGrid,
  List,
  Play,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trophy,
  Wand2,
} from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { AddGameModal } from "../components/AddGameModal";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader } from "../components/ui/PageHeader";
import { GameCard } from "../components/ui/GameCard";
import { ProgressRing } from "../components/ui/ProgressBar";
import { cleanGenres, completionPercent, cx, formatHours, timeAgo } from "../lib/format";
import { repackCounts } from "../lib/repacks";
import type { Game } from "../lib/types";
import { useI18n } from "../i18n/useI18n";

type Filter = "all" | "installed" | "setup" | "favorites";
type Sort = "recent" | "title" | "playtime" | "achievements";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All games" },
  { id: "installed", label: "Installed" },
  { id: "setup", label: "Needs setup" },
  { id: "favorites", label: "Favorites" },
];

export function LibraryPage() {
  const games = useAppStore((state) => state.games);
  const catalog = useAppStore((state) => state.catalog);
  const stats = useAppStore((state) => state.stats);
  const activeSession = useAppStore((state) => state.activeSession);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [addOpen, setAddOpen] = useState(false);
  const [steamBusy, setSteamBusy] = useState(false);

  const counts = useMemo(() => repackCounts(games, catalog), [games, catalog]);
  const isPlayable = (game: Game) => Boolean(game.exePath);

  const filtered = useMemo(() => {
    let list = games;
    if (query.trim()) {
      const normalized = query.toLowerCase();
      list = list.filter(
        (game) =>
          game.title.toLowerCase().includes(normalized) ||
          cleanGenres(game.genres).some((genre) => genre.toLowerCase().includes(normalized)) ||
          game.developer.toLowerCase().includes(normalized),
      );
    }
    if (filter === "installed") list = list.filter((game) => Boolean(game.exePath));
    if (filter === "setup") list = list.filter((game) => !game.exePath);
    if (filter === "favorites") list = list.filter((game) => game.favorite);
    return [...list].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "playtime") return b.totalPlaySeconds - a.totalPlaySeconds;
      if (sort === "achievements") return completionPercent(b) - completionPercent(a);
      return (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || b.addedAt - a.addedAt;
    });
  }, [games, query, filter, sort]);

  async function importSteam() {
    setSteamBusy(true);
    try {
      const summary = await api.scanSteamLibrary();
      await refreshAll();
      if (summary.found === 0) {
        pushToast({
          kind: "info",
          title: t("Steam library not found"),
          message: t("Aether could not find a Steam installation with installed games on this PC."),
        });
        return;
      }
      pushToast({
        kind: "success",
        title: t("Steam library imported"),
        message: t("{games} games · {imported} new · {updated} refreshed", {
          games: summary.imported + summary.updated,
          imported: summary.imported,
          updated: summary.updated,
        }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Steam import failed"), message: String(error) });
    } finally {
      setSteamBusy(false);
    }
  }

  async function play(game: Game) {
    if (activeSession) {
      pushToast({ kind: "info", title: t("A game is already running"), message: t("Stop the current session first.") });
      return;
    }
    if (!game.exePath) {
      pushToast({ kind: "info", title: t("Attach an executable first"), message: t("Link the game's .exe to start tracking playtime.") });
      navigate(`/game/${game.id}`);
      return;
    }
    try {
      await api.launchGame(game.id);
      await refreshAll();
      pushToast({ kind: "success", title: t("Launching {title}", { title: game.title }), message: t("Aether is tracking this session.") });
    } catch (error) {
      pushToast({ kind: "error", title: t("Launch failed"), message: t(String(error)) });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("Collection")}
        title={t("Your library")}
        description={t("{count} worlds · {hours} played · {achievements} achievements unlocked", {
          count: games.length,
          hours: formatHours(stats?.totalPlaySeconds ?? 0),
          achievements: stats?.achievementsUnlocked ?? 0,
        })}
        actions={
          <>
            <Button variant="secondary" loading={steamBusy} icon={<RefreshCw size={15} />} onClick={() => void importSteam()}>
              {t("Import from Steam")}
            </Button>
            <Button variant="secondary" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
              {t("Add installed game")}
            </Button>
            <Button variant="primary" icon={<Download size={15} />} onClick={() => navigate("/sources")}>
              {t("Add from source")}
            </Button>
          </>
        }
      />

      <div className="glass flex flex-wrap items-center gap-2 rounded-xl p-2.5">
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-3">
          <Search size={14} className="text-white/30" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Filter your library…")}
            className="w-full bg-transparent text-[12px] text-white/80 outline-none placeholder:text-white/25"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {filters.map((entry) => (
            <button
              key={entry.id}
              onClick={() => setFilter(entry.id)}
              className={cx(
                "rounded-lg border px-3 py-1.5 text-[10.5px] font-medium transition",
                filter === entry.id
                  ? "border-accent/35 bg-accent/15 text-accent-soft"
                  : "border-transparent text-white/35 hover:bg-white/[0.04] hover:text-white/65",
              )}
            >
              {t(entry.label)}
              <span className="ml-1.5 text-[9px] opacity-50">
                {entry.id === "all"
                  ? games.length
                  : entry.id === "installed"
                    ? games.filter((game) => game.exePath).length
                    : entry.id === "setup"
                      ? games.filter((game) => !game.exePath).length
                      : games.filter((game) => game.favorite).length}
              </span>
            </button>
          ))}
        </div>
        <div className="h-5 w-px bg-white/[0.07]" />
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as Sort)}
          className="h-8 rounded-lg border border-white/[0.07] bg-black/25 px-2 text-[10.5px] text-white/55 outline-none"
        >
          <option value="recent" className="bg-[#0c0c16]">{t("Recently played")}</option>
          <option value="title" className="bg-[#0c0c16]">{t("Title A–Z")}</option>
          <option value="playtime" className="bg-[#0c0c16]">{t("Most played")}</option>
          <option value="achievements" className="bg-[#0c0c16]">{t("Best completion")}</option>
        </select>
        <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.06] bg-black/20 p-0.5">
          <button
            onClick={() => setView("grid")}
            className={cx("grid h-7 w-7 place-items-center rounded-md transition", view === "grid" ? "bg-white/[0.08] text-white" : "text-white/30 hover:text-white/60")}
          >
            <LayoutGrid size={13} />
          </button>
          <button
            onClick={() => setView("list")}
            className={cx("grid h-7 w-7 place-items-center rounded-md transition", view === "list" ? "bg-white/[0.08] text-white" : "text-white/30 hover:text-white/60")}
          >
            <List size={13} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        games.length === 0 ? (
          <EmptyState
            icon={<Gamepad2 size={24} />}
            title={t("Your library is waiting")}
            description={t("Add a game you already own or connect a download source to fill your library.")}
            action={
              <Button variant="primary" icon={<Plus size={14} />} onClick={() => setAddOpen(true)}>
                {t("Add installed game")}
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Search size={22} />}
            title={t("No games match these filters")}
            description={t("Clear the search or choose a different category.")}
            action={
              <Button variant="secondary" onClick={() => { setQuery(""); setFilter("all"); }}>
                {t("Reset filters")}
              </Button>
            }
          />
        )
      ) : view === "grid" ? (
        <motion.div layout className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {filtered.map((game, index) => (
            <GameCard
              key={game.id}
              game={game}
              index={index}
              repackCount={counts.get(game.id) ?? 0}
              onPlay={() => void play(game)}
              playable={isPlayable(game)}
            />
          ))}
        </motion.div>
      ) : (
        <div className="space-y-1.5">
          {filtered.map((game) => {
            const percent = completionPercent(game);
            const genres = cleanGenres(game.genres);
            return (
              <motion.div
                key={game.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="group flex cursor-pointer items-center gap-3.5 rounded-xl border border-white/[0.05] bg-white/[0.02] p-2.5 transition hover:border-accent/25 hover:bg-white/[0.04]"
                onClick={() => navigate(`/game/${game.id}`)}
              >
                <img
                  src={assetUrl(game.coverUrl)}
                  alt=""
                  className="h-14 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                />
                <div className="min-w-0 flex-[2]">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-[13px] font-semibold text-white">{game.title}</h3>
                    {game.favorite && <Star size={10} className="shrink-0 text-amber-300" fill="currentColor" />}
                    {(counts.get(game.id) ?? 0) > 0 && (
                      <span className="flex shrink-0 items-center gap-0.5 rounded bg-cyan-400/10 px-1 py-0.5 text-[8.5px] text-cyan-200/80">
                        <Layers size={8} /> {counts.get(game.id)}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-white/30">
                    {genres.length > 0 ? `${genres.join(" · ")} · ` : ""}
                    {game.exePath ? t("Ready to play") : t("Executable not linked")}
                  </div>
                </div>
                <div className="hidden flex-1 items-center gap-1.5 text-[10px] text-white/35 md:flex">
                  <Clock3 size={11} /> {formatHours(game.totalPlaySeconds)}
                </div>
                <div className="hidden flex-1 items-center gap-1.5 text-[10px] text-white/35 lg:flex">
                  <Trophy size={11} /> {game.achievementUnlocked}/{game.achievementTotal}
                </div>
                <div className="hidden w-24 text-[10px] text-white/30 xl:block">{timeAgo(game.lastPlayed)}</div>
                <ProgressRing value={percent} size={32} stroke={2.5} />
                {isPlayable(game) && (
                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      void play(game);
                    }}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-white/50 transition hover:bg-accent hover:text-white"
                  >
                    <Play size={12} fill="currentColor" className="ml-0.5" />
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {games.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-2.5 text-[10px] text-white/25">
          <span className="flex items-center gap-1.5">
            <Check size={10} className="text-emerald-400" /> {t("All progress stored locally in SQLite")}
          </span>
          <span>{t("{shown} of {total} shown", { shown: filtered.length, total: games.length })}</span>
        </div>
      )}

      <AddGameModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
