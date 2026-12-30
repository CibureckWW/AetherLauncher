import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Download,
  FolderOpen,
  HardDrive,
  Link2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { api, pickDirectory } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader } from "../components/ui/PageHeader";
import { ProgressBar } from "../components/ui/ProgressBar";
import { formatBytes, formatEta, formatSpeed, cx, shortPath } from "../lib/format";
import { useI18n } from "../i18n/useI18n";
import type { DownloadTask } from "../lib/types";

export function DownloadsPage() {
  const { t } = useI18n();
  const downloads = useAppStore((state) => state.downloads);
  const settings = useAppStore((state) => state.settings);
  const games = useAppStore((state) => state.games);
  const refreshDownloads = useAppStore((state) => state.refreshDownloads);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const [formOpen, setFormOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [destDir, setDestDir] = useState(settings.downloadsDir ?? "");
  const [extract, setExtract] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDestDir(settings.downloadsDir ?? "");
  }, [settings.downloadsDir]);

  const active = downloads.filter((download) => ["downloading", "paused", "queued", "extracting"].includes(download.status));
  const history = downloads.filter((download) => !["downloading", "paused", "queued", "extracting"].includes(download.status));
  const hasActive = active.length > 0;

  useEffect(() => {
    // Progress/completion events keep the store fresh; polling is only a
    // fallback while a transfer is actually active. Idle/history-only pages
    // should not hit the backend every 5 seconds.
    if (!hasActive) return;
    const timer = window.setInterval(() => void refreshDownloads(), 5000);
    return () => window.clearInterval(timer);
  }, [hasActive, refreshDownloads]);

  async function start() {
    if (!url.trim()) {
      pushToast({
        kind: "error",
        title: t("Link required"),
        message: t("Paste a direct HTTP(S) link or a magnet link."),
      });
      return;
    }
    setBusy(true);
    try {
      const isTorrent =
        url.trim().toLowerCase().startsWith("magnet:") ||
        url.trim().toLowerCase().split("?")[0].endsWith(".torrent");
      const fileName = isTorrent ? "" : decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? "");
      await api.startDownload({
        url: url.trim(),
        title: title.trim() || fileName || t(isTorrent ? "Torrent download" : "Custom download"),
        destDir,
        extract,
        createShortcut: true,
        deleteArchives: true,
      });
      await refreshAll();
      pushToast({
        kind: "success",
        title: t("Download queued"),
        message: t("Track progress on this page."),
      });
      setUrl("");
      setTitle("");
      setFormOpen(false);
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not start download"), message: String(error) });
    } finally {
      setBusy(false);
    }
  }

  async function testDownload() {
    setBusy(true);
    try {
      await api.startDownload({
        url: "https://speed.cloudflare.com/__down?bytes=25000000",
        title: t("Aether network speed test (25 MB)"),
        destDir,
        extract: false,
      });
      await refreshDownloads();
      pushToast({
        kind: "success",
        title: t("Test download started"),
        message: t("A 25 MB file is downloading to your folder."),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Test failed"), message: String(error) });
    } finally {
      setBusy(false);
    }
  }

  async function chooseFolder() {
    const folder = await pickDirectory(t("Choose download folder"));
    if (folder) setDestDir(folder);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("Transfer hub")}
        title={t("Downloads")}
        description={t(
          "Direct downloads and torrents with pause, resume, speed, ETA, automatic extraction and library import.",
        )}
        actions={
          <>
            <Button variant="secondary" icon={<Zap size={15} />} loading={busy} onClick={() => void testDownload()}>
              {t("Test speed")}
            </Button>
            <Button variant="primary" icon={<Download size={15} />} onClick={() => setFormOpen((open) => !open)}>
              {t("New download")}
            </Button>
          </>
        }
      />

      {formOpen && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">
              <Link2 size={13} className="text-accent" /> {t("Add a download")}
            </div>
            <button onClick={() => setFormOpen(false)} className="text-white/30 hover:text-white">
              <X size={15} />
            </button>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_240px]">
            <div>
              <div className="label">{t("Direct link or magnet URI")}</div>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://source.example/game.zip  ·  magnet:?xt=urn:btih:…"
                className="input-base font-mono text-[11px]"
              />
            </div>
            <div>
              <div className="label">{t("Display title (optional)")}</div>
              <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("My game download")} className="input-base" />
            </div>
            <div className="lg:col-span-2">
              <div className="label">{t("Destination")}</div>
              <div className="flex gap-2">
                <input value={destDir} onChange={(event) => setDestDir(event.target.value)} className="input-base flex-1 font-mono text-[11px]" />
                <Button variant="secondary" icon={<FolderOpen size={14} />} onClick={() => void chooseFolder()}>
                  {t("Browse")}
                </Button>
                <Button variant="primary" loading={busy} icon={<Download size={14} />} onClick={() => void start()}>
                  {t("Download")}
                </Button>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[10.5px] text-white/40">
              <input type="checkbox" checked={extract} onChange={(event) => setExtract(event.target.checked)} className="h-3.5 w-3.5 accent-[rgb(var(--accent))]" />
              {t("Extract ZIP archives and detect the game executable")}
            </label>
            <span className="text-[10px] text-white/25">
              {t("Torrents and direct links both download inside Aether.")}
            </span>
          </div>
        </motion.div>
      )}

      {active.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{t("Active transfers")} <span className="ml-1 text-[11px] font-normal text-white/30">{active.length}</span></h2>
            <span className="flex items-center gap-1.5 text-[10px] text-emerald-300/70">
              <RefreshCw size={10} className="animate-spin" /> {t("Live")}
            </span>
          </div>
          {active.map((download) => (
            <DownloadRow key={download.id} download={download} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Download size={24} />}
          title={t("No active downloads")}
          description={t(
            "Grab a game from a connected source, or paste any direct link. Aether will resume interrupted transfers automatically.",
          )}
          action={
            <>
              <Button variant="primary" icon={<Download size={14} />} onClick={() => setFormOpen(true)}>
                {t("Add a link")}
              </Button>
              <Button variant="secondary" onClick={() => navigate("/sources")}>
                {t("Browse sources")}
              </Button>
            </>
          }
        />
      )}

      {history.length > 0 && (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="section-title">{t("History")}</h2>
            <button
              onClick={async () => {
                await api.clearFinishedDownloads();
                await refreshDownloads();
              }}
              className="flex items-center gap-1 text-[10px] text-white/30 transition hover:text-rose-300"
            >
              <Trash2 size={11} /> {t("Clear finished")}
            </button>
          </div>
          <div className="space-y-1.5">
            {history.map((download) => {
              const game = games.find((entry) => entry.id === download.gameId);
              return (
                <div key={download.id} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-2.5">
                  <div
                    className={cx(
                      "grid h-8 w-8 place-items-center rounded-lg",
                      download.status === "completed"
                        ? "bg-emerald-500/10 text-emerald-300"
                        : download.status === "failed"
                          ? "bg-rose-500/10 text-rose-300"
                          : "bg-white/[0.04] text-white/30",
                    )}
                  >
                    {download.status === "completed" ? <Check size={14} /> : download.status === "failed" ? <AlertCircle size={14} /> : <X size={14} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-white/70">{download.title}</div>
                    <div className="truncate text-[9.5px] text-white/25">
                      {formatBytes(download.downloadedBytes)} · {shortPath(download.dest, 60)}
                    </div>
                  </div>
                  <span
                    className={cx(
                      "rounded-md px-2 py-0.5 text-[9px] font-medium capitalize",
                      download.status === "completed"
                        ? "bg-emerald-500/10 text-emerald-300"
                        : download.status === "failed"
                          ? "bg-rose-500/10 text-rose-300"
                          : "bg-white/[0.04] text-white/35",
                    )}
                  >
                    {t(download.status)}
                  </span>
                  {game && (
                    <button onClick={() => navigate(`/game/${game.id}`)} className="text-[10px] text-accent-soft hover:underline">
                      {t("Open game")}
                    </button>
                  )}
                  <button
                    onClick={() => void api.revealPath(download.dest)}
                    className="grid h-7 w-7 place-items-center rounded-md text-white/25 transition hover:bg-white/[0.06] hover:text-white/70"
                    title={t("Show in folder")}
                  >
                    <FolderOpen size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3">
        <div className="flex items-center gap-2 text-[10.5px] text-white/35">
          <HardDrive size={12} className="text-accent" />
          {t("Default install folder:")} <span className="font-mono text-white/50">{settings.downloadsDir ?? t("not configured")}</span>
          <button onClick={() => navigate("/settings")} className="ml-auto text-[10px] text-accent-soft hover:underline">
            {t("Change")}
          </button>
        </div>
      </div>
    </div>
  );
}

function DownloadRow({ download }: { download: DownloadTask }) {
  const { t } = useI18n();
  const refreshDownloads = useAppStore((state) => state.refreshDownloads);
  const pushToast = useAppStore((state) => state.pushToast);
  const percent = download.totalBytes ? (download.downloadedBytes / download.totalBytes) * 100 : 0;

  async function action(kind: "pause" | "resume" | "cancel") {
    try {
      if (kind === "pause") await api.pauseDownload(download.id);
      if (kind === "resume") await api.resumeDownload(download.id);
      if (kind === "cancel") await api.cancelDownload(download.id);
      await refreshDownloads();
    } catch (error) {
      pushToast({ kind: "error", title: t("Download action failed"), message: String(error) });
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass overflow-hidden rounded-2xl p-4">
      <div className="flex items-start gap-3.5">
        <div className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-accent/20 bg-accent/10 text-accent-soft">
          {download.coverUrl ? (
            <img src={download.coverUrl} alt={download.title} className="h-full w-full object-cover" />
          ) : (
            <Download size={17} />
          )}
          {download.status === "downloading" && <span className="absolute right-0.5 top-0.5 h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-white">{download.title}</div>
              <div className="mt-0.5 truncate text-[9.5px] text-white/25">{shortPath(download.dest, 70)}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {download.status === "paused" ? (
                <button onClick={() => void action("resume")} className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-emerald-300 transition hover:bg-emerald-500/15" title={t("Resume")}>
                  <Play size={12} fill="currentColor" />
                </button>
              ) : (
                <button onClick={() => void action("pause")} className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-white/50 transition hover:bg-white/[0.08]" title={t("Pause")}>
                  <Pause size={12} />
                </button>
              )}
              <button onClick={() => void action("cancel")} className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-rose-300/70 transition hover:bg-rose-500/15 hover:text-rose-200" title={t("Cancel")}>
                <X size={13} />
              </button>
            </div>
          </div>

          <div className="mt-3">
            <ProgressBar value={percent} height="h-1.5" shimmer={download.status === "downloading"} />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-3 text-white/35">
                <span className="font-mono text-white/55">{percent.toFixed(1)}%</span>
                <span>{formatBytes(download.downloadedBytes)} / {formatBytes(download.totalBytes)}</span>
                <span className="flex items-center gap-1 text-emerald-300/80">
                  <ChevronDown size={10} /> {download.status === "paused" ? t("Paused") : formatSpeed(download.speedBps)}
                </span>
                {download.status !== "paused" && <span>{t("ETA")} {formatEta(download.etaSeconds)}</span>}
              </div>
              <div className="flex items-center gap-2">
                {download.extract && <span className="chip py-0.5 text-[8.5px]">{t("auto-extract")}</span>}
                {download.createShortcut && <span className="chip py-0.5 text-[8.5px]">{t("shortcut")}</span>}
                <button onClick={() => void api.revealPath(download.dest)} className="flex items-center gap-1 text-[10px] text-white/30 hover:text-white/70">
                  <FolderOpen size={11} /> {t("Folder")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
