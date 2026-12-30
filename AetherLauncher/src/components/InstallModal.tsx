import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Download, FolderOpen, HardDrive, Layers, Sparkles, Wand2 } from "lucide-react";
import type { CatalogGame } from "../lib/types";
import { api, pickDirectory } from "../lib/api";
import { formatBytes, cx, formatDate } from "../lib/format";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { primeAudio } from "../lib/sound";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { ProgressBar } from "./ui/ProgressBar";

export function InstallModal({
  item,
  open,
  onClose,
  coverUrl,
  appId,
  achievementCount,
}: {
  item: CatalogGame | null;
  open: boolean;
  onClose: () => void;
  coverUrl?: string | null;
  /** Steam AppID of the parent game card (repack rows usually have none). */
  appId?: string | null;
  /** Achievements already loaded for the parent game / local SQLite cache. */
  achievementCount?: number | null;
}) {
  const { t } = useI18n();
  const settings = useAppStore((state) => state.settings);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const [selected, setSelected] = useState(0);
  const [destDir, setDestDir] = useState(settings.downloadsDir ?? "");
  const [extract, setExtract] = useState(true);
  const [createShortcut, setCreateShortcut] = useState(true);
  const [deleteArchives, setDeleteArchives] = useState(true);
  const [busy, setBusy] = useState(false);
  const [countResult, setCountResult] = useState<{ key: string; total: number } | null>(null);

  useEffect(() => {
    if (item) {
      setSelected(0);
      setDestDir(settings.downloadsDir ?? "");
      setExtract(true);
      setCreateShortcut(true);
      setDeleteArchives(true);
      setBusy(false);
    }
  }, [item, settings.downloadsDir]);

  // Repack feeds rarely ship an achievement schema, so the badge used to show
  // "0 achievements" even for games with hundreds. Reuse the parent card's
  // count when it is known; otherwise ask the backend by Steam AppID while the
  // dialog stays fully interactive.
  const targetAppId = (appId ?? item?.appId ?? "").trim();
  const directCount =
    achievementCount && achievementCount > 0
      ? achievementCount
      : item?.achievements.length ?? 0;
  const countKey = `${item?.id ?? ""}|${targetAppId}|${achievementCount ?? ""}|${item?.achievements.length ?? 0}`;
  const resolvedCount = countResult?.key === countKey ? countResult.total : null;
  const displayCount = resolvedCount ?? directCount;
  const countPending = directCount === 0 && resolvedCount === null && /^\d+$/.test(targetAppId);

  useEffect(() => {
    if (!open || !item || !/^\d+$/.test(targetAppId)) return;
    const known =
      achievementCount && achievementCount > 0
        ? achievementCount
        : item.achievements.length;
    if (known > 0) return;
    let cancelled = false;
    const key = countKey;
    void api
      .achievementTotalForApp(targetAppId)
      .then((total) => {
        if (!cancelled) setCountResult({ key, total: Math.max(0, total) });
      })
      .catch(() => {
        if (!cancelled) setCountResult({ key, total: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, [open, item, targetAppId, achievementCount, countKey]);

  if (!item) return null;

  const cover = coverUrl ?? item.coverUrl ?? item.bannerUrl ?? null;
  const downloads = item.downloads.filter((download) => download.kind !== "demo" && download.url.length > 0);
  const selectedDownload = downloads[selected];
  const isMetadataOnly = downloads.length === 0;
  const parsedDate = item.releaseDate ? Date.parse(item.releaseDate) : NaN;
  const releaseLabel = Number.isFinite(parsedDate)
    ? formatDate(parsedDate / 1000)
    : item.releaseDate ?? t("Release date unknown");
  const meta = [
    item.developer && item.developer !== "Unknown" ? item.developer : null,
    item.genres.length > 0 ? item.genres.join(" / ") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  async function addToLibrary() {
    setBusy(true);
    try {
      const game = await api.addCatalogGame(item!.id);
      await refreshAll();
      pushToast({
        kind: "success",
        title: t("Added to your library"),
        message: t("{title} is ready. Attach an executable any time to start tracking playtime.", {
          title: game.title,
        }),
      });
      onClose();
      navigate(`/game/${game.id}`);
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not add game"), message: String(error) });
    } finally {
      setBusy(false);
    }
  }

  async function startDownload() {
    if (!selectedDownload) return;
    // Prime WebAudio while the click is still a user gesture.
    primeAudio();
    setBusy(true);
    try {
      await api.startDownload({
        url: selectedDownload.url,
        title: item!.title,
        destDir,
        catalogUid: item!.id,
        extract,
        createShortcut,
        deleteArchives,
        coverUrl: cover ?? undefined,
      });
      await refreshAll();
      pushToast({
        kind: "success",
        title: t("Download started"),
        message: t("{title} is downloading to {dir}", { title: item!.title, dir: destDir }),
      });
      onClose();
      navigate("/downloads");
    } catch (error) {
      pushToast({ kind: "error", title: t("Download failed to start"), message: String(error) });
    } finally {
      setBusy(false);
    }
  }

  async function chooseFolder() {
    const folder = await pickDirectory(t("Choose install folder"));
    if (folder) setDestDir(folder);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("Install game")}
      subtitle={`${item.sourceName} · ${releaseLabel}`}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel")}
          </Button>
          {isMetadataOnly ? (
            <Button variant="primary" loading={busy} icon={<Layers size={15} />} onClick={() => void addToLibrary()}>
              {t("Add to library")}
            </Button>
          ) : (
            <Button variant="primary" loading={busy} icon={<Download size={15} />} onClick={() => void startDownload()}>
              {t("Install")}
            </Button>
          )}
        </>
      }
    >
      <div className="flex gap-5">
        {cover ? (
          <img
            src={cover}
            alt={item.title}
            className="h-52 w-36 shrink-0 rounded-xl border border-white/10 object-cover shadow-glass"
          />
        ) : (
          <div className="cover-fallback h-52 w-36 shrink-0 rounded-xl border border-white/10" />
        )}
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-xl font-semibold tracking-tight text-white">{item.title}</h4>
          <p className="mt-1 text-[11px] text-white/35">
            {meta || t("No metadata provided")}
          </p>
          <p className="mt-3 line-clamp-4 text-[12px] leading-relaxed text-white/50">
            {item.description.trim()
              ? item.description
              : t("Release from {source}", { source: item.sourceName })}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="chip">
              <HardDrive size={10} /> {formatBytes(item.sizeBytes)}
            </span>
            <span className="chip">
              <Sparkles size={10} />{" "}
              {countPending
                ? t("Counting achievements…")
                : t("{n} achievements", { n: displayCount })}
            </span>
            <span className="chip">
              <Check size={10} className="text-emerald-400" /> {t("No paywalls")}
            </span>
          </div>
        </div>
      </div>

      {isMetadataOnly ? (
        <div className="mt-6 rounded-xl border border-accent/20 bg-accent/[0.06] p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-accent-soft">
            <Wand2 size={13} /> {t("Metadata-only entry")}
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">
            {t(
              "This entry has no download link — only metadata. Add it to your library to track playtime, achievements and showcases. To download real builds, add an external source with direct URLs or magnet links in",
            )}{" "}
            <span className="text-white/70">{t("Sources")}</span>.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <div>
            <div className="label">{t("Download option")}</div>
            <div className="space-y-2">
              {downloads.map((download, index) => (
                <button
                  key={`${download.name}-${index}`}
                  onClick={() => setSelected(index)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition",
                    selected === index
                      ? "border-accent/40 bg-accent/[0.08]"
                      : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14]",
                  )}
                >
                  <div
                    className={cx(
                      "grid h-8 w-8 place-items-center rounded-lg",
                      selected === index ? "bg-accent/20 text-accent-soft" : "bg-white/[0.04] text-white/35",
                    )}
                  >
                    <Download size={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-white/80">{t(download.name)}</div>
                    <div className="text-[9.5px] uppercase tracking-wide text-white/30">
                      {t(download.kind)} · {download.sizeBytes ? formatBytes(download.sizeBytes) : t("size unknown")}
                    </div>
                  </div>
                  <div
                    className={cx(
                      "grid h-4 w-4 place-items-center rounded-full border",
                      selected === index ? "border-accent bg-accent text-white" : "border-white/20",
                    )}
                  >
                    {selected === index && <Check size={10} />}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="label">{t("Install folder")}</div>
            <div className="flex gap-2">
              <input value={destDir} onChange={(event) => setDestDir(event.target.value)} className="input-base flex-1 font-mono text-[11px]" />
              <Button variant="secondary" icon={<FolderOpen size={14} />} onClick={() => void chooseFolder()}>
                {t("Browse")}
              </Button>
            </div>
            <p className="mt-1.5 text-[10px] text-white/30">
              {t("A folder named {name} will be created inside this folder.", { name: item.title })}
            </p>
          </div>

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <input
                type="checkbox"
                checked={createShortcut}
                onChange={(event) => setCreateShortcut(event.target.checked)}
                className="h-4 w-4 accent-[rgb(var(--accent))]"
              />
              <div>
                <div className="text-[12px] font-medium text-white/75">{t("Create desktop shortcut")}</div>
                <div className="text-[10px] text-white/30">
                  {t("Adds a launch shortcut for the installed game to your desktop.")}
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <input
                type="checkbox"
                checked={extract}
                onChange={(event) => setExtract(event.target.checked)}
                className="h-4 w-4 accent-[rgb(var(--accent))]"
              />
              <div>
                <div className="text-[12px] font-medium text-white/75">{t("Auto-extract downloaded files")}</div>
                <div className="text-[10px] text-white/30">
                  {t("Unpacks ZIP, RAR and 7z archives and scans for the game executable.")}
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <input
                type="checkbox"
                checked={deleteArchives}
                onChange={(event) => setDeleteArchives(event.target.checked)}
                className="h-4 w-4 accent-[rgb(var(--accent))]"
              />
              <div>
                <div className="text-[12px] font-medium text-white/75">{t("Always delete archive files after extraction")}</div>
                <div className="text-[10px] text-white/30">
                  {t("Frees disk space once the archive has been unpacked.")}
                </div>
              </div>
            </label>
          </div>

          <div className="rounded-xl border border-white/[0.05] bg-black/20 p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] text-white/35">
              <span>{t("Estimated download")}</span>
              <span>{formatBytes(selectedDownload?.sizeBytes ?? item.sizeBytes)}</span>
            </div>
            <ProgressBar value={0} />
          </div>
        </div>
      )}
    </Modal>
  );
}
