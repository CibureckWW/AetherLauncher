import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Cpu,
  Download,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  Lock,
  MonitorCheck,
  Play,
  RefreshCw,
  Save,
  Square,
  Star,
  StickyNote,
  Trash2,
  Trophy,
} from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { AddGameModal } from "../components/AddGameModal";
import { InstallModal } from "../components/InstallModal";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/PageHeader";
import { AchievementIcon } from "../components/ui/AchievementIcon";
import { ProgressBar, ProgressRing } from "../components/ui/ProgressBar";
import {
  cleanGenres,
  completionPercent,
  cx,
  elapsed,
  formatBytes,
  formatDate,
  formatHours,
  isPlaceholderCredit,
  needsGameDetails,
  realDescription,
  timeAgo,
} from "../lib/format";
import { getRepackIndex, findRepacks } from "../lib/repacks";
import type { Achievement, AchievementSourceInfo, CatalogEntry, CatalogGame, Game, Note, SessionInfo } from "../lib/types";
import { useI18n } from "../i18n/useI18n";

type Tab = "overview" | "achievements" | "notes" | "sessions";

// One schema request per game per session: opening the page repeatedly must not
// hammer Steam, while the first open still fills in missing definitions.
const schemasRequested = new Set<string>();
// One lazy Steam Store metadata refresh per game per session, for rows that
// still have placeholder description/credits or no genres.
const storeDetailsRequested = new Set<string>();

export function GameDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const games = useAppStore((state) => state.games);
  const catalog = useAppStore((state) => state.catalog);
  const activeSession = useAppStore((state) => state.activeSession);
  const achievementVersion = useAppStore((state) => state.achievementVersion);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const { t } = useI18n();
  const [game, setGame] = useState<Game | null>(games.find((entry) => entry.id === id) ?? null);
  const [tab, setTab] = useState<Tab>("overview");
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [linkOpen, setLinkOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [note, setNoteState] = useState("");
  const [noteLoaded, setNoteLoaded] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [repackItem, setRepackItem] = useState<CatalogGame | null>(null);
  const [repackLoadingId, setRepackLoadingId] = useState<string | null>(null);
  const [appIdDraft, setAppIdDraft] = useState("");
  const [appIdBusy, setAppIdBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [sourceInfo, setSourceInfo] = useState<AchievementSourceInfo | null>(null);

  useEffect(() => {
    const local = games.find((entry) => entry.id === id);
    if (local) setGame(local);
  }, [games, id]);

  useEffect(() => {
    setAppIdDraft(game?.appId ?? "");
  }, [game?.id, game?.appId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setDescriptionExpanded(false);
    void (async () => {
      try {
        const [fetchedGame, fetchedAchievements, fetchedNote, fetchedSessions, fetchedSource] = await Promise.all([
          api.getGame(id),
          api.listAchievements(id),
          api.getNotes(id),
          api.listSessions(id),
          api.achievementSource(id),
        ]);
        if (cancelled) return;
        setGame(fetchedGame);
        setAchievements(fetchedAchievements);
        setNoteState(fetchedNote?.content ?? "");
        setNoteLoaded(true);
        setSessions(fetchedSessions);
        setSourceInfo(fetchedSource);
        if (needsGameDetails(fetchedGame) && !storeDetailsRequested.has(id)) {
          storeDetailsRequested.add(id);
          void api
            .refreshGameDetails(id)
            .then((refreshed) => {
              if (!cancelled) setGame(refreshed);
            })
            .catch(console.error);
        }
        // Library-only lazy schema: fetch achievements the first time the game
        // page is opened instead of doing it for the whole catalog.
        if (fetchedAchievements.length === 0 && !schemasRequested.has(id)) {
          schemasRequested.add(id);
          void api
            .syncGameAchievements(id)
            .then(async (summary) => {
              if (cancelled || summary.total === 0) return;
              setAchievements(await api.listAchievements(id));
              setGame(await api.getGame(id));
            })
            .catch(console.error);
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) setGame(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!game) return;
    void api.listAchievements(id).then(setAchievements).catch(console.error);
    void api.listSessions(id).then(setSessions).catch(console.error);
    void api.achievementSource(id).then(setSourceInfo).catch(console.error);
  }, [game?.id, achievementVersion, activeSession?.sessionId]);

  useEffect(() => {
    if (!noteLoaded) return;
    const timer = window.setTimeout(() => {
      void api
        .saveNote(id, note)
        .then((saved: Note) => setSavedAt(saved.updatedAt))
        .catch(console.error);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [note, noteLoaded, id]);

  const percent = useMemo(() => (game ? completionPercent(game) : 0), [game]);
  const repacks = useMemo(() => {
    if (!game) return [] as CatalogEntry[];
    return findRepacks(game, getRepackIndex(catalog));
  }, [game, catalog]);
  const unlockedCount = achievements.filter((achievement) => achievement.unlocked).length;
  // Sidebar: newest unlocks first so the featured achievement is fresh.
  const unlockedAchievements = useMemo(
    () =>
      achievements
        .filter((achievement) => achievement.unlocked)
        .sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0)),
    [achievements],
  );
  // Achievements window: unlocked rows first, locked rows stay in schema order
  // (Array.prototype.sort is stable) and are shown greyed out, Steam-style.
  const sortedAchievements = useMemo(
    () => [...achievements].sort((a, b) => Number(b.unlocked) - Number(a.unlocked)),
    [achievements],
  );
  const progressPercent =
    achievements.length > 0 ? (unlockedCount / achievements.length) * 100 : percent;
  const featuredAchievement = unlockedAchievements[0] ?? null;
  const extraUnlocked = unlockedAchievements.slice(1);
  const shownUnlocked = extraUnlocked.length > 10 ? extraUnlocked.slice(0, 8) : extraUnlocked.slice(0, 10);
  const moreUnlockedCount = extraUnlocked.length - shownUnlocked.length;
  const isRunning = activeSession?.gameId === game?.id;
  const otherRunning = activeSession && activeSession.gameId !== game?.id;
  const installed = Boolean(game?.exePath);
  const playable = installed;

  async function play() {
    if (!game) return;
    if (activeSession) {
      pushToast({ kind: "info", title: t("A game is already running"), message: t("Stop {title} before launching another game.", { title: activeSession.title }) });
      return;
    }
    if (!game.exePath) {
      setLinkOpen(true);
      return;
    }
    try {
      await api.launchGame(game.id);
      await refreshAll();
      pushToast({ kind: "success", title: t("Launching {title}", { title: game.title }), message: t("Session tracker started.") });
    } catch (error) {
      pushToast({ kind: "error", title: t("Launch failed"), message: t(String(error)) });
    }
  }

  async function stop() {
    try {
      await api.stopGame();
      await refreshAll();
      pushToast({ kind: "info", title: t("Session saved"), message: t("Playtime and achievements are up to date.") });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not stop game"), message: String(error) });
    }
  }

  async function toggleFavorite() {
    if (!game) return;
    try {
      const updated = await api.toggleFavorite(game.id);
      setGame(updated);
      await refreshAll();
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not update favorite"), message: String(error) });
    }
  }

  async function scan() {
    setScanning(true);
    try {
      const summary = await api.scanAchievements(game?.id);
      await refreshAll();
      setAchievements(await api.listAchievements(id));
      void api.achievementSource(id).then(setSourceInfo).catch(console.error);
      pushToast({
        kind: summary.newlyUnlocked ? "success" : "info",
        title: summary.newlyUnlocked
          ? summary.newlyUnlocked > 1
            ? t("{n} new unlocks", { n: summary.newlyUnlocked })
            : t("{n} new unlock", { n: summary.newlyUnlocked })
          : t("No new unlocks found"),
        message: t("{n} files scanned for this game.", { n: summary.filesScanned }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Scan failed"), message: String(error) });
    } finally {
      setScanning(false);
    }
  }

  async function syncSchema() {
    setSyncing(true);
    try {
      const summary = await api.syncGameAchievements(id);
      // Updating the schema should immediately pick up progress already
      // written by the emulator, so rescan the profile folders too.
      await api.scanAchievements(id);
      setAchievements(await api.listAchievements(id));
      setGame(await api.getGame(id));
      setSourceInfo(await api.achievementSource(id));
      await refreshAll();
      pushToast({
        kind: summary.total > 0 ? "success" : "info",
        title: summary.total > 0 ? t("Achievement schema updated") : t("No achievement schema found"),
        message:
          summary.total > 0
            ? t("{n} achievements · Steam AppID {id}", { n: summary.total, id: summary.appId ?? "—" })
            : t("Add a Steam AppID manually or install a build with emulator achievement files."),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not sync achievements"), message: String(error) });
    } finally {
      setSyncing(false);
    }
  }

  async function saveAppId(detect: boolean) {
    setAppIdBusy(true);
    try {
      let total = 0;
      if (detect) {
        const found = await api.detectGameAppId(id);
        if (!found) {
          pushToast({ kind: "info", title: t("AppID not found"), message: t("Enter the AppID manually.") });
          return;
        }
        setAppIdDraft(found);
        total = (await api.syncGameAchievements(id)).total;
      } else {
        const value = appIdDraft.trim();
        if (!/^\d+$/.test(value)) {
          pushToast({ kind: "error", title: t("Invalid AppID"), message: t("Steam AppID must be numeric.") });
          return;
        }
        // The command already reloads the schema after saving.
        total = (await api.setGameAppId(id, value)).achievementTotal;
      }
      setGame(await api.getGame(id));
      setAchievements(await api.listAchievements(id));
      void api.achievementSource(id).then(setSourceInfo).catch(console.error);
      storeDetailsRequested.delete(id);
      void api
        .refreshGameDetails(id)
        .then((refreshed) => setGame(refreshed))
        .catch(console.error);
      await refreshAll();
      pushToast({
        kind: total > 0 ? "success" : "info",
        title: t("Steam AppID saved"),
        message: t("{n} achievements loaded.", { n: total }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not save AppID"), message: String(error) });
    } finally {
      setAppIdBusy(false);
    }
  }

  async function openRepack(entry: CatalogEntry) {
    if (repackLoadingId) return;
    setRepackLoadingId(entry.id);
    try {
      setRepackItem(await api.getCatalogGame(entry.id));
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not load repack"), message: String(error) });
    } finally {
      setRepackLoadingId(null);
    }
  }

  async function removeGame() {
    if (!game || !window.confirm(t("Remove “{title}” from your library? Achievements and sessions for it will be deleted.", { title: game.title }))) return;
    try {
      await api.removeGame(game.id);
      await refreshAll();
      pushToast({ kind: "info", title: t("Game removed"), message: game.title });
      navigate("/library");
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not remove game"), message: String(error) });
    }
  }

  const genres = useMemo(() => cleanGenres(game?.genres), [game?.genres]);
  const developer = game && !isPlaceholderCredit(game.developer) ? game.developer.trim() : "";
  const publisher = game && !isPlaceholderCredit(game.publisher) ? game.publisher.trim() : "";
  const metaParts = [
    developer,
    publisher && publisher !== developer ? publisher : "",
    genres.join(" / "),
  ].filter(Boolean);
  const description = realDescription(game?.description);
  const hasRequirements = Boolean(game?.requirements.minimum.trim() || game?.requirements.recommended.trim());
  const descriptionIsLong =
    description.length > 420 || description.split("\n").filter((line) => line.trim()).length > 7;
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

  if (loading && !game) {
    return (
      <div className="grid h-[60vh] place-items-center">
        <Loader2 size={22} className="animate-spin text-accent" />
      </div>
    );
  }

  if (!game) {
    return (
      <EmptyState
        icon={<Gamepad2 size={24} />}
        title={t("Game not found")}
        description={t("It may have been removed from your library.")}
        action={<Button onClick={() => navigate("/library")}>{t("Back to library")}</Button>}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-ink-900">
        <img src={assetUrl(game.bannerUrl || game.coverUrl)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#06060c] via-[#06060c]/85 to-[#06060c]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06060c] via-transparent to-black/20" />
        <div className="relative flex flex-wrap items-end gap-6 p-6 pt-8">
          <button
            onClick={() => navigate(-1)}
            className="absolute left-5 top-5 flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[10px] text-white/55 backdrop-blur transition hover:bg-black/55 hover:text-white"
          >
            <ArrowLeft size={12} /> {t("Back")}
          </button>
          <div className="absolute right-5 top-5 flex items-center gap-2">
            <button onClick={() => void toggleFavorite()} className={cx("icon-btn", game.favorite && "border-amber-300/30 bg-amber-300/10 text-amber-300")}>
              <Star size={15} fill={game.favorite ? "currentColor" : "none"} />
            </button>
            <button onClick={() => void removeGame()} className="icon-btn hover:border-rose-400/25 hover:bg-rose-500/10 hover:text-rose-300">
              <Trash2 size={15} />
            </button>
          </div>

          <div className="mt-8 w-[148px] shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-[0_20px_60px_-20px_rgba(0,0,0,.9)]">
            <img src={assetUrl(game.coverUrl)} alt={game.title} className="aspect-[3/4] w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className={cx(
                  "chip py-1",
                  isRunning
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                    : game.exePath
                      ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300/80"
                      : "border-amber-400/20 bg-amber-400/[0.07] text-amber-200/80",
                )}
              >
                <span className={cx("h-1.5 w-1.5 rounded-full", isRunning ? "animate-pulse bg-emerald-300" : game.exePath ? "bg-emerald-400" : "bg-amber-400")} />
                {isRunning ? t("In game") : game.exePath ? t("Ready to play") : t("Executable required")}
              </span>
              <span className="chip py-1">{game.sourceId ?? t("Local library")}</span>
              {game.catalogUid && <span className="chip py-1">{t("catalog entry")}</span>}
            </div>
            <h1 className="font-display text-[38px] font-semibold leading-[1.05] tracking-[-0.03em] text-white">{game.title}</h1>
            {metaParts.length > 0 && (
              <p className="mt-1.5 text-[11px] text-white/40">{metaParts.join(" · ")}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {isRunning ? (
                <Button variant="danger" size="lg" icon={<Square size={14} fill="currentColor" />} onClick={() => void stop()}>
                  {t("Stop session")}
                </Button>
              ) : playable ? (
                <Button variant="primary" size="lg" icon={<Play size={16} fill="currentColor" />} onClick={() => void play()} disabled={Boolean(otherRunning)}>
                  {t("Play now")}
                </Button>
              ) : null}
              {!game.exePath && (
                <Button variant="secondary" size="lg" icon={<Link2 size={15} />} onClick={() => setLinkOpen(true)}>
                  {t("Link executable")}
                </Button>
              )}
            </div>
            {isRunning && activeSession && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.06] px-2.5 py-1.5 text-[10px] text-emerald-200/80">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                {t("Live session · {time}", { time: elapsed(activeSession.startedAt) })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        {[
          { label: t("Playtime"), value: formatHours(game.totalPlaySeconds), sub: t("{n} sessions", { n: game.playCount }), icon: Clock3 },
          { label: t("Achievements"), value: `${game.achievementUnlocked}/${game.achievementTotal}`, sub: t("{percent}% complete", { percent }), icon: Trophy },
          { label: t("Last played"), value: game.lastPlayed ? timeAgo(game.lastPlayed) : t("Never"), sub: game.lastPlayed ? formatDate(game.lastPlayed) : t("Ready when you are"), icon: CalendarDays },
          { label: t("Install size"), value: formatBytes(game.sizeBytes), sub: game.exePath ? t("On this PC") : t("Metadata only"), icon: HardDrive },
        ].map((entry) => (
          <div key={entry.label} className="glass flex items-center gap-3 rounded-xl px-4 py-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-accent-soft">
              <entry.icon size={14} />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-[14px] font-semibold text-white">{entry.value}</div>
              <div className="text-[8.5px] uppercase tracking-[0.12em] text-white/25">{entry.label} · {entry.sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1 border-b border-white/[0.055]">
        {[
          { id: "overview" as Tab, label: t("Overview"), icon: MonitorCheck, count: undefined },
          { id: "achievements" as Tab, label: t("Achievements"), icon: Trophy, count: `${unlockedCount}/${achievements.length}` },
          { id: "notes" as Tab, label: t("Notes"), icon: StickyNote, count: note.trim() ? t("saved") : undefined },
          { id: "sessions" as Tab, label: t("Sessions"), icon: ListChecks, count: sessions.length },
        ].map((entry) => (
          <button
            key={entry.id}
            onClick={() => setTab(entry.id)}
            className={cx(
              "relative flex items-center gap-1.5 px-4 py-3 text-[11.5px] font-medium transition",
              tab === entry.id ? "text-white" : "text-white/35 hover:text-white/70",
            )}
          >
            <entry.icon size={13} />
            {entry.label}
            {entry.count !== undefined && <span className="text-[9px] text-white/25">{entry.count}</span>}
            {tab === entry.id && <motion.span layoutId="game-tab" className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-accent shadow-glow-sm" />}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
          {tab === "overview" && (
            <div className="game-overview-layout">
              {/* Main column: Installation → About / System requirements → Repacks & downloads */}
              <div className="min-w-0 space-y-5">
                <section className="glass min-w-0 rounded-2xl p-5">
                  <h2 className="section-title">{t("Installation")}</h2>
                  <div className="mt-3 space-y-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                      <span
                        className={cx(
                          "chip py-0.5 text-[9.5px]",
                          game.exePath
                            ? "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300/80"
                            : "border-amber-400/20 bg-amber-400/[0.06] text-amber-200/80",
                        )}
                      >
                        <span className={cx("h-1.5 w-1.5 rounded-full", game.exePath ? "bg-emerald-400" : "bg-amber-400")} />
                        {game.exePath ? t("Installed · tracked") : t("Metadata only")}
                      </span>
                      <span className="text-white/30">
                        {t("Source")}: <span className="text-white/60">{game.sourceId ?? t("Manual")}</span>
                      </span>
                      <span className="text-white/30">
                        {t("Added")}: <span className="text-white/60">{formatDate(game.addedAt)}</span>
                      </span>
                    </div>
                    <Detail label={t("Executable")} value={game.exePath ?? t("Not linked")} mono />
                    <Detail label={t("Folder")} value={game.installDir ?? "—"} mono />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" icon={<FolderOpen size={13} />} onClick={() => void api.revealPath(game.installDir || game.exePath || "")}>
                      {t("Open folder")}
                    </Button>
                    <Button variant="secondary" size="sm" icon={<Link2 size={13} />} onClick={() => setLinkOpen(true)}>
                      {game.exePath ? t("Change .exe") : t("Link .exe")}
                    </Button>
                  </div>
                </section>

                <div className="game-info-cards">
                  <section className="glass min-w-0 rounded-2xl p-5">
                    <h2 className="section-title">{t("About this game")}</h2>
                    <div className="relative mt-2">
                      <p
                        className={cx(
                          "whitespace-pre-line break-words text-[12.5px] leading-relaxed text-white/55",
                          descriptionIsLong && !descriptionExpanded && "max-h-[210px] overflow-hidden",
                        )}
                      >
                        {description || t("No description provided.")}
                      </p>
                      {descriptionIsLong && !descriptionExpanded && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0c0c16] to-transparent" />
                      )}
                    </div>
                    {descriptionIsLong && (
                      <button
                        type="button"
                        onClick={() => setDescriptionExpanded((value) => !value)}
                        className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-medium text-accent-soft transition hover:text-white"
                      >
                        {descriptionExpanded ? t("Show less") : t("Read more")}
                        {descriptionExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                      </button>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {genres.map((genre) => (
                        <span key={genre} className="chip">{genre}</span>
                      ))}
                      {game.appId && <span className="chip">{t("Steam AppID {id}", { id: game.appId })}</span>}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                      <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-white/30">
                        {t("Steam AppID")}
                      </span>
                      <input
                        value={appIdDraft}
                        onChange={(event) => setAppIdDraft(event.target.value.replace(/[^\d]/g, ""))}
                        inputMode="numeric"
                        placeholder="286690"
                        className="h-7 w-24 rounded-md border border-white/[0.08] bg-black/30 px-2 text-[11px] text-white/80 outline-none focus:border-accent/40"
                      />
                      <Button size="sm" variant="secondary" loading={appIdBusy} onClick={() => void saveAppId(false)}>
                        {t("Save AppID")}
                      </Button>
                      <Button size="sm" variant="ghost" loading={appIdBusy} onClick={() => void saveAppId(true)}>
                        {t("Auto-detect")}
                      </Button>
                    </div>
                  </section>

                  <section className="glass min-w-0 rounded-2xl p-5">
                    <h2 className="section-title flex items-center gap-2">
                      <Cpu size={15} className="text-accent-soft" /> {t("System requirements")}
                    </h2>
                    {hasRequirements ? (
                      <div className="game-req-grid mt-3">
                        <div className="min-w-0 rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
                          <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">{t("Minimum")}</div>
                          <p className="mt-1.5 whitespace-pre-line break-words text-[11.5px] leading-relaxed text-white/55">
                            {game.requirements.minimum || t("Not specified")}
                          </p>
                        </div>
                        <div className="min-w-0 rounded-xl border border-accent/15 bg-accent/[0.04] p-4">
                          <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-accent-soft/70">{t("Recommended")}</div>
                          <p className="mt-1.5 whitespace-pre-line break-words text-[11.5px] leading-relaxed text-white/55">
                            {game.requirements.recommended || t("Not specified")}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] leading-relaxed text-white/35">{t("No system requirements provided.")}</p>
                    )}
                  </section>
                </div>

                <section className="glass min-w-0 rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="section-title flex items-center gap-2">
                      <Layers size={15} className="text-accent-soft" /> {t("Repacks & downloads")}
                    </h2>
                    <span className="chip py-0.5 text-[9px]">{repacks.length}</span>
                  </div>
                  {repacks.length === 0 ? (
                    <div className="mt-3 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
                      <p className="text-[10.5px] leading-relaxed text-white/35">
                        {t("No repacks found in connected sources. Connect FitGirl, GOG, Xatab, Online-Fix, EMPRESS, SteamRip or RuTracker to see release availability here.")}
                      </p>
                      <button
                        onClick={() => navigate("/sources")}
                        className="mt-2 text-[10.5px] font-medium text-accent-soft hover:underline"
                      >
                        {t("Connect repack sources")}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 max-h-64 space-y-1.5 overflow-auto pr-1">
                      {repacks.map((item) => {
                        const date = item.releaseDate ? Date.parse(item.releaseDate) : NaN;
                        return (
                          <button
                            key={item.id}
                            onClick={() => void openRepack(item)}
                            disabled={repackLoadingId !== null}
                            className="flex w-full items-center gap-2.5 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-2 text-left transition hover:border-accent/30 hover:bg-accent/[0.06] disabled:cursor-wait disabled:opacity-70"
                          >
                            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent/10 text-accent-soft">
                              {repackLoadingId === item.id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[10.5px] font-medium text-white/75" title={item.title}>
                                {item.title}
                              </div>
                              <div className="truncate text-[9px] text-white/30">
                                {item.sourceName}
                                {" · "}
                                {item.sizeBytes > 0 ? formatBytes(item.sizeBytes) : t("size unknown")}
                                {Number.isFinite(date) ? ` · ${formatDate(date / 1000)}` : ""}
                              </div>
                            </div>
                            <span className="shrink-0 rounded border border-cyan-300/20 bg-cyan-400/10 px-1.5 py-0.5 text-[8px] uppercase tracking-wide text-cyan-100/80">
                              {item.downloadKind === "magnet" ? t("torrent") : t("direct")}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Right rail: vertical Steam-style achievement progress */}
              <aside className="min-w-0 space-y-5">
                <section
                  role="button"
                  tabIndex={0}
                  aria-label={t("Open achievements")}
                  onClick={() => setTab("achievements")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setTab("achievements");
                    }
                  }}
                  className="glass group cursor-pointer rounded-2xl p-5 text-left transition hover:border-accent/30 hover:bg-white/[0.035] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="section-title flex items-center gap-2">
                      <Trophy size={15} className="text-accent-soft" /> {t("Achievements")}
                    </h2>
                    <ChevronRight size={14} className="shrink-0 text-white/25 transition group-hover:translate-x-0.5 group-hover:text-accent-soft" />
                  </div>
                  <p className="mt-2 text-[10.5px] text-white/40">
                    {achievements.length > 0
                      ? t("You have {unlocked} of {total} ({percent}%)", {
                          unlocked: unlockedCount,
                          total: achievements.length,
                          percent: Math.round(progressPercent),
                        })
                      : t("No achievement definitions found")}
                  </p>
                  <ProgressBar value={progressPercent} className="mt-2" />
                  {featuredAchievement ? (
                    <>
                      <div className="mt-4 flex items-start gap-3">
                        <AchievementIcon achievement={featuredAchievement} size="lg" />
                        <div className="min-w-0 flex-1">
                          <div className="break-words text-[12px] font-semibold leading-snug text-white/85">
                            {featuredAchievement.title}
                          </div>
                          {featuredAchievement.description && (
                            <p className="mt-1 line-clamp-3 break-words text-[10px] leading-relaxed text-white/40">
                              {featuredAchievement.description}
                            </p>
                          )}
                        </div>
                      </div>
                      {(shownUnlocked.length > 0 || moreUnlockedCount > 0) && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {shownUnlocked.map((achievement) => (
                            <AchievementIcon
                              key={achievement.id}
                              achievement={achievement}
                              size="sm"
                            />
                          ))}
                          {moreUnlockedCount > 0 && (
                            <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-[10.5px] font-semibold text-white/50">
                              +{moreUnlockedCount}
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.06] bg-white/[0.03] text-white/25">
                        <Trophy size={15} />
                      </div>
                      <p className="text-[10px] leading-relaxed text-white/35">
                        {achievements.length > 0
                          ? t("No achievements unlocked yet. Open the list to see all achievements.")
                          : t("Install the game, or add a source with achievement definitions. Aether will merge local unlock files automatically.")}
                      </p>
                    </div>
                  )}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.055] pt-3 text-[10px]">
                    <span className="truncate text-white/30">
                      {achievements.length > 0
                        ? t("{n} remaining", { n: Math.max(0, achievements.length - unlockedCount) })
                        : ""}
                    </span>
                    <span className="shrink-0 font-medium text-accent-soft group-hover:underline">
                      {t("View all achievements")}
                    </span>
                  </div>
                </section>

                <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-3.5 text-[10px] leading-relaxed text-white/35">
                  <span className="flex items-center gap-1.5 font-medium text-emerald-300/80"><Check size={11} /> {t("No DRM required")}</span>
                  {t("Aether launches your executable directly and tracks sessions locally. Nothing is uploaded, and no ownership check is performed.")}
                </div>
              </aside>
            </div>
          )}

          {tab === "achievements" && (
            <div className="glass rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="section-title">{t("Achievements")}</h2>
                  <p className="mt-0.5 text-[10.5px] text-white/30">
                    {t("Read from local emulator folders automatically — no manual toggles.")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" loading={syncing} icon={<Download size={13} />} onClick={() => void syncSchema()}>
                    {t("Refresh schema")}
                  </Button>
                  <Button variant="secondary" size="sm" loading={scanning} icon={<RefreshCw size={13} />} onClick={() => void scan()}>
                    {t("Scan folders")}
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 rounded-xl border border-white/[0.05] bg-black/20 p-3.5 text-[10px] sm:grid-cols-2">
                <div>
                  <div className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-white/25">{t("Steam AppID")}</div>
                  <div className="mt-1 flex items-center gap-2 text-white/60">
                    <span className="font-medium text-white/80">{sourceInfo?.appId ?? game?.appId ?? "—"}</span>
                    {sourceInfo?.appIdSource && (
                      <span className="truncate text-white/30">{t("from {file}", { file: sourceInfo.appIdSource.split(/[\\/]/).pop() ?? "" })}</span>
                    )}
                    <button onClick={() => setTab("overview")} className="text-accent-soft hover:underline">
                      {t("Change AppID")}
                    </button>
                  </div>
                </div>
                <div>
                  <div className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-white/25">{t("Tracking source")}</div>
                  <div className="mt-1 truncate text-white/60">
                    {sourceInfo?.launcher
                      ? t("Emulator launcher · {file}", { file: sourceInfo.launcher.split(/[\\/]/).pop() ?? "" })
                      : sourceInfo?.trackingSources[0] ?? t("No emulator profile files yet.")}
                  </div>
                </div>
                {sourceInfo && sourceInfo.files.length > 0 && (
                  <div className="truncate text-white/35 sm:col-span-2">
                    {t("{n} profile files found", { n: sourceInfo.files.length })}:{" "}
                    <span className="text-white/25">{sourceInfo.files.map((file) => file.split(/[\\/]/).pop()).join(", ")}</span>
                  </div>
                )}
                {sourceInfo?.warning && (
                  <div className="text-amber-300/70 sm:col-span-2">{t(sourceInfo.warning)}</div>
                )}
              </div>

              <div className="my-4 flex items-center gap-3 rounded-xl border border-white/[0.05] bg-black/20 p-3.5">
                <ProgressRing value={progressPercent} size={52} stroke={3.5} />
                <div className="flex-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-white/50">{t("{n} unlocked", { n: unlockedCount })}</span>
                    <span className="text-white/30">{t("{n} remaining", { n: achievements.length - unlockedCount })}</span>
                  </div>
                  <ProgressBar value={progressPercent} className="mt-1.5" />
                </div>
              </div>

              {achievements.length === 0 ? (
                <div className="py-10 text-center">
                  <Trophy size={26} className="mx-auto mb-2 text-white/15" />
                  <div className="text-[12px] text-white/40">{t("No achievement definitions found")}</div>
                  <p className="mx-auto mt-1 max-w-sm text-[10.5px] leading-relaxed text-white/25">
                    {t("Install the game, or add a source with achievement definitions. Aether will merge local unlock files automatically.")}
                  </p>
                </div>
              ) : (
                <div className="grid gap-2 lg:grid-cols-2">
                  {sortedAchievements.map((achievement) => {
                    const unlocked = achievement.unlocked;
                    return (
                      <div
                        key={achievement.id}
                        className={cx(
                          "flex items-center gap-3 rounded-xl border p-3 transition",
                          unlocked
                            ? "border-white/[0.06] bg-white/[0.025]"
                            : "border-white/[0.04] bg-black/20",
                        )}
                      >
                        <AchievementIcon achievement={achievement} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={cx("truncate text-[12px] font-medium", unlocked ? "text-white/80" : "text-white/45")}>
                              {achievement.title}
                            </span>
                            {unlocked ? (
                              <Check size={10} className="shrink-0 text-emerald-400" />
                            ) : (
                              <Lock size={9} className="shrink-0 text-white/30" />
                            )}
                          </div>
                          <div className="truncate text-[9.5px] text-white/30">
                            {achievement.description}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[8.5px]">
                            <span
                              className={cx(
                                "font-medium",
                                !unlocked
                                  ? "text-white/25"
                                  : achievement.rarity < 5
                                    ? "text-pink-300"
                                    : achievement.rarity < 10
                                      ? "text-amber-300"
                                      : "text-white/35",
                              )}
                            >
                              {t("{n}% rarity", { n: achievement.rarity.toFixed(1) })}
                            </span>
                            {unlocked && achievement.unlockedAt && (
                              <span className="text-white/20">{timeAgo(achievement.unlockedAt)}</span>
                            )}
                            {unlocked && achievement.source && (
                              <span className="text-white/15">{achievement.source}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "notes" && (
            <div className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="section-title flex items-center gap-2"><StickyNote size={15} className="text-accent-soft" /> {t("Personal notes")}</h2>
                  <p className="mt-0.5 text-[10.5px] text-white/30">{t("Builds, timings, passwords to that one door — visible in the Alt+X overlay too.")}</p>
                </div>
                <span className="flex items-center gap-1.5 text-[9.5px] text-white/25">
                  {savedAt ? (
                    <>
                      <Check size={10} className="text-emerald-400" /> {t("Autosaved {time}", { time: timeAgo(savedAt) })}
                    </>
                  ) : (
                    <>
                      <Save size={10} /> {t("Autosave on")}
                    </>
                  )}
                </span>
              </div>
              <textarea
                value={note}
                onChange={(event) => setNoteState(event.target.value)}
                placeholder={t("Write anything. Build ideas, boss patterns, lore theories…")}
                className="mt-4 min-h-[280px] w-full resize-y rounded-xl border border-white/[0.07] bg-black/30 p-4 text-[12px] leading-relaxed text-white/65 outline-none transition placeholder:text-white/20 focus:border-accent/40 focus:ring-2 focus:ring-accent/10"
              />
            </div>
          )}

          {tab === "sessions" && (
            <div className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <h2 className="section-title">{t("Play sessions")}</h2>
                <span className="text-[10px] text-white/30">{t("{time} tracked", { time: formatHours(sessions.reduce((sum, session) => sum + session.seconds, 0)) })}</span>
              </div>
              {sessions.length ? (
                <div className="mt-4 space-y-1.5">
                  {sessions.map((session) => (
                    <div key={session.id} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-2.5">
                      <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent-soft">
                        <Gamepad2 size={13} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] text-white/70">{formatDate(session.startedAt)}</div>
                        <div className="text-[9px] text-white/25">
                          {new Date(session.startedAt * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          {session.endedAt ? ` — ${new Date(session.endedAt * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                          {session.auto ? ` · ${t("auto-detected")}` : ""}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-white/45">{formatHours(session.seconds)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-[11px] text-white/25">{t("No sessions recorded yet. Hit Play to start the tracker.")}</div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <AddGameModal open={linkOpen} onClose={() => setLinkOpen(false)} gameId={game.id} initialExe={game.exePath ?? undefined} />
      <InstallModal
        item={repackItem}
        coverUrl={game?.coverUrl ?? null}
        appId={game?.appId ?? null}
        achievementCount={achievements.length || game?.achievementTotal || null}
        open={Boolean(repackItem)}
        onClose={() => setRepackItem(null)}
      />
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-white/30">{label}</span>
      <span className={cx("min-w-0 truncate text-right text-white/60", mono && "font-mono text-[10px]")} title={value}>
        {value}
      </span>
    </div>
  );
}
