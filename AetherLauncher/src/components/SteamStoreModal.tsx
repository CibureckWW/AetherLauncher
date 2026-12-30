import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Cpu,
  Download,
  ExternalLink,
  HardDrive,
  Layers,
  Loader2,
  MonitorCheck,
  Maximize2,
  Play,
  Star,
} from "lucide-react";
import type { CatalogEntry, CatalogGame, SteamStoreItem, SteamStoreGame } from "../lib/types";
import { api, assetUrl, openExternal } from "../lib/api";
import { cx, formatBytes } from "../lib/format";
import { findRepacks, type RepackIndex } from "../lib/repacks";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { ImageLightbox } from "./ui/ImageLightbox";
import { InstallModal } from "./InstallModal";

export function SteamStoreModal({
  item,
  open,
  onClose,
  repackIndex,
}: {
  item: SteamStoreItem | null;
  open: boolean;
  onClose: () => void;
  repackIndex: RepackIndex;
}) {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const games = useAppStore((state) => state.games);
  const pushToast = useAppStore((state) => state.pushToast);
  const [details, setDetails] = useState<SteamStoreGame | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repackItem, setRepackItem] = useState<CatalogGame | null>(null);
  const [repackLoadingId, setRepackLoadingId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    if (!item || !open) return;
    let cancelled = false;
    setDetails(null);
    setError(null);
    setLoading(true);
    void api
      .getSteamStoreGame(item.appId, language === "ru" ? "russian" : "english")
      .then((game) => {
        if (!cancelled) setDetails(game);
      })
      .catch((reason) => {
        if (!cancelled) setError(String(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, open, language]);

  useEffect(() => {
    if (!open) setLightbox(null);
  }, [open]);

  const installedGame = useMemo(
    () => (item ? games.find((game) => game.appId === item.appId) ?? null : null),
    [games, item],
  );
  const repacks = useMemo(() => {
    if (!item) return [] as CatalogEntry[];
    return findRepacks({ title: details?.title || item.title }, repackIndex);
  }, [details?.title, item, repackIndex]);

  async function openRepack(entry: CatalogEntry) {
    if (repackLoadingId) return;
    setRepackLoadingId(entry.id);
    try {
      setRepackItem(await api.getCatalogGame(entry.id));
    } catch (reason) {
      pushToast({ kind: "error", title: t("Could not load repack"), message: String(reason) });
    } finally {
      setRepackLoadingId(null);
    }
  }

  // The store search only guarantees a capsule image; `header.jpg` can be a
  // 404 for unreleased apps. Try every source before leaving the hero blank.
  const heroCandidates = useMemo(
    () =>
      Array.from(
        new Set(
          [
            details?.bannerUrl,
            item?.coverUrl,
            details?.coverUrl,
            item?.bannerUrl,
          ].filter((value): value is string => Boolean(value)),
        ),
      ),
    [details?.bannerUrl, details?.coverUrl, item?.coverUrl, item?.bannerUrl],
  );
  const [heroIndex, setHeroIndex] = useState(0);
  useEffect(() => {
    setHeroIndex(0);
  }, [item?.appId, details?.appId]);
  const heroImage = heroIndex < heroCandidates.length ? heroCandidates[heroIndex] : null;

  if (!item) return null;

  const meta = Array.from(
    new Set(
      [details?.developer, details?.publisher, details?.releaseDate].filter(
        (value) => value && value !== "Unknown",
      ),
    ),
  ).join(" · ");
  const canPlay = installedGame && Boolean(installedGame.exePath);

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={details?.title || item.title}
        subtitle={t("Steam Store · {n} repacks in your sources", { n: repacks.length })}
        size="xl"
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              {t("Close")}
            </Button>
            <Button
              variant="secondary"
              icon={<ExternalLink size={14} />}
              onClick={() => void openExternal(`https://store.steampowered.com/app/${item.appId}`)}
            >
              {t("Open in Steam")}
            </Button>
            {installedGame && canPlay && (
              <Button
                variant="primary"
                icon={<Play size={14} fill="currentColor" />}
                onClick={() => {
                  onClose();
                  navigate(`/game/${installedGame.id}`);
                }}
              >
                {t("Open in library")}
              </Button>
            )}
          </>
        }
      >
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-900">
          <img
            key={heroImage ?? "no-hero"}
            src={heroImage ? assetUrl(heroImage) : undefined}
            alt=""
            className="h-56 w-full object-cover opacity-70"
            onError={() => setHeroIndex((index) => index + 1)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05050a] via-[#05050a]/40 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end gap-4 p-5">
            {details?.coverUrl ? (
              <img
                src={assetUrl(details.coverUrl)}
                alt={details.title}
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
                className="h-36 w-24 shrink-0 rounded-xl border border-white/10 object-cover shadow-glass"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="chip py-0.5 text-[9px]">Steam Store</span>
                {item.reviewLabel && (
                  <span className="chip py-0.5 text-[9px] text-emerald-200/85">
                    <Star size={9} fill="currentColor" /> {item.reviewLabel}
                    {item.reviewPercent ? ` · ${item.reviewPercent}%` : ""}
                  </span>
                )}
                {installedGame && (
                  <span className="chip border-emerald-400/25 py-0.5 text-[9px] text-emerald-300">
                    <Check size={9} /> {t("In library")}
                  </span>
                )}
              </div>
              <h3 className="font-display text-2xl font-semibold tracking-tight text-white">{details?.title || item.title}</h3>
              <p className="mt-1 text-[11px] text-white/40">{meta || item.releaseDate || t("Steam Store")}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(details?.genres ?? []).map((genre) => (
                  <span key={genre} className="chip py-0.5 text-[9px]">{genre}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {loading && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3 text-[11px] text-white/40">
            <Loader2 size={14} className="animate-spin text-accent" /> {t("Loading Steam Store details…")}
          </div>
        )}

        {error && !loading && (
          <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-relaxed text-amber-100/70">
            {t("Steam Store details are unavailable right now. Repack matching still works by title.")}
          </div>
        )}

        {details && (
          <div className="mt-5 space-y-5">
            <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-white/55">
              {details.description || details.shortDescription || item.releaseDate || ""}
            </p>

            {details.screenshots.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {details.screenshots.slice(0, 8).map((screenshot, index) => (
                  <button
                    key={screenshot}
                    type="button"
                    onClick={() => setLightbox(index)}
                    className="group relative h-24 w-40 shrink-0 overflow-hidden rounded-lg border border-white/[0.06] outline-none transition hover:border-accent/40 focus-visible:ring-2 focus-visible:ring-accent/50"
                  >
                    <img
                      src={assetUrl(screenshot)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 grid place-items-center bg-black/0 text-white/0 transition group-hover:bg-black/30 group-hover:text-white/80">
                      <Maximize2 size={18} />
                    </span>
                  </button>
                ))}
              </div>
            )}

            {(details.requirementsMinimum || details.requirementsRecommended) && (
              <div className="grid gap-2 md:grid-cols-2">
                <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
                  <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">
                    <Cpu size={11} /> {t("Minimum")}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[10.5px] leading-relaxed text-white/45">
                    {details.requirementsMinimum || t("Not specified")}
                  </p>
                </div>
                <div className="rounded-xl border border-accent/15 bg-accent/[0.04] p-3.5">
                  <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-accent-soft/70">
                    <MonitorCheck size={11} /> {t("Recommended")}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[10.5px] leading-relaxed text-white/45">
                    {details.requirementsRecommended || t("Not specified")}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6">
          <div className="mb-2.5 flex items-center justify-between">
            <div>
              <div className="section-title flex items-center gap-2">
                <Layers size={14} className="text-accent-soft" /> {t("Choose a repack")}
              </div>
              <p className="mt-0.5 text-[10.5px] text-white/30">
                {t("Releases are matched by title across your connected sources.")}
              </p>
            </div>
            <span className="chip py-0.5 text-[9px]">{repacks.length}</span>
          </div>

          {repacks.length === 0 ? (
            <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
              <p className="text-[11px] leading-relaxed text-white/40">
                {t("No matching repacks in the connected sources yet. Try another release, or connect FitGirl, GOG, Xatab, Online-Fix, EMPRESS, SteamRip or RuTracker.")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon={<ExternalLink size={12} />} onClick={() => void openExternal(`https://store.steampowered.com/app/${item.appId}`)}>
                  {t("Open in Steam")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    navigate("/sources");
                  }}
                >
                  {t("Connect repack sources")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-auto pr-1">
              {repacks.map((repack) => {
                const parsedDate = repack.releaseDate ? Date.parse(repack.releaseDate) : NaN;
                const isMagnet = repack.downloadKind === "magnet";
                return (
                  <button
                    key={repack.id}
                    onClick={() => void openRepack(repack)}
                    disabled={repackLoadingId !== null}
                    className="flex w-full items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 text-left transition hover:border-accent/30 hover:bg-accent/[0.06] disabled:cursor-wait disabled:opacity-70"
                  >
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent-soft">
                      {repackLoadingId === repack.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11.5px] font-medium text-white/80" title={repack.title}>
                        {repack.title}
                      </div>
                      <div className="truncate text-[9.5px] text-white/30">
                        {repack.sourceName}
                        {" · "}
                        {repack.sizeBytes > 0 ? formatBytes(repack.sizeBytes) : t("size unknown")}
                        {Number.isFinite(parsedDate) ? ` · ${new Date(parsedDate).toLocaleDateString()}` : ""}
                      </div>
                    </div>
                    <span
                      className={cx(
                        "shrink-0 rounded border px-1.5 py-0.5 text-[8px] uppercase tracking-wide",
                        isMagnet
                          ? "border-cyan-300/20 bg-cyan-400/10 text-cyan-100/80"
                          : "border-emerald-400/20 bg-emerald-400/10 text-emerald-100/80",
                      )}
                    >
                      {isMagnet ? t("torrent") : t("direct")}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-3 text-[9.5px] text-white/25">
          <span className="flex items-center gap-1"><HardDrive size={10} /> {t("Metadata from Steam Store")}</span>
          <span className="flex items-center gap-1"><Check size={10} className="text-emerald-400" /> {t("No bundled game content")}</span>
        </div>
      </Modal>

      <ImageLightbox
        images={details?.screenshots ?? []}
        index={lightbox}
        onClose={() => setLightbox(null)}
      />

      <InstallModal
        item={repackItem}
        coverUrl={heroImage ?? null}
        appId={item.appId}
        achievementCount={installedGame?.achievementTotal ?? null}
        open={Boolean(repackItem)}
        onClose={() => setRepackItem(null)}
      />
    </>
  );
}
