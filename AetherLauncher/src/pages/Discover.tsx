import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Clock3,
  Download,
  Flame,
  Layers,
  Play,
  RefreshCw,
  Sparkles,
  Star,
  Trophy,
  Wand2,
} from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { completionPercent, cx, formatHours, timeAgo } from "../lib/format";
import { getRepackIndex, findRepacks } from "../lib/repacks";
import type { Game, SteamStoreItem } from "../lib/types";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader, SectionHeader } from "../components/ui/PageHeader";
import { GameCard } from "../components/ui/GameCard";
import { SteamStoreCard } from "../components/SteamStoreCard";
import { SteamStoreModal } from "../components/SteamStoreModal";
import { ProgressBar } from "../components/ui/ProgressBar";
import { useI18n } from "../i18n/useI18n";

export function DiscoverPage() {
  const catalog = useAppStore((state) => state.catalog);
  const games = useAppStore((state) => state.games);
  const stats = useAppStore((state) => state.stats);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const activeSession = useAppStore((state) => state.activeSession);
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const legacyQuery = params.get("q");
  const [heroIndex, setHeroIndex] = useState(0);
  const [storeItems, setStoreItems] = useState<SteamStoreItem[]>([]);
  const [storeLoading, setStoreLoading] = useState(true);
  const [storeError, setStoreError] = useState(false);
  const [selectedStore, setSelectedStore] = useState<SteamStoreItem | null>(null);

  const heroPool = useMemo(() => {
    return [...games]
      .filter((game) => game.bannerUrl || game.coverUrl)
      .sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || b.addedAt - a.addedAt)
      .slice(0, 5);
  }, [games]);
  const hero = heroPool[heroIndex % Math.max(1, heroPool.length)];

  const continuePlaying = useMemo(
    () =>
      [...games]
        .filter((game) => game.lastPlayed && Boolean(game.exePath))
        .sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0))
        .slice(0, 3),
    [games],
  );

  const repackIndex = useMemo(() => getRepackIndex(catalog), [catalog]);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const game of games) {
      const matches = findRepacks(game, repackIndex);
      if (matches.length > 0) map.set(game.id, matches.length);
    }
    return map;
  }, [games, repackIndex]);

  useEffect(() => {
    if (heroPool.length <= 1) return;
    const timer = window.setInterval(() => setHeroIndex((index) => (index + 1) % heroPool.length), 9000);
    return () => window.clearInterval(timer);
  }, [heroPool.length]);

  useEffect(() => {
    setHeroIndex(0);
  }, [heroPool.length]);

  useEffect(() => {
    if (legacyQuery) {
      navigate(`/search?q=${encodeURIComponent(legacyQuery)}`, { replace: true });
    }
  }, [legacyQuery, navigate]);

  useEffect(() => {
    let cancelled = false;
    setStoreLoading(true);
    setStoreError(false);
    void api
      .searchSteamStore({
        query: "",
        genre: "",
        page: 0,
        pageSize: 50,
        sort: "popular",
        language: language === "ru" ? "russian" : "english",
      })
      .then((result) => {
        if (!cancelled) setStoreItems(result.items.slice(0, 10));
      })
      .catch(() => {
        if (!cancelled) setStoreError(true);
      })
      .finally(() => {
        if (!cancelled) setStoreLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

  async function play(game: Game) {
    if (activeSession) {
      pushToast({ kind: "info", title: t("A game is already running"), message: t("Stop the current session first.") });
      return;
    }
    if (!game.exePath) {
      pushToast({ kind: "info", title: t("Attach an executable first"), message: t("Aether needs the game's .exe to launch it.") });
      navigate(`/game/${game.id}`);
      return;
    }
    try {
      await api.launchGame(game.id);
      pushToast({ kind: "success", title: t("Launching {title}", { title: game.title }), message: t("Session tracking is live.") });
      await refreshAll();
    } catch (error) {
      pushToast({ kind: "error", title: t("Launch failed"), message: t(String(error)) });
    }
  }

  if (!games.length && !storeLoading && !storeItems.length) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={t("Discover")}
          title={t("Your next world starts here")}
          description={t("Aether is a free, open launcher for every game you own — store-bought, DRM-free or manually installed. Bring your own sources. Keep every feature.")}
        />
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-ink-850">
          <div className="absolute inset-0 bg-aurora opacity-80" />
          <div className="relative grid min-h-[380px] place-items-center px-8 py-16 text-center">
            <div>
              <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-accent/30 bg-accent/10 shadow-glow">
                <Sparkles size={26} className="text-accent-soft" />
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-white">{t("A blank canvas, zero limits")}</h2>
              <p className="mx-auto mt-2 max-w-lg text-[13px] leading-relaxed text-white/45">
                {t("Browse the Steam Store or connect your first download source to fill this page with games.")}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button variant="primary" size="lg" icon={<SearchIcon />} onClick={() => navigate("/search")}>
                  {t("Browse Steam Store")}
                </Button>
                <Button variant="secondary" size="lg" icon={<Layers size={16} />} onClick={() => navigate("/sources")}>
                  {t("Add a source")}
                </Button>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-[10px] text-white/25">
                <span className="flex items-center gap-1"><Check size={10} className="text-emerald-400" /> {t("No subscriptions")}</span>
                <span className="flex items-center gap-1"><Check size={10} className="text-emerald-400" /> {t("Unlimited showcases")}</span>
                <span className="flex items-center gap-1"><Check size={10} className="text-emerald-400" /> {t("Local-first data")}</span>
              </div>
            </div>
          </div>
        </div>
        <EmptyState
          icon={<Trophy size={22} />}
          title={t("Achievement engine is ready")}
          description={t("Goldberg, CODEX, RUNE and EMPRESS save folders are scanned automatically after your first game is added.")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {hero && (
        <section className="relative">
          <div className="relative h-[430px] overflow-hidden rounded-3xl border border-white/[0.08] bg-ink-900">
            <AnimatePresence mode="popLayout">
              <motion.img
                key={hero.id}
                src={assetUrl(hero.bannerUrl || hero.coverUrl)}
                alt=""
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-r from-[#05050a] via-[#05050a]/75 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05050a] via-transparent to-transparent" />
            <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5">
              <span className="chip border-white/10 bg-black/35 text-white/60 backdrop-blur">
                <Flame size={10} className="text-orange-400" /> {t("Featured world")}
              </span>
              <div className="flex items-center gap-1.5">
                {heroPool.map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => setHeroIndex(index)}
                    className={cx(
                      "h-1 rounded-full transition-all duration-500",
                      index === heroIndex ? "w-7 bg-accent shadow-glow-sm" : "w-2.5 bg-white/25 hover:bg-white/50",
                    )}
                    aria-label={t("Show {title}", { title: item.title })}
                  />
                ))}
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 p-8">
              <motion.div key={hero.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="max-w-2xl">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-white/40">
                  <span className="text-accent-soft">
                    {hero.sourceId === "steam" ? "Steam" : hero.sourceId ?? t("Local library")}
                  </span>
                  <span className="h-0.5 w-0.5 rounded-full bg-white/30" />
                  <span>{hero.lastPlayed ? t("Last played {time}", { time: timeAgo(hero.lastPlayed) }) : t("Ready when you are")}</span>
                  <span className="h-0.5 w-0.5 rounded-full bg-white/30" />
                  <span>{formatHours(hero.totalPlaySeconds)}</span>
                </div>
                <h1 className="font-display text-[44px] font-semibold leading-[1.02] tracking-[-0.03em] text-white drop-shadow-lg">
                  {hero.title}
                </h1>
                <p className="mt-3 line-clamp-2 max-w-xl text-[13px] leading-relaxed text-white/55">{hero.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {hero.genres.slice(0, 3).map((entry) => (
                    <span key={entry} className="chip border-white/10 bg-black/30 text-white/55 backdrop-blur">
                      {entry}
                    </span>
                  ))}
                  <span className="chip border-white/10 bg-black/30 text-white/55 backdrop-blur">
                    <Trophy size={10} /> {t("{n} achievements", { n: hero.achievementTotal })}
                  </span>
                  <span className="chip border-white/10 bg-black/30 text-white/55 backdrop-blur">
                    <Star size={10} /> {hero.achievementUnlocked}/{hero.achievementTotal}
                  </span>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  {Boolean(hero.exePath) ? (
                    <>
                      <Button
                        size="lg"
                        variant="primary"
                        icon={<Play size={16} fill="currentColor" />}
                        onClick={() => void play(hero)}
                        disabled={Boolean(activeSession)}
                      >
                        {t("Play now")}
                      </Button>
                      <Button size="lg" variant="secondary" icon={<ArrowRight size={16} />} onClick={() => navigate(`/game/${hero.id}`)}>
                        {t("View details")}
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="lg"
                      variant="primary"
                      icon={<ArrowRight size={16} />}
                      onClick={() => navigate(`/game/${hero.id}`)}
                    >
                      {t("View details")}
                    </Button>
                  )}
                </div>
              </motion.div>
            </div>
          </div>

          <div className="glass relative z-10 mx-5 -mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/[0.03] md:grid-cols-4">
            {[
              { label: "Hours in Aether", value: formatHours(stats?.totalPlaySeconds ?? 0), icon: Clock3 },
              { label: "Achievements", value: `${stats?.achievementsUnlocked ?? 0}/${stats?.achievementsTotal ?? 0}`, icon: Trophy },
              { label: "Games in library", value: String(stats?.gamesCount ?? 0), icon: Layers },
              {
                label: "Completion rate",
                value: `${stats?.achievementsTotal ? Math.round(((stats.achievementsUnlocked ?? 0) / stats.achievementsTotal) * 100) : 0}%`,
                icon: Sparkles,
              },
            ].map((entry) => (
              <div key={entry.label} className="flex items-center gap-3 bg-[#0a0a14]/40 px-4 py-3.5">
                <div className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-accent-soft">
                  <entry.icon size={14} />
                </div>
                <div>
                  <div className="font-display text-[15px] font-semibold text-white">{entry.value}</div>
                  <div className="text-[9px] uppercase tracking-[0.12em] text-white/30">{t(entry.label)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {continuePlaying.length > 0 && (
        <section>
          <SectionHeader
            title={t("Continue playing")}
            subtitle={t("Your last sessions, ready when you are")}
            action={
              <Link to="/library" className="flex items-center gap-1 text-[11px] font-medium text-white/40 transition hover:text-white">
                {t("Full library")} <ArrowRight size={12} />
              </Link>
            }
          />
          <div className="grid gap-3 md:grid-cols-3">
            {continuePlaying.map((game, index) => (
              <ContinueCard key={game.id} game={game} onPlay={() => void play(game)} index={index} />
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHeader
          title={t("Popular on Steam")}
          subtitle={t("Every game in the Steam Store — pick one and choose a repack from your sources")}
          action={
            <Link to="/search" className="flex items-center gap-1 text-[11px] font-medium text-white/40 transition hover:text-white">
              {t("Open full search")} <ArrowRight size={12} />
            </Link>
          }
        />
        {storeLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div key={index} className="aspect-[460/215] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.03]" />
            ))}
          </div>
        ) : storeError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-[11px] text-amber-100/60">
            <span>{t("Steam Store is unavailable right now. Your library and repacks still work.")}</span>
            <Button variant="secondary" size="sm" icon={<RefreshCw size={12} />} onClick={() => navigate("/search")}>
              {t("Try again")}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {storeItems.map((item, index) => (
              <SteamStoreCard key={item.appId} item={item} index={index} onOpen={setSelectedStore} />
            ))}
          </div>
        )}
      </section>

      {games.length > 0 && (
        <section>
          <SectionHeader
            title={t("From your library")}
            subtitle={t("Everything you've collected so far")}
            action={
              <Link to="/library" className="flex items-center gap-1 text-[11px] font-medium text-white/40 transition hover:text-white">
                {t("Browse all")} <ArrowRight size={12} />
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {games.slice(0, 6).map((game, index) => (
              <GameCard
                key={game.id}
                game={game}
                index={index}
                repackCount={counts.get(game.id) ?? 0}
                onPlay={() => void play(game)}
                playable={Boolean(game.exePath)}
              />
            ))}
          </div>
        </section>
      )}

      {games.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] text-white/25">
          <span>{t("Attach a game executable to launch it directly from Aether.")}</span>
          <Button variant="ghost" size="sm" icon={<Layers size={12} />} onClick={() => navigate("/sources")}>
            {t("Add a source")}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] text-white/25">
        <span>{t("Aether is a client — you choose and control your sources. No bundled game content.")}</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1"><Check size={10} /> {t("Local-first")}</span>
          <span className="flex items-center gap-1"><Check size={10} /> {t("Zero paywalls")}</span>
          <span className="flex items-center gap-1"><Check size={10} /> {t("Open source friendly")}</span>
        </span>
      </div>

      <SteamStoreModal
        item={selectedStore}
        open={Boolean(selectedStore)}
        onClose={() => setSelectedStore(null)}
        repackIndex={repackIndex}
      />
    </div>
  );
}

function SearchIcon() {
  return <Download size={16} />;
}

function ContinueCard({ game, onPlay, index }: { game: Game; onPlay: () => void; index: number }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const percent = completionPercent(game);
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-850"
      onClick={() => navigate(`/game/${game.id}`)}
    >
      <div className="relative h-[150px] overflow-hidden">
        <img
          src={assetUrl(game.bannerUrl || game.coverUrl)}
          alt=""
          className="h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08080f] via-[#08080f]/30 to-transparent" />
        <button
          onClick={(event) => {
            event.stopPropagation();
            onPlay();
          }}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur transition hover:scale-110 hover:bg-accent"
        >
          <Play size={13} fill="currentColor" className="ml-0.5" />
        </button>
        <div className="absolute left-3 top-3 rounded-md bg-black/45 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-white/60 backdrop-blur">
          {t("Last played {time}", { time: timeAgo(game.lastPlayed) })}
        </div>
      </div>
      <div className="p-3.5 pt-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="truncate font-display text-[14px] font-semibold text-white">{game.title}</h3>
          <span className="shrink-0 text-[10px] text-white/35">{formatHours(game.totalPlaySeconds)}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <ProgressBar value={percent} height="h-1" className="flex-1" />
          <span className="text-[9px] text-white/30">{percent}%</span>
        </div>
      </div>
    </motion.div>
  );
}
