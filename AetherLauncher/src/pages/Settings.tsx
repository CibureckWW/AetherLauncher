import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  CloudDownload,
  Copy,
  Database,
  Download,
  ExternalLink,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Heart,
  Info,
  Monitor,
  Palette,
  Play,
  Power,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
  UsersRound,
  Volume2,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";
import { api, assetUrl, isTauri, openExternal, pickDirectory } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/Button";
import { AetherLogo } from "../components/ui/AetherLogo";
import { PageHeader } from "../components/ui/PageHeader";
import { ProgressBar } from "../components/ui/ProgressBar";
import { cx, formatDate, formatHours, timeAgo } from "../lib/format";
import { LANGUAGES } from "../i18n";
import { useI18n } from "../i18n/useI18n";
import type { AppInfo, ScanSummary, SyncQueueItem } from "../lib/types";

const tabs = [
  { id: "general", label: "General", icon: Settings },
  { id: "account", label: "Аккаунт", icon: UserRound },
  { id: "downloads", label: "Downloads", icon: Download },
  { id: "achievements", label: "Achievements", icon: Trophy },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "data", label: "Data", icon: Database },
  { id: "about", label: "About", icon: Info },
] as const;

type Tab = (typeof tabs)[number]["id"];
const accents = ["#8b5cf6", "#22d3ee", "#f472b6", "#34d399", "#fb923c", "#60a5fa", "#facc15"];

export function SettingsPage() {
  const { language, setLanguage, t } = useI18n();
  const settings = useAppStore((state) => state.settings);
  const stats = useAppStore((state) => state.stats);
  const games = useAppStore((state) => state.games);
  const showcases = useAppStore((state) => state.showcases);
  const auth = useAppStore((state) => state.auth);
  const sync = useAppStore((state) => state.sync);
  const refreshSettings = useAppStore((state) => state.refreshSettings);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const refreshSync = useAppStore((state) => state.refreshSync);
  const applyAuthState = useAppStore((state) => state.applyAuthState);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("general");
  const [info, setInfo] = useState<AppInfo | null>(null);
  const scanProgress = useAppStore((state) => state.scanProgress);
  const [scanning, setScanning] = useState(false);
  const [scanSummary, setScanSummary] = useState<ScanSummary | null>(null);
  const [testing, setTesting] = useState(false);
  const [downloadsDir, setDownloadsDir] = useState(settings.downloadsDir ?? "");
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [discoveryDraft, setDiscoveryDraft] = useState("");

  useEffect(() => {
    void api.getAppInfo().then(setInfo).catch(console.error);
  }, []);

  useEffect(() => {
    setDownloadsDir(settings.downloadsDir ?? "");
  }, [settings.downloadsDir]);

  useEffect(() => {
    if (tab === "account") {
      void refreshSync();
      void api.getSyncQueue().then(setQueue).catch(console.error);
      setDiscoveryDraft(auth?.server.discoveryUrl ?? settings.discoveryUrl ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function updateSetting(key: string, value: string) {
    try {
      await api.setSetting(key, value);
      await refreshSettings();
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not save setting"), message: String(error) });
    }
  }

  async function saveDownloadsDir() {
    try {
      await api.setSetting("downloadsDir", downloadsDir);
      await refreshSettings();
      pushToast({ kind: "success", title: t("Download folder saved"), message: downloadsDir });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not save folder"), message: String(error) });
    }
  }

  async function chooseFolder() {
    const folder = await pickDirectory(t("Choose default download folder"));
    if (folder) {
      setDownloadsDir(folder);
      await api.setSetting("downloadsDir", folder);
      await refreshSettings();
      pushToast({ kind: "success", title: t("Download folder updated"), message: folder });
    }
  }

  async function scan() {
    setScanning(true);
    try {
      const summary = await api.scanAchievements();
      setScanSummary(summary);
      await refreshAll();
      pushToast({
        kind: "success",
        title: summary.newlyUnlocked ? t("{n} new unlocks", { n: summary.newlyUnlocked }) : t("Scan complete"),
        message: t("{files} files scanned · {games} games matched · {total} total unlocked", {
          files: summary.filesScanned,
          games: summary.gamesMatched,
          total: summary.totalUnlocked,
        }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Scan failed"), message: String(error) });
    } finally {
      setScanning(false);
    }
  }

  async function testAchievement() {
    try {
      await api.testAchievementNotification();
    } catch (error) {
      pushToast({ kind: "error", title: t("Test failed"), message: String(error) });
    }
  }

  async function resetData() {
    if (
      !window.confirm(
        t("This deletes your library, achievements, showcases and downloads. Settings stay. Continue?"),
      )
    )
      return;
    if (!window.confirm(t("Really reset everything? This cannot be undone."))) return;
    try {
      await api.resetData();
      await refreshAll();
      pushToast({
        kind: "info",
        title: t("Aether reset"),
        message: t("A clean slate."),
      });
      navigate("/");
    } catch (error) {
      pushToast({ kind: "error", title: t("Reset failed"), message: String(error) });
    }
  }

  async function testDownload() {
    setTesting(true);
    try {
      await api.startDownload({
        url: "https://speed.cloudflare.com/__down?bytes=25000000",
        title: t("Aether network speed test (25 MB)"),
        destDir: settings.downloadsDir ?? downloadsDir,
        extract: false,
      });
      await refreshAll();
      pushToast({
        kind: "success",
        title: t("Test download started"),
        message: t("Track it on the Downloads page."),
      });
      navigate("/downloads");
    } catch (error) {
      pushToast({ kind: "error", title: t("Test failed"), message: String(error) });
    } finally {
      setTesting(false);
    }
  }

  async function saveDiscovery() {
    try {
      await api.setSetting("discoveryUrl", discoveryDraft.trim());
      await refreshSettings();
      await refreshSync();
      pushToast({
        kind: "success",
        title: t("Discovery URL saved"),
        message: discoveryDraft.trim() || t("Embedded default"),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not save discovery URL"), message: String(error) });
    }
  }

  async function runSync() {
    setSyncing(true);
    try {
      const result = await api.syncNow();
      await refreshSync();
      setQueue(await api.getSyncQueue());
      pushToast({
        kind: "success",
        title: t("Синхронизация завершена"),
        message: t("Достижения: {achievements} · Время: {time} · В очереди: {pending}", {
          achievements: result.applied.achievements,
          time: formatHours(result.applied.playtimeSeconds),
          pending: result.pendingTotal,
        }),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Синхронизация не удалась"), message: String(error) });
    } finally {
      setSyncing(false);
    }
  }

  async function clearQueue() {
    if (!window.confirm(t("Очистить очередь синхронизации? Неотправленные события будут потеряны."))) return;
    try {
      await api.clearSyncQueue();
      setQueue([]);
      await refreshSync();
      pushToast({ kind: "info", title: t("Очередь очищена") });
    } catch (error) {
      pushToast({ kind: "error", title: t("Ошибка"), message: String(error) });
    }
  }

  async function logout() {
    if (!window.confirm(t("Выйти из аккаунта? Локальные данные останутся на этом ПК."))) return;
    try {
      const next = await api.logoutAccount();
      await applyAuthState(next);
      pushToast({ kind: "info", title: t("Вы вышли из аккаунта") });
    } catch (error) {
      pushToast({ kind: "error", title: t("Ошибка выхода"), message: String(error) });
    }
  }

  async function enterAccount() {
    try {
      const next = await api.leaveOffline();
      await applyAuthState(next);
      pushToast({
        kind: "info",
        title: t("Войдите в аккаунт"),
        message: t("Экран входа откроется автоматически."),
      });
    } catch (error) {
      pushToast({ kind: "error", title: t("Ошибка"), message: String(error) });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("Preferences")}
        title={t("Settings")}
        description={t(
          "Aether is local-first. Every preference, save file and achievement stays on this PC.",
        )}
      />

      <div className="grid gap-5 lg:grid-cols-[210px_1fr]">
        <div className="glass h-fit rounded-2xl p-2">
          {tabs.map((entry) => {
            const Icon = entry.icon;
            return (
              <button
                key={entry.id}
                onClick={() => setTab(entry.id)}
                className={cx(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[11.5px] transition",
                  tab === entry.id ? "bg-accent/15 text-white" : "text-white/40 hover:bg-white/[0.04] hover:text-white/75",
                )}
              >
                <Icon size={14} className={tab === entry.id ? "text-accent-soft" : ""} />
                <span className="flex-1">{t(entry.label)}</span>
                <ChevronRight size={11} className={tab === entry.id ? "text-accent-soft" : "text-white/15"} />
              </button>
            );
          })}
          <div className="mt-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-3">
            <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-emerald-300/80">
              <ShieldCheck size={11} /> {t("Free forever")}
            </div>
            <p className="mt-1 text-[9px] leading-relaxed text-white/30">
              {t("No account. No telemetry. No premium tier.")}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {tab === "general" && (
            <>
              <SettingsCard
                title={t("Playtime & sessions")}
                description={t("How Aether watches your games.")}
              >
                <SettingRow
                  title={t("Auto-detect games launched outside Aether")}
                  description={t(
                    "Poll running processes and start a session when a library executable appears. This catches shortcuts and store launches.",
                  )}
                  checked={settings.autoDetect !== "false"}
                  onChange={(checked) => void updateSetting("autoDetect", String(checked))}
                />
                <SettingRow
                  title={t("Scan achievements on startup")}
                  description={t(
                    "Check emulator save folders a few seconds after Aether opens and toast any new unlocks.",
                  )}
                  checked={settings.scanOnStartup !== "false"}
                  onChange={(checked) => void updateSetting("scanOnStartup", String(checked))}
                />
                <SettingRow
                  title={t("Notification sound")}
                  description={t("Play a chime for new achievements and finished game installs.")}
                  checked={settings.achievementSound !== "false"}
                  onChange={(checked) => void updateSetting("achievementSound", String(checked))}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
                  <div>
                    <div className="text-[11px] font-medium text-white/65">
                      {t("Test achievement notification")}
                    </div>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-white/30">
                      {t("Shows a sample unlock toast without changing your library.")}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" icon={<Zap size={12} />} onClick={() => void testAchievement()}>
                    {t("Show test notification")}
                  </Button>
                </div>
                <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-white/65">
                    <Gamepad2 size={13} className="text-accent-soft" /> {t("Session tracking is always on")}
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/30">
                    {t(
                      "Launching through Aether records precise start and end times. If a game runs outside the launcher, auto-detect keeps the count going. Sessions are written to SQLite immediately.",
                    )}
                  </p>
                </div>
              </SettingsCard>

              <SettingsCard
                title={t("Desktop integration")}
                description={t("How Aether behaves with its window and in-game overlay.")}
              >
                <SettingRow
                  title={t("Launch Aether when Windows starts")}
                  description={t(
                    "Start the launcher automatically when you sign in to Windows. Turn this off to remove the startup entry.",
                  )}
                  checked={settings.autostart === "true"}
                  onChange={(checked) => void updateSetting("autostart", String(checked))}
                />
                <SettingRow
                  title={t("Minimize to tray on close")}
                  description={t(
                    "Closing the window keeps Aether, session tracking and downloads running. Use the tray menu to quit.",
                  )}
                  checked={settings.minimizeToTray !== "false"}
                  onChange={(checked) => void updateSetting("minimizeToTray", String(checked))}
                />
                <SettingRow
                  title={t("Enable the in-game overlay")}
                  description={t(
                    "Allow Alt+X and the tray menu to open the achievements overlay above a running game.",
                  )}
                  checked={settings.overlayEnabled !== "false"}
                  onChange={(checked) => void updateSetting("overlayEnabled", String(checked))}
                />
              </SettingsCard>

              <SettingsCard
                title={t("Language")}
                description={t(
                  "Applies to the whole launcher immediately. The Aether name and player nicknames stay unchanged.",
                )}
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  {LANGUAGES.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setLanguage(entry.id)}
                      className={cx(
                        "flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition",
                        language === entry.id
                          ? "border-accent/45 bg-accent/10 text-white"
                          : "border-white/[0.06] bg-white/[0.02] text-white/50 hover:border-white/[0.12] hover:text-white/75",
                      )}
                      aria-pressed={language === entry.id}
                    >
                      <div>
                        <div className="text-[11.5px] font-medium">{entry.label}</div>
                        <div className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-white/30">
                          {entry.short}
                        </div>
                      </div>
                      {language === entry.id && <Check size={14} className="text-accent-soft" />}
                    </button>
                  ))}
                </div>
              </SettingsCard>

              <SettingsCard title={t("Interface")} description={t("Local display preferences.")}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { label: t("Window titlebar"), value: t("Custom frameless"), icon: Monitor },
                    { label: t("Overlay hotkey"), value: t("Alt+X (fixed)"), icon: Sparkles },
                    { label: t("Backend"), value: isTauri ? "Tauri + SQLite" : t("Browser preview (mock)"), icon: Database },
                    { label: t("Theme engine"), value: t("Glassmorphism + CSS vars"), icon: Palette },
                  ].map((entry) => (
                    <div key={entry.label} className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                      <entry.icon size={13} className="text-white/30" />
                      <div>
                        <div className="text-[9px] uppercase tracking-[0.12em] text-white/25">{entry.label}</div>
                        <div className="text-[11px] text-white/60">{entry.value}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </SettingsCard>
            </>
          )}

          {tab === "account" && (
            <>
              <SettingsCard
                title={t("Аккаунт Aether")}
                description={t(
                  "Один аккаунт на сервере хоста: друзья, общие достижения, витрины и время в играх.",
                )}
              >
                {auth?.account ? (
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/[0.06] bg-gradient-to-br from-white/[0.04] to-transparent p-4">
                    {auth.account.avatarUrl ? (
                      <img
                        src={assetUrl(auth.account.avatarUrl)}
                        alt=""
                        className="h-14 w-14 rounded-2xl border border-white/10 object-cover"
                      />
                    ) : (
                      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-accent/15 text-base font-semibold text-accent-soft">
                        {(auth.account.displayName || auth.account.username).slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-[16px] font-semibold text-white">
                        {auth.account.displayName || auth.account.username}
                      </div>
                      <div className="text-[10.5px] text-white/35">
                        @{auth.account.username}
                        {auth.account.email ? ` · ${auth.account.email}` : ""}
                      </div>
                      <div className="mt-1 text-[9.5px] text-white/25">
                        {t("С нами с {date} · {n} достижений · {time}", {
                          date: formatDate(auth.account.createdAt),
                          n: auth.account.achievementsUnlocked,
                          time: formatHours(auth.account.totalPlaySeconds),
                        })}
                      </div>
                    </div>
                    <span
                      className={cx(
                        "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px]",
                        sync?.online
                          ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-200/90"
                          : "border-amber-400/20 bg-amber-400/[0.07] text-amber-200/90",
                      )}
                    >
                      {sync?.online ? <Wifi size={12} /> : <WifiOff size={12} />}
                      {sync?.online ? t("онлайн") : t("офлайн")}
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4">
                    <div className="flex items-center gap-2 text-[11.5px] font-medium text-amber-100/90">
                      <WifiOff size={13} /> {t("Вы в офлайн-режиме")}
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-white/40">
                      {t(
                        "Играйте и оформляйте профиль без входа. Всё сохранится локально и синхронизируется, когда сервер хоста вернётся.",
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="primary" size="sm" onClick={() => void enterAccount()}>
                        {t("Войти в аккаунт")}
                      </Button>
                    </div>
                  </div>
                )}

                {auth?.needsReauth && (
                  <div className="mt-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] px-3.5 py-3 text-[10.5px] text-rose-200/85">
                    {t("Сессия истекла. Войдите снова, чтобы продолжить синхронизацию.")}
                  </div>
                )}

                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <InfoRow
                    label={t("В очереди")}
                    value={t("{n} событий", { n: sync?.pending ?? auth?.pendingEvents ?? 0 })}
                  />
                  <InfoRow
                    label={t("Последняя синхронизация")}
                    value={timeAgo(sync?.lastSync ?? auth?.lastSync)}
                  />
                  <InfoRow label={t("Сервер")} value={sync?.online ? t("онлайн") : t("выключен")} />
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    loading={syncing}
                    icon={<RefreshCw size={12} />}
                    onClick={() => void runSync()}
                    disabled={!auth?.authenticated}
                  >
                    {t("Синхронизировать сейчас")}
                  </Button>
                  {auth?.authenticated ? (
                    <Button variant="danger" size="sm" icon={<Power size={12} />} onClick={() => void logout()}>
                      {t("Выйти")}
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" icon={<UserRound size={12} />} onClick={() => void enterAccount()}>
                      {t("Войти")}
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" icon={<UsersRound size={12} />} onClick={() => navigate("/friends")}>
                    {t("Друзья")}
                  </Button>
                </div>
              </SettingsCard>

              <SettingsCard
                title={t("Обнаружение сервера")}
                description={t(
                  "Клиент читает публичный server.json и сам находит актуальный адрес туннеля. IP нигде не вводится.",
                )}
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    value={discoveryDraft}
                    onChange={(event) => setDiscoveryDraft(event.target.value)}
                    placeholder="https://gist.githubusercontent.com/…/raw/server.json"
                    className="input-base min-w-0 flex-1 font-mono text-[10px]"
                  />
                  <Button variant="primary" onClick={() => void saveDiscovery()}>
                    {t("Сохранить")}
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  <InfoRow label={t("Текущий сервер")} value={auth?.server.baseUrl ?? t("не найден")} mono />
                  <InfoRow label={t("Проверено")} value={timeAgo(auth?.server.lastChecked)} />
                  {auth?.server.error && (
                    <div className="rounded-lg border border-amber-400/15 bg-amber-400/[0.05] px-3 py-2 text-[9.5px] text-amber-200/75">
                      {auth.server.error}
                    </div>
                  )}
                </div>
                <p className="mt-3 text-[9.5px] leading-relaxed text-white/25">
                  {t(
                    "Публичный адрес вшит в сборку. Клиент не хранит токены GitHub и подключается к серверу только по HTTPS.",
                  )}
                </p>
              </SettingsCard>

              <SettingsCard
                title={t("Очередь офлайн-синхронизации")}
                description={t(
                  "Локальные события отправляются батчем с Bearer-токеном, когда сервер снова доступен.",
                )}
              >
                <div className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3">
                  <div>
                    <div className="text-[11px] font-medium text-white/70">
                      {t("{n} событий в очереди", { n: queue.length })}
                    </div>
                    <div className="mt-0.5 text-[9.5px] text-white/30">
                      {t("достижения · время игры · профиль · витрины")}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void clearQueue()} disabled={!queue.length}>
                    {t("Очистить")}
                  </Button>
                </div>
                {queue.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {queue.slice(0, 8).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-lg border border-white/[0.04] bg-black/15 px-2.5 py-2"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-accent/60" />
                        <span className="min-w-0 flex-1 truncate text-[10px] text-white/50">
                          {item.kind}
                        </span>
                        <span className="shrink-0 text-[9px] text-white/25">
                          {t("{time} · попыток: {n}", { time: timeAgo(item.createdAt), n: item.attempts })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SettingsCard>
            </>
          )}

          {tab === "downloads" && (
            <>
              <SettingsCard
                title={t("Download location")}
                description={t("New games and custom links default to this folder.")}
              >
                <div className="flex gap-2">
                  <input value={downloadsDir} onChange={(event) => setDownloadsDir(event.target.value)} className="input-base flex-1 font-mono text-[10.5px]" />
                  <Button variant="secondary" icon={<FolderOpen size={13} />} onClick={() => void chooseFolder()}>
                    {t("Browse")}
                  </Button>
                  <Button variant="primary" onClick={() => void saveDownloadsDir()}>
                    {t("Save")}
                  </Button>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[10px] text-white/25">
                  <FolderOpen size={11} />
                  {t("Existing folder:")} <span className="font-mono text-white/40">{settings.downloadsDir ?? t("not set")}</span>
                </div>
              </SettingsCard>

              <SettingsCard
                title={t("Transfer engine")}
                description={t("Embedded HTTP and BitTorrent engines with pause, resume and automatic extraction.")}
              >
                <div className="grid gap-2 sm:grid-cols-3">
                  {[
                    ["HTTP / HTTPS", t("Streaming + resume")],
                    [t("Archives"), t("ZIP, RAR and 7z auto-extract")],
                    [t("Torrents"), t("Built-in engine + resume")],
                  ].map(([title, sub]) => (
                    <div key={title} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
                      <div className="text-[10.5px] font-medium text-white/65">{title}</div>
                      <div className="mt-0.5 text-[9px] text-white/30">{sub}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
                  <div>
                    <div className="text-[11px] font-medium text-white/65">{t("Test the download manager")}</div>
                    <div className="mt-0.5 text-[9.5px] text-white/30">
                      {t("Downloads a 25 MB sample from Cloudflare to your folder.")}
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" loading={testing} icon={<CloudDownload size={13} />} onClick={() => void testDownload()}>
                    {t("Run test")}
                  </Button>
                </div>
              </SettingsCard>
            </>
          )}

          {tab === "achievements" && (
            <>
              <SettingsCard
                title={t("Achievement engine")}
                description={t("Reads local emulator files — no account, no API key, no paywall.")}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-white/55">
                      {t("Last scan: {value}", {
                        value: scanSummary
                          ? t("{n} files", { n: scanSummary.filesScanned })
                          : t("not run this session"),
                      })}
                    </div>
                    <div className="mt-0.5 text-[9.5px] text-white/25">
                      {t("{unlocked} unlocked of {total} tracked", {
                        unlocked: stats?.achievementsUnlocked ?? 0,
                        total: stats?.achievementsTotal ?? 0,
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {scanProgress && (
                      <span className="text-[10px] tabular-nums text-white/40">
                        {t("Scanning {done}/{total}…", {
                          done: scanProgress.processed,
                          total: scanProgress.total,
                        })}
                      </span>
                    )}
                    <Button variant="primary" loading={scanning} icon={<RefreshCw size={13} />} onClick={() => void scan()}>
                      {t("Scan now")}
                    </Button>
                  </div>
                </div>
                {scanSummary && (
                  <div className="mt-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-3">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-emerald-300/80">{t("Scan complete")}</span>
                      <span className="text-white/30">
                        {t("{n} new · {total} total", {
                          n: scanSummary.newlyUnlocked,
                          total: scanSummary.totalUnlocked,
                        })}
                      </span>
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      {[scanSummary.filesScanned, scanSummary.gamesMatched, scanSummary.newlyUnlocked].map((value, index) => (
                        <div key={index} className="flex-1 rounded-lg bg-black/20 px-2 py-1.5 text-center">
                          <div className="text-[13px] font-semibold text-white/75">{value}</div>
                          <div className="text-[8px] uppercase tracking-wide text-white/25">
                            {[t("files"), t("games"), t("new")][index]}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </SettingsCard>

              <SettingsCard
                title={t("Scanned locations")}
                description={t("Aether checks these folders for achievements.json / achievements.ini.")}
              >
                <div className="space-y-1.5">
                  {[
                    ["%APPDATA%\\Goldberg SteamEmu Saves\\<appid>", "Goldberg · achievements.json"],
                    ["%APPDATA%\\GSE Saves\\<appid>", t("Goldberg alternatives")],
                    ["%PUBLIC%\\Documents\\Steam\\CODEX\\<appid>", "CODEX · achievements.ini"],
                    ["%PUBLIC%\\Documents\\Steam\\RUNE\\<appid>", "RUNE · achievements.ini"],
                    ["%PUBLIC%\\Documents\\Empress\\<appid>", "EMPRESS · achievements.ini"],
                    ["<Game folder>\\steam_settings", t("Steamless / portable emulators")],
                  ].map(([path, source]) => (
                    <div key={path} className="flex items-center gap-2 rounded-lg border border-white/[0.04] bg-black/20 px-2.5 py-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent/60" />
                      <span className="min-w-0 flex-1 truncate font-mono text-[9.5px] text-white/45">{path}</span>
                      <span className="shrink-0 text-[8.5px] uppercase tracking-wide text-white/20">{source}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FolderOpen size={12} />}
                    onClick={() => void api.revealPath("%APPDATA%\\Goldberg SteamEmu Saves")}
                  >
                    {t("Open Goldberg saves")}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FolderOpen size={12} />}
                    onClick={() => void api.revealPath("C:\\Users\\Public\\Documents\\Steam")}
                  >
                    {t("Open public Steam folder")}
                  </Button>
                </div>
                <p className="mt-3 text-[9.5px] leading-relaxed text-white/25">
                  {t(
                    "Files are read-only during scans. Aether never modifies achievement data; manual test toggles are stored in its own SQLite database and marked with source “manual”.",
                  )}
                </p>
              </SettingsCard>
            </>
          )}

          {tab === "appearance" && (
            <>
              <SettingsCard
                title={t("Accent color")}
                description={t("Sets the launcher-wide accent. Each profile can also have its own color.")}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {accents.map((color) => (
                    <button
                      key={color}
                      onClick={() => void updateSetting("accent", color)}
                      className={cx(
                        "grid h-9 w-9 place-items-center rounded-xl border-2 transition",
                        (settings.accent ?? "#8b5cf6") === color ? "border-white" : "border-transparent hover:scale-110",
                      )}
                      style={{ backgroundColor: color }}
                    >
                      {(settings.accent ?? "#8b5cf6") === color && <Check size={14} className="text-white drop-shadow" />}
                    </button>
                  ))}
                  <input
                    type="color"
                    value={settings.accent ?? "#8b5cf6"}
                    onChange={(event) => void updateSetting("accent", event.target.value)}
                    className="h-9 w-12 rounded-xl"
                  />
                  <span className="font-mono text-[10px] text-white/30">{settings.accent ?? "#8b5cf6"}</span>
                </div>
                <div className="mt-4 rounded-xl border border-white/10 p-4">
                  <div className="font-display text-lg font-semibold text-white">{t("Preview")}</div>
                  <div className="mt-1 text-[10.5px] text-white/35">
                    {t("The accent flows through buttons, links, progress bars and glows.")}
                  </div>
                  <ProgressBar value={68} className="mt-3" />
                </div>
              </SettingsCard>

              <SettingsCard
                title={t("Profile customization")}
                description={t("All cosmetic features are free and unlimited.")}
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    [t("Animated avatars"), t("GIF, video & static")],
                    [t("Profile frames"), t("Aurora, neon, dual")],
                    [t("Backgrounds"), t("Images, video, gradients")],
                    [t("Showcases"), t("Unlimited widgets")],
                  ].map(([title, sub]) => (
                    <div key={title} className="flex items-center gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
                      <Check size={12} className="text-emerald-400" />
                      <div>
                        <div className="text-[10.5px] text-white/65">{title}</div>
                        <div className="text-[9px] text-white/25">{sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <Button variant="secondary" className="mt-3" icon={<Sparkles size={13} />} onClick={() => navigate("/profile")}>
                  {t("Open profile designer")}
                </Button>
              </SettingsCard>
            </>
          )}

          {tab === "data" && (
            <>
              <SettingsCard title={t("Local storage")} description={t("Everything lives in a single SQLite database.")}>
                <div className="space-y-2">
                  <InfoRow label={t("Database")} value={info?.dataDir ?? t("Loading…")} mono />
                  <InfoRow
                    label={t("Library")}
                    value={t("{games} games · {achievements} achievements", {
                      games: games.length,
                      achievements: stats?.achievementsTotal ?? 0,
                    })}
                  />
                  <InfoRow label={t("Showcases")} value={t("{n} widgets", { n: showcases.length })} />
                  <InfoRow label={t("Platform")} value={info?.platform ?? "windows"} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Copy size={12} />}
                    onClick={() => {
                      void navigator.clipboard.writeText(info?.dataDir ?? "");
                      pushToast({ kind: "success", title: t("Data path copied") });
                    }}
                  >
                    {t("Copy path")}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FolderOpen size={12} />}
                    onClick={() => void api.revealPath(info?.dataDir ?? "")}
                  >
                    {t("Open data folder")}
                  </Button>
                </div>
              </SettingsCard>

              <div className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.04] p-5">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-rose-400/20 bg-rose-500/10 text-rose-300">
                    <AlertTriangle size={15} />
                  </div>
                  <div className="flex-1">
                    <div className="text-[12px] font-semibold text-rose-100/90">{t("Reset all data")}</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-white/35">
                      {t(
                        "Deletes games, achievements, sessions, notes, downloads, sources and showcases. Settings are preserved. This cannot be undone.",
                      )}
                    </p>
                    <Button variant="danger" size="sm" className="mt-3" icon={<TrashIcon />} onClick={() => void resetData()}>
                      {t("Reset Aether")}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "about" && (
            <>
              <SettingsCard
                title="Aether Launcher"
                description={t("A free, open, local-first game launcher for Windows.")}
              >
                <div className="flex flex-wrap items-center gap-4">
                  <AetherLogo className="h-16 w-16" />
                  <div>
                    <div className="font-display text-2xl font-semibold tracking-tight text-white">Aether <span className="text-white/30">v{info?.version ?? "0.1.0"}</span></div>
                    <div className="text-[10.5px] text-white/35">
                      Tauri v{info?.tauriVersion ?? "2"} · {info?.platform ?? "windows"} · {t("local-first")}
                    </div>
                  </div>
                </div>
                <div className="mt-5 grid gap-2 sm:grid-cols-3">
                  {[
                    ["Tauri v2", t("Rust core")],
                    ["React + TS", t("Interface")],
                    ["SQLite", t("Local data")],
                    ["Tailwind CSS", t("Design system")],
                    ["Framer Motion", t("60 fps motion")],
                    ["rusqlite", t("Achievements")],
                  ].map(([title, sub]) => (
                    <div key={title} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
                      <div className="text-[10.5px] font-medium text-white/65">{title}</div>
                      <div className="text-[9px] text-white/25">{sub}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <InfoRow label={t("Data directory")} value={info?.dataDir ?? "—"} mono />
                  <InfoRow label={t("Downloads")} value={settings.downloadsDir ?? "—"} mono />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" icon={<Sparkles size={12} />} onClick={() => void api.toggleOverlay()}>
                    {t("Toggle overlay · Alt+X")}
                  </Button>
                  <Button variant="danger" size="sm" icon={<Power size={12} />} onClick={() => void api.quitApp()}>
                    {t("Quit Aether")}
                  </Button>
                  <button
                    type="button"
                    onClick={() => void openExternal("https://www.donationalerts.com/r/aether_launcher")}
                    className="group relative inline-flex h-8 select-none items-center gap-1.5 overflow-hidden rounded-lg border border-amber-400/30 bg-gradient-to-r from-amber-500/[0.16] via-orange-500/[0.08] to-violet-500/[0.16] px-3 text-xs font-medium text-amber-100/90 shadow-[0_8px_24px_-12px_rgba(251,191,36,0.55)] outline-none transition-all duration-200 hover:border-amber-300/55 hover:text-white hover:shadow-[0_10px_30px_-10px_rgba(251,191,36,0.7)] focus-visible:ring-2 focus-visible:ring-amber-300/40 active:scale-[0.98]"
                  >
                    <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                    <Heart
                      size={12}
                      className="relative fill-amber-300/60 text-amber-300 transition-transform duration-200 group-hover:scale-110"
                    />
                    <span className="relative">{t("Поддержать проект")}</span>
                    <ExternalLink
                      size={11}
                      className="relative text-amber-200/50 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-amber-200"
                    />
                  </button>
                </div>
              </SettingsCard>

              <SettingsCard title={t("Links")} description={t("Built with excellent open-source tools.")}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ["Tauri", "https://tauri.app"],
                    ["React", "https://react.dev"],
                    ["Hydra Launcher", "https://github.com/hydralauncher/hydra"],
                    ["Tailwind CSS", "https://tailwindcss.com"],
                  ].map(([label, url]) => (
                    <button
                      key={label}
                      onClick={() => void openExternal(url)}
                      className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 text-left transition hover:border-accent/25 hover:bg-white/[0.04]"
                    >
                      <span className="text-[11px] text-white/60">{label}</span>
                      <ExternalLink size={12} className="text-white/25" />
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-[9.5px] leading-relaxed text-white/25">
                  {t(
                    "Aether is a client, not a content distributor. It ships no game data and is not affiliated with any publisher. You are responsible for the sources you connect and the games you install.",
                  )}
                </p>
              </SettingsCard>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingsCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-white">{title}</h2>
        {description && <p className="mt-0.5 text-[10.5px] text-white/30">{description}</p>}
      </div>
      {children}
    </div>
  );
}

function SettingRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="mb-2 flex items-start justify-between gap-4 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
      <div>
        <div className="text-[11px] font-medium text-white/70">{title}</div>
        <div className="mt-0.5 text-[9.5px] leading-relaxed text-white/30">{description}</div>
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 h-6 w-10 shrink-0 rounded-full border transition",
          checked ? "border-accent/40 bg-accent/35" : "border-white/10 bg-white/[0.06]",
        )}
        role="switch"
        aria-checked={checked}
      >
        <span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
    </div>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/[0.04] bg-black/15 px-3 py-2">
      <span className="shrink-0 text-[9.5px] uppercase tracking-[0.1em] text-white/25">{label}</span>
      <span className={cx("min-w-0 truncate text-right text-[10px] text-white/50", mono && "font-mono text-[9px]")}>{value}</span>
    </div>
  );
}

function TrashIcon() {
  return <AlertTriangle size={13} />;
}

function LabeledInput({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[9px] font-medium uppercase tracking-[0.12em] text-white/25">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type={type}
        spellCheck={false}
        className="input-base w-full font-mono text-[10.5px]"
      />
    </label>
  );
}
