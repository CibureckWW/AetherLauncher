import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileJson,
  Globe2,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Rss,
  Server,
  ShieldCheck,
  Square,
  Trash2,
  Wand2,
} from "lucide-react";
import { api, openExternal } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader } from "../components/ui/PageHeader";
import { Modal } from "../components/ui/Modal";
import { cx, formatBytes, timeAgo } from "../lib/format";
import { useI18n } from "../i18n/useI18n";
import type { Source, SourcePreset } from "../lib/types";

const exampleJson = `{
  "name": "My Aether catalog",
  "games": [
    {
      "id": "example-game",
      "title": "Example Game",
      "description": "A short description of the game.",
      "developer": "Studio",
      "publisher": "Publisher",
      "genres": ["RPG", "Open World"],
      "releaseDate": "2024-01-01",
      "steamAppId": 123456,
      "sizeBytes": 15000000000,
      "cover": "https://cdn.example.com/cover.jpg",
      "banner": "https://cdn.example.com/banner.jpg",
      "requirements": {
        "minimum": "Windows 10 · 8 GB RAM · GTX 1060",
        "recommended": "Windows 11 · 16 GB RAM · RTX 3070"
      },
      "downloads": [
        {
          "name": "Direct mirror",
          "url": "https://cdn.example.com/game.zip",
          "sizeBytes": 15000000000,
          "kind": "http"
        },
        {
          "name": "Torrent",
          "url": "magnet:?xt=urn:btih:...",
          "kind": "magnet"
        }
      ],
      "achievements": [
        {
          "name": "FIRST_STEPS",
          "title": "First Steps",
          "description": "Begin your journey.",
          "icon": "🌱",
          "rarity": 62.4
        }
      ]
    }
  ]
}`;

type Translator = (source: string, vars?: Record<string, string | number>) => string;

/** Compact "last overall sync" label: just now / 15 min ago / Today, 01:40 / 17.12.2026, 22:10. */
function bulkSyncLabel(timestamp: number | null, now: number, language: "ru" | "en", t: Translator): string {
  if (!timestamp) return t("not yet");
  const diff = Math.max(0, now - timestamp);
  if (diff < 60) return t("just now");
  if (diff < 3600) return t("{n} min ago", { n: Math.floor(diff / 60) });
  const locale = language === "ru" ? "ru-RU" : "en-US";
  const date = new Date(timestamp * 1000);
  const today = new Date(now * 1000);
  const time = date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === today.toDateString()) return `${t("Today")}, ${time}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return `${t("Yesterday")}, ${time}`;
  return `${date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" })}, ${time}`;
}

export function SourcesPage() {
  const { t, language } = useI18n();
  const sources = useAppStore((state) => state.sources);
  const catalog = useAppStore((state) => state.catalog);
  const settings = useAppStore((state) => state.settings);
  const bulk = useAppStore((state) => state.bulkSync);
  const startBulkSync = useAppStore((state) => state.startBulkSync);
  const stopBulkSync = useAppStore((state) => state.stopBulkSync);
  const updateSource = useAppStore((state) => state.updateSource);
  const dropSource = useAppStore((state) => state.dropSource);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [presets, setPresets] = useState<SourcePreset[]>([]);
  const [presetBusy, setPresetBusy] = useState<string | null>(null);
  const [lastBulk, setLastBulk] = useState<number | null>(null);
  const [clock, setClock] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    void api
      .listSourcePresets()
      .then(setPresets)
      .catch((error) => console.error("source presets", error));
  }, [sources]);

  useEffect(() => {
    const stamp = Number(settings.sourcesBulkSyncedAt ?? 0);
    setLastBulk(Number.isFinite(stamp) && stamp > 0 ? stamp : null);
  }, [settings.sourcesBulkSyncedAt]);

  // Keep the relative part of the plaque ("15 мин. назад") honest while the
  // page stays open without forcing a full catalog re-render.
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Math.floor(Date.now() / 1000)), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const totals = useMemo(() => {
    const enabled = sources.filter((source) => source.enabled);
    return {
      enabled: enabled.length,
      sources: sources.length,
      entries: catalog.length,
      size: catalog.reduce((sum, item) => sum + item.sizeBytes, 0),
    };
  }, [sources, catalog]);

  async function addSource() {
    if (!url.trim()) {
      pushToast({
        kind: "error",
        title: t("Source URL required"),
        message: t("Paste a direct link to a JSON catalog."),
      });
      return;
    }
    setSaving(true);
    try {
      const created = await api.addSource(name.trim(), url.trim());
      updateSource(created);
      pushToast({
        kind: "success",
        title: t("Source connected"),
        message: t("{name} · {n} catalog entries imported.", { name: created.name, n: created.gameCount }),
      });
      setAddOpen(false);
      setName("");
      setUrl("");
    } catch (error) {
      pushToast({ kind: "error", title: t("Source could not be loaded"), message: String(error) });
    } finally {
      setSaving(false);
    }
  }

  async function connectPreset(preset: SourcePreset, options?: { refresh?: boolean; quiet?: boolean }) {
    setPresetBusy(preset.id);
    try {
      const existing = sources.find((source) => source.url === preset.url);
      const reenabled = Boolean(existing && !existing.enabled);
      const created = existing
        ? existing.enabled
          ? existing
          : await api.toggleSource(existing.id)
        : await api.installSourcePreset(preset.id);
      // Apply the row immediately; catalog rows (when new) stream in through the
      // debounced `catalog:updated` event.
      updateSource(created);
      if (!options?.quiet) {
        pushToast({
          kind: "success",
          title: reenabled ? t("Source enabled") : t("Source connected"),
          message: reenabled
            ? t("{name} is back in your catalog.", { name: created.name })
            : t("{name} · {n} releases imported.", { name: created.name, n: created.gameCount }),
        });
      }
      return created;
    } catch (error) {
      if (!options?.quiet) {
        pushToast({ kind: "error", title: t("Source could not be loaded"), message: String(error) });
      }
      throw error;
    } finally {
      setPresetBusy(null);
    }
  }

  async function connectAllPresets() {
    const pending = presets.filter((entry) => !entry.installed || !entry.enabled);
    let imported = 0;
    let releases = 0;
    for (const preset of pending) {
      try {
        const created = await connectPreset(preset, { refresh: false, quiet: true });
        imported += 1;
        releases += created.gameCount;
      } catch (error) {
        console.error("preset", preset.id, error);
      }
    }
    if (imported > 0) {
      pushToast({
        kind: "success",
        title: t("Sources connected"),
        message: t("{n} sources · {releases} releases imported.", { n: imported, releases }),
      });
    }
  }

  async function sync(source: Source) {
    setBusyId(source.id);
    try {
      const updated = await api.syncSource(source.id);
      updateSource(updated);
      pushToast({
        kind: "success",
        title: t("Synced {name}", { name: updated.name }),
        message: t("{n} entries up to date.", { n: updated.gameCount }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Sync failed"), message: String(error) });
    } finally {
      setBusyId(null);
    }
  }

  /**
   * The queue itself lives in the store (`startBulkSync`) so navigating away
   * cannot spawn a second parallel run; this page only renders its progress.
   */

  async function toggle(source: Source) {
    // Flip instantly; the DB write is fast and must never wait for a catalog
    // reload (that was the freeze on the toggle switch).
    updateSource({ ...source, enabled: !source.enabled });
    try {
      const updated = await api.toggleSource(source.id);
      updateSource(updated);
    } catch (error) {
      updateSource(source);
      pushToast({ kind: "error", title: t("Could not update source"), message: String(error) });
    }
  }

  async function remove(source: Source) {
    if (!window.confirm(t("Remove “{name}”? Catalog entries from this source will disappear.", { name: source.name }))) return;
    try {
      await api.removeSource(source.id);
      dropSource(source.id);
      pushToast({ kind: "info", title: t("Source removed"), message: source.name });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not remove source"), message: String(error) });
    }
  }

  function copySchema() {
    void navigator.clipboard.writeText(exampleJson);
    pushToast({
      kind: "success",
      title: t("Schema copied"),
      message: t("Paste it into your catalog generator or repository."),
    });
  }

  const bulkLabel = bulkSyncLabel(lastBulk, clock, language, t);
  const progressLabel = bulk
    ? bulk.cancel
      ? t("Stopping…")
      : t("Syncing ({done}/{total}): {name}", {
          done: bulk.index,
          total: bulk.total,
          name: bulk.currentName || "…",
        })
    : "";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("Download sources")}
        title={t("Bring your own catalog")}
        description={t(
          "Aether never bundles game content. Connect JSON catalogs or torrent indexes you trust — exactly like Hydra sources, but with a documented schema.",
        )}
        actions={
          <>
            <div className="flex flex-wrap items-center gap-2">
              {bulk ? (
                <>
                  <div className="glass flex h-10 max-w-[300px] items-center gap-2 rounded-xl px-3.5 text-[12px] text-white/70">
                    <Loader2 size={14} className="shrink-0 animate-spin text-accent-soft" />
                    <span className="truncate" title={progressLabel}>
                      {progressLabel}
                    </span>
                  </div>
                  <Button
                    variant="danger"
                    icon={<Square size={12} />}
                    disabled={bulk.cancel}
                    onClick={stopBulkSync}
                    title={t("Stop")}
                  >
                    {bulk.cancel ? t("Stopping…") : t("Stop")}
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  className="border-accent/25 bg-accent/[0.08] text-white/90 shadow-[0_10px_30px_-18px_rgb(var(--accent)/0.9)] hover:border-accent/45 hover:bg-accent/[0.14]"
                  icon={<RefreshCw size={15} />}
                  disabled={totals.enabled === 0 || busyId !== null}
                  onClick={() => void startBulkSync()}
                  title={totals.enabled === 0 ? t("Enable at least one source to sync.") : t("Sync all")}
                >
                  {t("Sync all")}
                </Button>
              )}
              <div
                className="glass flex h-10 items-center gap-2 rounded-xl px-3.5 text-[11px] text-white/40"
                title={t("Overall sync:") + " " + bulkLabel}
              >
                <Clock size={13} className="shrink-0 text-accent-soft/80" />
                <span className="whitespace-nowrap">
                  {t("Overall sync:")} <span className="font-medium text-white/70">{bulkLabel}</span>
                </span>
              </div>
            </div>
            <Button variant="secondary" icon={<FileJson size={15} />} onClick={() => setSchemaOpen(true)}>
              {t("Schema")}
            </Button>
            <Button variant="primary" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
              {t("Add source")}
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-4">
        {[
          { label: "Connected sources", value: `${totals.enabled}/${totals.sources}`, icon: Server },
          { label: "Catalog entries", value: String(totals.entries), icon: Globe2 },
          { label: "Aggregate size", value: formatBytes(totals.size), icon: Rss },
          { label: "Your freedom", value: "100%", icon: ShieldCheck },
        ].map((entry) => (
          <div key={entry.label} className="glass flex items-center gap-3 rounded-xl p-3.5">
            <div className="grid h-9 w-9 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-accent-soft">
              <entry.icon size={15} />
            </div>
            <div>
              <div className="font-display text-[16px] font-semibold text-white">{entry.value}</div>
              <div className="text-[9px] uppercase tracking-[0.12em] text-white/30">{t(entry.label)}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-200">
              <Layers size={17} />
            </div>
            <div>
              <h3 className="font-display text-[14px] font-semibold text-white">{t("Recommended repack sources")}</h3>
              <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-white/40">
                {t(
                  "One click connects up to 10 Hydra-format feeds — FitGirl, GOG, Xatab, Online-Fix, EMPRESS, SteamRip, RuTracker + Rutor, Rutor, Torrent Igruha and DODI. Releases are matched to your Steam library by title.",
                )}
              </p>
            </div>
          </div>
          {presets.some((preset) => !preset.installed) && (
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={13} />}
              loading={presetBusy !== null}
              onClick={() => void connectAllPresets()}
            >
              {t("Connect all")}
            </Button>
          )}
        </div>
        <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {presets.map((preset) => (
            <div
              key={preset.id}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[12px] font-medium text-white/80">{preset.name}</span>
                  <span className="chip py-0.5 text-[8px] uppercase tracking-wide">hydra</span>
                </div>
                <div className="truncate text-[9.5px] text-white/30">{t(preset.description)}</div>
              </div>
              {preset.installed && preset.enabled ? (
                <span className="flex shrink-0 items-center gap-1 rounded-md bg-emerald-400/10 px-2 py-1 text-[9px] font-medium text-emerald-300/85">
                  <CheckCircle2 size={10} /> {t("Connected")}
                </span>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={presetBusy === preset.id}
                  disabled={presetBusy !== null}
                  icon={<Plus size={12} />}
                  onClick={() => void connectPreset(preset)}
                >
                  {preset.installed ? t("Enable") : t("Connect")}
                </Button>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-[9.5px] leading-relaxed text-white/25">
          {t(
            "The first sync may take a minute: RuTracker ships ~35,000 releases. Magnet and direct links are downloaded inside Aether.",
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-400/15 bg-cyan-400/[0.04] px-4 py-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-cyan-300/80" />
          <div>
            <div className="text-[11px] font-medium text-cyan-100/80">{t("You are in control of your sources")}</div>
            <div className="mt-0.5 text-[10px] leading-relaxed text-white/35">
              {t(
                "Sources are plain JSON URLs. Aether imports metadata, downloads, magnet links and achievement definitions. Nothing is uploaded anywhere; your library stays on this PC.",
              )}
            </div>
          </div>
        </div>
      </div>

      {sources.length === 0 ? (
        <EmptyState
          icon={<Rss size={23} />}
          title={t("No sources connected")}
          description={t(
            "Add a JSON catalog URL to fill Discover with games, downloads and achievement sets.",
          )}
          action={
            <Button variant="primary" icon={<Plus size={14} />} onClick={() => setAddOpen(true)}>
              {t("Add your first source")}
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {sources.map((source, index) => {
            const rowSyncing = bulk?.currentId === source.id;
            return (
            <motion.div
              key={source.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className={cx(
                "glass flex flex-wrap items-center gap-4 rounded-2xl p-4 transition",
                !source.enabled && "opacity-60",
                rowSyncing && "border-accent/35 bg-accent/[0.05]",
              )}
            >
              <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-accent-soft">
                {source.kind === "builtin" ? <StarIcon /> : <Rss size={17} />}
                <span
                  className={cx(
                    "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0b0b14]",
                    source.enabled ? "bg-emerald-400" : "bg-white/25",
                  )}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[13px] font-semibold text-white">{source.name}</h3>
                  <span className="chip py-0.5 text-[8.5px] uppercase tracking-wide">{source.kind}</span>
                  {source.error && (
                    <span className="flex items-center gap-1 rounded-md bg-amber-400/10 px-1.5 py-0.5 text-[8.5px] text-amber-300">
                      <AlertCircle size={9} /> {source.error}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 truncate font-mono text-[9.5px] text-white/25">{source.url}</div>
              </div>

              <div className="hidden items-center gap-6 md:flex">
                <div className="text-center">
                  <div className="text-[12px] font-semibold text-white/75">{source.gameCount}</div>
                  <div className="text-[8.5px] uppercase tracking-wide text-white/25">{t("entries")}</div>
                </div>
                <div className="text-center">
                  <div className="text-[12px] font-semibold text-white/75">{source.lastSync ? timeAgo(source.lastSync) : t("never")}</div>
                  <div className="text-[8.5px] uppercase tracking-wide text-white/25">{t("last sync")}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => void sync(source)}
                  disabled={busyId === source.id || bulk !== null}
                  className={cx("icon-btn", rowSyncing && "text-accent-soft")}
                  title={rowSyncing ? progressLabel : t("Sync source")}
                >
                  {busyId === source.id || rowSyncing ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <RefreshCw size={14} />
                  )}
                </button>
                <button
                  onClick={() => void toggle(source)}
                  disabled={bulk !== null}
                  className={cx(
                    "relative h-6 w-10 rounded-full border transition",
                    source.enabled ? "border-accent/40 bg-accent/30" : "border-white/10 bg-white/[0.06]",
                    bulk !== null && "cursor-not-allowed opacity-50",
                  )}
                  title={source.enabled ? t("Disable source") : t("Enable source")}
                >
                  <span
                    className={cx(
                      "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
                      source.enabled ? "left-[18px]" : "left-0.5",
                    )}
                  />
                </button>
                <button
                  onClick={() => void remove(source)}
                  disabled={bulk !== null}
                  className={cx(
                    "icon-btn hover:border-rose-400/20 hover:bg-rose-500/10 hover:text-rose-300",
                    bulk !== null && "cursor-not-allowed opacity-50",
                  )}
                  title={t("Remove source")}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </motion.div>
            );
          })}
        </div>
      )}

      <div className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-accent-soft">
              <FileJson size={17} />
            </div>
            <div>
              <h3 className="font-display text-[14px] font-semibold text-white">{t("How sources work")}</h3>
              <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-white/40">
                {t(
                  "A source is a JSON document with a games array or a Hydra-style downloads array. Aether accepts direct HTTP(S) archives, ZIP/RAR/7z extraction, magnet links through its built-in torrent engine and full achievement definitions.",
                )}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={<Copy size={13} />} onClick={copySchema}>
              {t("Copy schema")}
            </Button>
            <Button variant="secondary" size="sm" icon={<ExternalIcon />} onClick={() => void openExternal("https://github.com/hydralauncher/hydra")}>
              {t("Hydra reference")}
            </Button>
          </div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            [t("1 · Connect"), t("Add any HTTPS JSON catalog URL. Local file URLs are supported for development.")],
            [t("2 · Discover"), t("Entries appear instantly in Discover with covers, sizes, achievements and requirements.")],
            [t("3 · Download or import"), t("Direct links stream with resume support. Magnet links open your torrent app. Metadata-only entries can be added instantly.")],
          ].map(([title, copy]) => (
            <div key={title} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-accent-soft/80">{title}</div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-white/35">{copy}</p>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("Add download source")}
        subtitle={t("A JSON catalog URL — no account, no API key, no subscription.")}
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              {t("Cancel")}
            </Button>
            <Button variant="primary" loading={saving} icon={<Plus size={14} />} onClick={() => void addSource()}>
              {t("Connect source")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="label">{t("Source name (optional)")}</div>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("My community catalog")} className="input-base" />
          </div>
          <div>
            <div className="label">{t("Catalog URL")}</div>
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://raw.githubusercontent.com/you/catalog/main/aether.json"
              className="input-base font-mono text-[11px]"
            />
            <p className="mt-1.5 text-[10px] leading-relaxed text-white/25">
              {t("Must return a JSON object with a games array or a Hydra downloads array. The schema is documented in docs/SOURCES.md inside the project.")}
            </p>
          </div>
          <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-3.5">
            <div className="flex items-start gap-2 text-[10.5px] leading-relaxed text-white/40">
              <AlertCircle size={13} className="mt-0.5 shrink-0 text-amber-300/80" />
              <span>
                {t(
                  "Only connect sources you trust. Aether shows metadata and opens download URLs, but never executes anything until you explicitly launch a game. Malicious catalogs are your responsibility — treat them like any downloaded file.",
                )}
              </span>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={schemaOpen}
        onClose={() => setSchemaOpen(false)}
        title={t("Aether source schema")}
        subtitle={t("Minimal JSON catalog — tolerant parser, extra fields are ignored.")}
        size="lg"
        footer={
          <>
            <Button variant="secondary" icon={<Copy size={14} />} onClick={copySchema}>
              {t("Copy example")}
            </Button>
            <Button variant="primary" onClick={() => setSchemaOpen(false)}>
              {t("Done")}
            </Button>
          </>
        }
      >
        <pre className="max-h-[52vh] overflow-auto rounded-xl border border-white/[0.06] bg-black/40 p-4 font-mono text-[10.5px] leading-relaxed text-white/60">
          {exampleJson}
        </pre>
        <div className="mt-4 grid gap-2 text-[10.5px] text-white/35 sm:grid-cols-2">
          <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
            {t(
              "Field aliases supported: title/name, cover/coverImage/image, banner/bannerImage/libraryImage, steamAppId/appId, downloads/uris.",
            )}
          </div>
          <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
            {t(
              "Archive handling: .zip is extracted automatically, then the largest likely game .exe is linked and added to your library.",
            )}
          </div>
        </div>
      </Modal>

      <div className="flex items-center justify-end">
        <button onClick={() => navigate("/")} className="text-[10.5px] text-white/30 transition hover:text-white/70">
          {t("Explore catalog →")}
        </button>
      </div>
    </div>
  );
}

function StarIcon() {
  return <CheckCircle2 size={17} />;
}

function ExternalIcon() {
  return <Globe2 size={13} />;
}
