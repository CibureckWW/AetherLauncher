import { startTransition } from "react";
import { create } from "zustand";
import { api, isTauri, on } from "../lib/api";
import { playAchievementChime, playInstallChime } from "../lib/sound";
import {
  DEFAULT_LANGUAGE,
  getCurrentLanguage,
  setCurrentLanguage,
  translate,
  tx,
  type Language,
} from "../i18n";
import type {
  Achievement,
  AchievementView,
  ActiveSession,
  AuthState,
  CatalogEntry,
  DownloadTask,
  Game,
  Profile,
  ScanProgress,
  Showcase,
  Source,
  Stats,
  SyncBatchResult,
  SyncStatus,
  Toast,
} from "../lib/types";

export interface BulkSyncState {
  index: number;
  total: number;
  currentId: string | null;
  currentName: string;
  cancel: boolean;
}

interface AppStore {
  loaded: boolean;
  booting: boolean;
  error: string | null;
  games: Game[];
  catalog: CatalogEntry[];
  catalogAll: CatalogEntry[];
  sources: Source[];
  bulkSync: BulkSyncState | null;
  downloads: DownloadTask[];
  profile: Profile | null;
  showcases: Showcase[];
  stats: Stats | null;
  settings: Record<string, string>;
  activeSession: ActiveSession | null;
  globalAchievements: AchievementView[];
  toasts: Toast[];
  achievementVersion: number;
  achievementsSeenAt: number;
  scanProgress: ScanProgress | null;
  auth: AuthState | null;
  sync: SyncStatus | null;
  language: Language;

  bootstrap: () => Promise<void>;
  refreshGames: () => Promise<void>;
  refreshActiveSession: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  refreshSources: () => Promise<void>;
  updateSource: (source: Source) => void;
  dropSource: (sourceId: string) => void;
  startBulkSync: () => Promise<void>;
  stopBulkSync: () => void;
  refreshDownloads: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshShowcases: () => Promise<void>;
  refreshStats: () => Promise<void>;
  refreshGlobalAchievements: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshAll: (options?: { catalog?: boolean }) => Promise<void>;
  pushToast: (toast: Omit<Toast, "id" | "createdAt">) => void;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  setActiveSession: (session: ActiveSession | null) => void;
  updateDownload: (task: DownloadTask) => void;
  removeDownload: (downloadId: string) => void;
  bumpAchievements: () => void;
  setScanProgress: (progress: ScanProgress | null) => void;
  markAchievementsSeen: () => void;
  setAuth: (auth: AuthState) => void;
  applyAuthState: (auth: AuthState) => Promise<void>;
  setLanguage: (language: Language) => void;
  setSync: (sync: SyncStatus) => void;
  refreshSync: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

let eventsBound = false;
// Catalog refreshes can be requested from bootstrap and from several events.
// Keep one fetch in flight and rerun it once afterwards when new events arrived.
let catalogRefreshPromise: Promise<void> | null = null;
let catalogRefreshAgain = false;

const ACHIEVEMENTS_SEEN_KEY = "aether.achievementsSeenAt";

/** Last time the user opened the recent-achievements view (unix seconds). */
function readAchievementsSeenAt(): number {
  try {
    return Number(localStorage.getItem(ACHIEVEMENTS_SEEN_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function readStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem("aether.language");
    if (stored === "en" || stored === "ru") return stored;
  } catch {
    // Ignore unavailable storage (private mode / tests).
  }
  return DEFAULT_LANGUAGE;
}

const initialLanguage = readStoredLanguage();
setCurrentLanguage(initialLanguage);

/** Prefer the language saved in the app database once settings arrive. */
function persistedLanguage(settings: Record<string, string>): Language | null {
  return settings.language === "en" || settings.language === "ru" ? settings.language : null;
}

async function fetchSnapshot() {
  const [games, sources, downloads, profile, showcases, stats, settings, session, globalAchievements] =
    await Promise.all([
      api.listGames(),
      api.listSources(),
      api.listDownloads(),
      api.getProfile(),
      api.listShowcases(),
      api.getStats(),
      api.getSettings(),
      api.getActiveSession(),
      api.listGlobalAchievements(),
    ]);
  return {
    games,
    sources,
    downloads,
    profile,
    showcases,
    stats,
    settings,
    activeSession: session,
    globalAchievements,
  };
}

const visibleCatalogCache = new WeakMap<CatalogEntry[], { key: string; value: CatalogEntry[] }>();

/** Hides releases from disabled sources without waiting for a DB round-trip. */
function visibleCatalog(catalog: CatalogEntry[], sources: Source[]): CatalogEntry[] {
  // Keep the previous array when the visible set did not change: the repack
  // index and every memoized page selector are keyed by this array identity.
  const key = sources
    .map((source) => `${source.id}:${source.enabled ? 1 : 0}`)
    .sort()
    .join("|");
  const cached = visibleCatalogCache.get(catalog);
  if (cached && cached.key === key) return cached.value;
  const known = new Set(sources.map((source) => source.id));
  const enabled = new Set(sources.filter((source) => source.enabled).map((source) => source.id));
  const value = catalog.filter((item) => !known.has(item.sourceId) || enabled.has(item.sourceId));
  visibleCatalogCache.set(catalog, { key, value });
  return value;
}

function syncFromAuth(auth: AuthState): SyncStatus {
  return {
    online: auth.server.online,
    authenticated: auth.authenticated,
    pending: auth.pendingEvents,
    lastSync: auth.lastSync ?? null,
    lastError: auth.server.error ?? null,
    syncing: false,
    serverUrl: auth.server.baseUrl ?? null,
  };
}

export const useAppStore = create<AppStore>((set, get) => ({
  loaded: false,
  booting: false,
  error: null,
  games: [],
  catalog: [],
  catalogAll: [],
  sources: [],
  bulkSync: null,
  downloads: [],
  profile: null,
  showcases: [],
  stats: null,
  settings: {},
  activeSession: null,
  globalAchievements: [],
  toasts: [],
  achievementVersion: 0,
  achievementsSeenAt: readAchievementsSeenAt(),
  scanProgress: null,
  auth: null,
  sync: null,
  language: initialLanguage,

  bootstrap: async () => {
    // `booting` is set synchronously by zustand, so it doubles as the in-flight
    // guard. Unlike the old one-shot flag it resets after a failure, letting a
    // retry (or a secondary window that was hidden during sign-in) reload.
    if (get().booting) return;
    set({ booting: true, error: null });
    const load = async () => {
      // Resolve the account gate first: the auth screen must paint instantly,
      // even when the host server is unreachable.
      let auth: AuthState | null = null;
      let lastAuthError: unknown = null;
      for (let attempt = 0; attempt < 2 && !auth; attempt += 1) {
        try {
          auth = await api.getAuthState();
        } catch (authError) {
          lastAuthError = authError;
          // A cold start can briefly race `.manage(state)` in Tauri setup;
          // retry quietly and only log if both attempts fail.
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        }
      }
      if (!auth && lastAuthError) console.error("auth state", lastAuthError);
      if (!auth) {
        // Keep the registration gate reachable even if reading the local account
        // failed: show the offline card instead of dropping into the shell.
        auth = {
          authenticated: false,
          offlineGuest: false,
          account: null,
          server: {
            configured: false,
            online: false,
            baseUrl: null,
            discoveryUrl: "",
            inviteRequired: false,
            lastChecked: 0,
            error: "Не удалось прочитать состояние аккаунта на этом ПК.",
            hostMode: false,
            tunnelUrl: null,
          },
          pendingEvents: 0,
          lastSync: null,
          needsReauth: false,
        };
      }
      set({ auth, sync: auth ? syncFromAuth(auth) : null });

      if (!eventsBound) {
        eventsBound = true;
        void bindEvents();
      }

      if (auth && !auth.authenticated && !auth.offlineGuest) {
        set({ loaded: true, booting: false });
        return;
      }

      const snapshot = await fetchSnapshot();
      const language = persistedLanguage(snapshot.settings);
      if (language) {
        setCurrentLanguage(language);
        set({ language });
      }
      set({ ...snapshot, loaded: true, booting: false, error: null });
      // The release index is large; let the first screen paint before loading
      // it in the background. Pages pick up repack counts as soon as it lands.
      window.setTimeout(() => void get().refreshCatalog(), 50);
    };
    try {
      await load();
    } catch (error) {
      console.error(error);
      // Cold-start race: the webview can invoke commands before Rust has
      // registered its shared state. A single short retry recovers instead of
      // painting the shell with an empty profile and library.
      try {
        await new Promise((resolve) => setTimeout(resolve, 700));
        await load();
      } catch (retryError) {
        console.error(retryError);
        set({
          error: retryError instanceof Error ? retryError.message : String(retryError),
          booting: false,
          loaded: true,
        });
      }
    }
  },

  refreshGames: async () => {
    try {
      set({ games: await api.listGames() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshActiveSession: async () => {
    try {
      set({ activeSession: await api.getActiveSession() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshCatalog: () => {
    if (catalogRefreshPromise) {
      catalogRefreshAgain = true;
      return catalogRefreshPromise;
    }
    const run = async () => {
      do {
        catalogRefreshAgain = false;
        try {
          const catalog = await api.listCatalogIndex();
          // Low-priority update: parsing/indexing a large catalog must not make
          // tab clicks or typing wait for the next render.
          startTransition(() => {
            set((state) => ({
              catalogAll: catalog,
              catalog: visibleCatalog(catalog, state.sources),
            }));
          });
        } catch (error) {
          console.error(error);
        }
      } while (catalogRefreshAgain);
    };
    catalogRefreshPromise = run().finally(() => {
      catalogRefreshPromise = null;
    });
    return catalogRefreshPromise;
  },
  refreshSources: async () => {
    try {
      const sources = await api.listSources();
      set((state) => ({ sources, catalog: visibleCatalog(state.catalogAll, sources) }));
    } catch (error) {
      console.error(error);
    }
  },
  updateSource: (source) =>
    set((state) => {
      const exists = state.sources.some((entry) => entry.id === source.id);
      const sources = exists
        ? state.sources.map((entry) => (entry.id === source.id ? source : entry))
        : [...state.sources, source];
      return { sources, catalog: visibleCatalog(state.catalogAll, sources) };
    }),
  dropSource: (sourceId) =>
    set((state) => ({
      sources: state.sources.filter((entry) => entry.id !== sourceId),
      catalogAll: state.catalogAll.filter((item) => item.sourceId !== sourceId),
      catalog: state.catalog.filter((item) => item.sourceId !== sourceId),
    })),
  /**
   * Sequentially refresh every enabled source with the same `sync_source`
   * command used by the per-row button. One `await` per source keeps exactly
   * one writer in SQLite at a time, so RuTracker-sized feeds cannot collide,
   * and each row updates as soon as its turn finishes. A failed feed is logged
   * and skipped instead of aborting the whole queue. The queue lives in the
   * store so navigating away and back cannot start a second parallel run.
   */
  startBulkSync: async () => {
    const state = get();
    if (state.bulkSync) return;
    const targets = state.sources.filter((source) => source.enabled);
    if (targets.length === 0) {
      state.pushToast({
        kind: "info",
        title: tx("No enabled sources"),
        message: tx("Enable at least one source to sync."),
      });
      return;
    }
    set({ bulkSync: { index: 0, total: targets.length, currentId: null, currentName: "", cancel: false } });
    let updated = 0;
    let failed = 0;
    for (let index = 0; index < targets.length; index += 1) {
      if (get().bulkSync?.cancel) break;
      const source = targets[index];
      set({
        bulkSync: {
          index: index + 1,
          total: targets.length,
          currentId: source.id,
          currentName: source.name,
          cancel: false,
        },
      });
      try {
        const result = await api.syncSource(source.id);
        get().updateSource(result);
        updated += 1;
      } catch (error) {
        failed += 1;
        console.error("bulk sync", source.id, error);
      }
    }
    const stopped = get().bulkSync?.cancel ?? false;
    set({ bulkSync: null });
    // Re-read rows (error badges, counts) and the catalog once, not per feed.
    await Promise.all([get().refreshSources(), get().refreshCatalog()]);
    if (stopped) {
      get().pushToast({
        kind: "info",
        title: tx("Sync stopped"),
        message: tx("Stopped after {done} of {total} sources.", {
          done: updated + failed,
          total: targets.length,
        }),
      });
      return;
    }
    const stamp = Math.floor(Date.now() / 1000);
    try {
      await api.setSetting("sourcesBulkSyncedAt", String(stamp));
      await get().refreshSettings();
    } catch (error) {
      console.error("bulk sync timestamp", error);
    }
    get().pushToast({
      kind: failed > 0 ? "info" : "success",
      title: tx("Sync complete"),
      message:
        tx("Updated {n} sources.", { n: updated }) +
        (failed > 0 ? ` · ${tx("Failed: {n}", { n: failed })}` : ""),
    });
  },
  stopBulkSync: () =>
    set((state) => (state.bulkSync ? { bulkSync: { ...state.bulkSync, cancel: true } } : {})),
  refreshDownloads: async () => {
    try {
      set({ downloads: await api.listDownloads() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshProfile: async () => {
    try {
      set({ profile: await api.getProfile() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshShowcases: async () => {
    try {
      set({ showcases: await api.listShowcases() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshStats: async () => {
    try {
      set({ stats: await api.getStats() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshGlobalAchievements: async () => {
    try {
      set({ globalAchievements: await api.listGlobalAchievements() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshSettings: async () => {
    try {
      set({ settings: await api.getSettings() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshAll: async (options) => {
    const tasks: Promise<void>[] = [
      get().refreshGames(),
      get().refreshActiveSession(),
      get().refreshSources(),
      get().refreshDownloads(),
      get().refreshProfile(),
      get().refreshShowcases(),
      get().refreshStats(),
      get().refreshGlobalAchievements(),
      get().refreshSettings(),
    ];
    // The catalog is the largest state slice (tens of thousands of rows) and
    // only changes when its own `catalog:updated`/`refreshCatalog` path runs.
    // Library, profile, download and settings actions therefore skip it unless
    // a caller explicitly opts in with `catalog: true`.
    if (options?.catalog === true) tasks.push(get().refreshCatalog());
    await Promise.all(tasks);
    // Sources and catalog resolve in parallel above; recompute the filtered
    // view once both are in so the order cannot matter.
    set((state) => ({ catalog: visibleCatalog(state.catalogAll, state.sources) }));
  },

  pushToast: (toast) => {
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry: Toast = { ...toast, id, createdAt: Date.now() };
    set((state) => ({ toasts: [...state.toasts, entry].slice(-5) }));
    const ttl = toast.kind === "error" ? 6500 : 4200;
    window.setTimeout(() => get().dismissToast(id), ttl);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  clearToasts: () => set({ toasts: [] }),
  setActiveSession: (session) => set({ activeSession: session }),
  updateDownload: (task) =>
    set((state) => {
      const exists = state.downloads.some((download) => download.id === task.id);
      return {
        downloads: exists
          ? state.downloads.map((download) => (download.id === task.id ? task : download))
          : [task, ...state.downloads],
      };
    }),
  removeDownload: (downloadId) =>
    set((state) => ({
      downloads: state.downloads.filter((download) => download.id !== downloadId),
    })),
  bumpAchievements: () =>
    set((state) => ({ achievementVersion: state.achievementVersion + 1 })),
  setScanProgress: (progress) => set({ scanProgress: progress }),
  markAchievementsSeen: () => {
    const now = Math.floor(Date.now() / 1000);
    try {
      window.localStorage.setItem(ACHIEVEMENTS_SEEN_KEY, String(now));
    } catch {
      // Storage can be unavailable; the badge just reappears next launch.
    }
    set({ achievementsSeenAt: now });
  },

  setAuth: (auth) => set({ auth, sync: syncFromAuth(auth) }),
  setLanguage: (language) => {
    setCurrentLanguage(language);
    set({ language });
    try {
      localStorage.setItem("aether.language", language);
    } catch {
      // Storage can be unavailable; the SQLite setting below still persists it.
    }
    void api.setSetting("language", language).catch((error) => console.error("language", error));
  },
  applyAuthState: async (auth) => {
    set({ auth, sync: syncFromAuth(auth) });
    if (auth.authenticated || auth.offlineGuest) {
      try {
        const snapshot = await fetchSnapshot();
        const language = persistedLanguage(snapshot.settings);
        if (language) {
          setCurrentLanguage(language);
          set({ language });
        }
        set({ ...snapshot, loaded: true, booting: false });
        window.setTimeout(() => void get().refreshCatalog(), 50);
      } catch (error) {
        console.error(error);
      }
    }
  },
  setSync: (sync) => set({ sync }),
  refreshSync: async () => {
    try {
      set({ sync: await api.getSyncStatus() });
    } catch (error) {
      console.error(error);
    }
  },
  refreshAuth: async () => {
    try {
      const auth = await api.getAuthState();
      set({ auth, sync: syncFromAuth(auth) });
    } catch (error) {
      console.error(error);
    }
  },
}));

async function bindEvents() {
  const store = useAppStore.getState;
  // Watcher scans can emit several achievement updates in a row. Coalesce the
  // refreshes so opening the achievements page never fights a refresh storm.
  let achievementsTimer: number | null = null;
  const refreshAchievementsSoon = () => {
    if (achievementsTimer !== null) window.clearTimeout(achievementsTimer);
    achievementsTimer = window.setTimeout(() => {
      achievementsTimer = null;
      void store().refreshGlobalAchievements();
      void store().refreshGames();
      void store().refreshStats();
    }, 350);
  };
  await on<DownloadTask>("download:progress", ({ payload }) => {
    store().updateDownload(payload);
  });
  await on<DownloadTask>("download:completed", ({ payload }) => {
    const isOverlay = document.body.classList.contains("overlay-body");
    const isInstall = Boolean(payload.gameId) || Boolean(payload.coverUrl);
    const soundEnabled = useAppStore.getState().settings.achievementSound !== "false";
    if (!isOverlay) {
      if (isInstall && soundEnabled) playInstallChime();
      store().pushToast({
        kind: "success",
        title: isInstall ? tx("Game installed successfully!") : tx("Download complete"),
        message: isInstall
          ? tx("{title} is ready to play.", { title: payload.title })
          : tx("{title} was saved to {dir}.", { title: payload.title, dir: payload.dest }),
        icon: payload.coverUrl ?? undefined,
      });
    }
    // The finished transfer leaves the list; a game install is now in the library.
    // Catalog rows themselves did not change — only the library slice did.
    store().removeDownload(payload.id);
    void api.removeDownload(payload.id);
    void store().refreshGames();
    void store().refreshStats();
  });
  await on<{ achievement: Achievement; gameTitle: string }>("achievement:unlocked", () => {
    const soundEnabled = useAppStore.getState().settings.achievementSound !== "false";
    // The hidden overlay window shares this store; only the main window should
    // chime. The visible notification itself is rendered by the HUD window
    // outside the launcher, so no in-app toast is queued here.
    const isOverlay = document.body.classList.contains("overlay-body");
    if (soundEnabled && !isOverlay) playAchievementChime();
    store().bumpAchievements();
    refreshAchievementsSoon();
  });
  await on<{ gameId: string; total: number }>("achievements:updated", () => {
    store().bumpAchievements();
    refreshAchievementsSoon();
  });
  await on<{ total: number }>("achievements:scan-started", ({ payload }) => {
    store().setScanProgress({ processed: 0, total: payload.total });
  });
  await on<ScanProgress>("achievements:scan-progress", ({ payload }) => {
    store().setScanProgress(payload);
  });
  await on<{ total: number }>("achievements:scan-finished", () => {
    store().setScanProgress(null);
  });
  await on<ActiveSession | null>("session:update", ({ payload }) => {
    store().setActiveSession(payload);
    void store().refreshGames();
    void store().refreshStats();
  });
  // Steam genre tags were just written for one or more games; refresh the
  // library rows and the "Top genres" stats block immediately.
  await on<null>("genres:updated", () => {
    void store().refreshGames();
    void store().refreshStats();
  });
  await on<Game | null>("library:updated", () => {
    // Library rows (launch/stop/attachments/favorites) never rewrite catalog
    // rows. Catalog-changing commands emit `catalog:updated` explicitly.
    void store().refreshGames();
    void store().refreshStats();
  });
  // Demo load/unload replaces the profile, library, showcases and achievements
  // but leaves the release catalog alone, so toggling demo mode stays instant.
  await on<null>("demo:updated", () => {
    void store().refreshGames();
    void store().refreshProfile();
    void store().refreshShowcases();
    void store().refreshStats();
    void store().refreshGlobalAchievements();
    void store().refreshSettings();
    store().bumpAchievements();
  });
  // A single sync or "Connect all" can emit several updates in a row; coalesce
  // them so the release index is transferred once instead of per feed.
  let catalogTimer: number | null = null;
  const refreshCatalogSoon = () => {
    if (catalogTimer !== null) window.clearTimeout(catalogTimer);
    catalogTimer = window.setTimeout(() => {
      catalogTimer = null;
      void store().refreshCatalog();
      void store().refreshSources();
    }, 500);
  };
  await on<null>("catalog:updated", refreshCatalogSoon);
  await on<AuthState>("auth:updated", ({ payload }) => {
    const current = store();
    const previous = current.auth;
    const wasSignedIn = Boolean(previous && (previous.authenticated || previous.offlineGuest));
    const isSignedIn = payload.authenticated || payload.offlineGuest;
    current.setAuth(payload);
    // The host re-emits auth:updated on every status tick (15s). Keep that
    // update cheap, and hydrate the full snapshot only on the transition from
    // the auth screen (or guest/offline) into a signed-in session. Hidden
    // secondary windows (overlay/HUD) booted before sign-in need that one
    // hydration; other data changes arrive through their own events.
    if (isSignedIn && !wasSignedIn) {
      void current.applyAuthState(payload);
    }
  });
  await on<SyncStatus>("sync:status", ({ payload }) => {
    store().setSync(payload);
  });
  await on<SyncBatchResult>("sync:completed", ({ payload }) => {
    const previousSync = store().sync;
    const wasOffline = previousSync ? !previousSync.online : false;
    store().setSync({
      ...(store().sync ?? { online: true, authenticated: true, syncing: false }),
      online: true,
      pending: payload.pendingTotal,
      syncing: false,
      lastError: null,
      lastSync: Math.floor(Date.now() / 1000),
    });
    const achievements = payload.applied?.achievements ?? 0;
    const playtimeHours = (payload.applied?.playtimeSeconds ?? 0) / 3600;
    if (achievements > 0 || playtimeHours > 0) {
      store().pushToast({
        kind: "success",
        title: wasOffline
          ? tx("🟢 Связь с сервером восстановлена:")
          : tx("Синхронизация завершена"),
        message: tx("Синхронизировано {achievements} достижений и {hours} ч. игры!", {
          achievements,
          hours: playtimeHours.toFixed(1),
        }),
      });
    }
    void store().refreshAll();
  });
}

export const selectActiveDownloads = (state: AppStore) =>
  state.downloads.filter((download) => ["downloading", "paused", "queued", "extracting"].includes(download.status));

export { isTauri };
