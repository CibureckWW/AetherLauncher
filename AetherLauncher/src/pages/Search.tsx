import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowDownWideNarrow,
  Gamepad2,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { api } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { getRepackIndex, findRepacks } from "../lib/repacks";
import type { SteamStoreItem } from "../lib/types";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader } from "../components/ui/PageHeader";
import { SteamStoreCard } from "../components/SteamStoreCard";
import { SteamStoreModal } from "../components/SteamStoreModal";
import { cx } from "../lib/format";
import { useI18n } from "../i18n/useI18n";

type Sort = "popular" | "new" | "name";

const GENRES = [
  "",
  "Action",
  "Adventure",
  "RPG",
  "Strategy",
  "Simulation",
  "Indie",
  "Racing",
  "Sports",
  "Massively Multiplayer",
  "Early Access",
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "popular", label: "Popular first" },
  { id: "new", label: "New releases" },
  { id: "name", label: "Title A–Z" },
];

export function SearchPage() {
  const { t, language } = useI18n();
  const catalog = useAppStore((state) => state.catalog);
  const games = useAppStore((state) => state.games);
  const [params] = useSearchParams();
  const paramQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(paramQuery);
  const [debounced, setDebounced] = useState(paramQuery.trim());
  const [genre, setGenre] = useState("");
  const [sort, setSort] = useState<Sort>("popular");
  const [items, setItems] = useState<SteamStoreItem[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SteamStoreItem | null>(null);
  const requestRef = useRef(0);
  const loadingRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setQuery(paramQuery);
  }, [paramQuery]);

  const repackIndex = useMemo(() => getRepackIndex(catalog), [catalog]);
  const installedApps = useMemo(
    () => new Set(games.map((game) => game.appId).filter((value): value is string => Boolean(value))),
    [games],
  );
  const repackCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.appId, findRepacks({ title: item.title }, repackIndex).length);
    }
    return counts;
  }, [items, repackIndex]);

  const loadPage = useCallback(
    async (targetPage: number, append: boolean) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      const requestId = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const result = await api.searchSteamStore({
          query: debounced,
          genre,
          page: targetPage,
          pageSize: 50,
          sort,
          language: language === "ru" ? "russian" : "english",
        });
        if (requestId !== requestRef.current) return;
        setItems((previous) => {
          const base = append ? previous : [];
          const seen = new Set(base.map((entry) => entry.appId));
          return [...base, ...result.items.filter((entry) => !seen.has(entry.appId))];
        });
        setPage(result.page);
        setTotal(result.total);
        setHasMore(result.hasMore);
      } catch (reason) {
        if (requestId === requestRef.current) {
          setError(String(reason));
          if (!append) {
            setItems([]);
            setHasMore(false);
          }
        }
      } finally {
        if (requestId === requestRef.current) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [debounced, genre, sort, language],
  );

  useEffect(() => {
    setItems([]);
    setPage(0);
    setTotal(0);
    setHasMore(true);
    loadingRef.current = false;
    void loadPage(0, false);
  }, [loadPage]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingRef.current) {
          void loadPage(page + 1, true);
        }
      },
      { rootMargin: "520px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, page, loadPage]);

  const hasFilters = Boolean(debounced) || Boolean(genre);
  const title = debounced
    ? t("Search results for “{query}”", { query: debounced })
    : genre
      ? t("{genre} games on Steam", { genre: t(genre) })
      : t("Popular on Steam");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("Steam Store")}
        title={t("Find your next world")}
        description={t(
          "Browse every game on Steam, then pick a repack from your connected sources and download it. No store account required.",
        )}
        actions={
          <Button
            variant="secondary"
            icon={<RefreshCw size={14} />}
            loading={loading && items.length === 0}
            onClick={() => void loadPage(0, false)}
          >
            {t("Refresh")}
          </Button>
        }
      />

      <div className="glass flex flex-wrap items-center gap-2 rounded-xl p-2.5">
        <div className="flex h-10 min-w-[260px] flex-1 items-center gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-3">
          <Search size={15} className="text-white/30" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Search all Steam games…")}
            autoFocus
            className="w-full bg-transparent text-[12.5px] text-white/85 outline-none placeholder:text-white/25"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <ArrowDownWideNarrow size={13} className="text-white/25" />
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            className="h-9 rounded-lg border border-white/[0.07] bg-black/25 px-2 text-[10.5px] text-white/60 outline-none"
          >
            {SORTS.map((entry) => (
              <option key={entry.id} value={entry.id} className="bg-[#0c0c16]">
                {t(entry.label)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {GENRES.map((entry) => (
          <button
            key={entry || "all"}
            onClick={() => setGenre(entry)}
            className={cx(
              "rounded-lg border px-2.5 py-1 text-[10px] font-medium transition",
              genre === entry
                ? "border-accent/40 bg-accent/15 text-accent-soft"
                : "border-white/[0.06] bg-white/[0.02] text-white/35 hover:border-white/[0.12] hover:text-white/65",
            )}
          >
            {entry ? t(entry) : t("All genres")}
          </button>
        ))}
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="section-title flex items-center gap-2">
              <Sparkles size={14} className="text-accent-soft" /> {title}
            </h2>
            <p className="mt-0.5 text-[11px] text-white/30">
              {total > 0
                ? t("{shown} shown · {total} games on Steam", {
                    shown: items.length,
                    total: total.toLocaleString(language === "ru" ? "ru-RU" : "en-US"),
                  })
                : t("Searching the Steam Store…")}
            </p>
          </div>
          {hasFilters && (
            <button
              onClick={() => {
                setQuery("");
                setGenre("");
              }}
              className="text-[10.5px] text-white/35 transition hover:text-white"
            >
              {t("Reset filters")}
            </button>
          )}
        </div>

        {error ? (
          <EmptyState
            icon={<Gamepad2 size={22} />}
            title={t("Steam Store is unavailable")}
            description={t("Check your connection and try again. Repacks and your library are unaffected.")}
            action={
              <Button variant="secondary" icon={<RefreshCw size={14} />} onClick={() => void loadPage(0, false)}>
                {t("Try again")}
              </Button>
            }
          />
        ) : items.length === 0 && loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div
                key={index}
                className="aspect-[460/215] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.03]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Search size={22} />}
            title={t("Nothing matched that search")}
            description={t("Try a different title or genre.")}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setGenre("");
                }}
              >
                {t("Reset filters")}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {items.map((item, index) => (
              <SteamStoreCard
                key={item.appId}
                item={item}
                index={index}
                repackCount={repackCounts.get(item.appId) ?? 0}
                installed={installedApps.has(item.appId)}
                onOpen={setSelected}
              />
            ))}
          </div>
        )}

        <div ref={sentinelRef} className="mt-4 flex h-12 items-center justify-center">
          {items.length > 0 && hasMore && (
            <Button
              variant="secondary"
              loading={loading}
              onClick={() => void loadPage(page + 1, true)}
            >
              {t("Load more games")}
            </Button>
          )}
          {items.length > 0 && !hasMore && (
            <span className="text-[10px] text-white/25">{t("End of Steam Store results")}</span>
          )}
        </div>
      </div>

      <SteamStoreModal
        item={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        repackIndex={repackIndex}
      />
    </div>
  );
}
