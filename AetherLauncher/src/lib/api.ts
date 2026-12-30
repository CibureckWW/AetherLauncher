import type {
  Achievement,
  AchievementSourceInfo,
  AchievementSyncSummary,
  AchievementView,
  ActiveSession,
  AppInfo,
  ArtResult,
  CatalogEntry,
  CatalogGame,
  DownloadTask,
  Game,
  ManualGamePayload,
  Note,
  Profile,
  ScanSummary,
  SessionInfo,
  Showcase,
  Source,
  SourcePreset,
  StartDownloadPayload,
  Stats,
  SteamScanSummary,
  SteamStoreGame,
  SteamStorePage,
  AuthState,
  RegisterPayload,
  LoginPayload,
  ServerStatus,
  SyncStatus,
  SyncQueueItem,
  SyncBatchResult,
  FriendSummary,
  RemoteUserBundle,
} from "./types";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { mockInvoke, mockListen } from "./mock";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  return invoke<T>(cmd, args);
}

export async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri) return tauriInvoke<T>(cmd, args);
  return mockInvoke<T>(cmd, args);
}

type EventHandler<T> = (event: { payload: T }) => void;

export async function on<T>(event: string, handler: EventHandler<T>): Promise<() => void> {
  if (isTauri) {
    const { listen } = await import("@tauri-apps/api/event");
    return listen<T>(event, handler);
  }
  return mockListen(event, handler as EventHandler<any>);
}

export const api = {
  // Library ---------------------------------------------------------------
  listGames: () => call<Game[]>("list_games"),
  getGame: (gameId: string) => call<Game>("get_game", { gameId }),
  refreshGameDetails: (gameId: string) => call<Game>("refresh_game_details", { gameId }),
  addManualGame: (payload: ManualGamePayload) => call<Game>("add_manual_game", { payload }),
  removeGame: (gameId: string) => call<boolean>("remove_game", { gameId }),
  toggleFavorite: (gameId: string) => call<Game>("toggle_favorite", { gameId }),
  setGameExecutable: (gameId: string, exePath: string, installDir?: string) =>
    call<Game>("set_game_executable", { gameId, exePath, installDir }),
  fetchGameArt: (title: string) => call<ArtResult>("fetch_game_art", { title }),
  scanSteamLibrary: () => call<SteamScanSummary>("scan_steam_library"),

  // Steam Store browse/search --------------------------------------------
  searchSteamStore: (payload: {
    query?: string;
    genre?: string;
    page?: number;
    pageSize?: number;
    sort?: string;
    language?: string;
  }) => call<SteamStorePage>("search_steam_store", payload),
  getSteamStoreGame: (appId: string, language?: string) =>
    call<SteamStoreGame>("get_steam_store_game", { appId, language }),

  // Sessions --------------------------------------------------------------
  launchGame: (gameId: string) => call<ActiveSession>("launch_game", { gameId }),
  stopGame: () => call<null>("stop_game"),
  getActiveSession: () => call<ActiveSession | null>("get_active_session"),
  listSessions: (gameId: string) => call<SessionInfo[]>("list_sessions", { gameId }),

  // Catalog & sources -----------------------------------------------------
  listCatalog: () => call<CatalogGame[]>("list_catalog"),
  listCatalogIndex: async () => {
    // Wire format mirrors Rust's CatalogIndexGroup: sources are sent once and
    // every entry is a compact object `{ i, t, b, r, k }` (id, title, sizeBytes,
    // releaseDate, downloadKind). Flattening here produces the regular
    // CatalogEntry[] the store consumes.
    type RawItem = { i: string; t: string; b: number; r: string | null; k: string };
    type RawGroup = { i: string; n: string; e: RawItem[] };
    const groups = await call<RawGroup[]>("list_catalog_index");
    const entries: CatalogEntry[] = [];
    for (const group of groups) {
      const sourceId = group.i;
      const sourceName = group.n;
      for (const item of group.e) {
        entries.push({
          id: item.i,
          sourceId,
          sourceName,
          title: item.t,
          sizeBytes: item.b,
          releaseDate: item.r,
          downloadKind: item.k,
        });
      }
    }
    return entries;
  },
  getCatalogGame: (id: string) => call<CatalogGame>("get_catalog_game", { id }),
  listSources: () => call<Source[]>("list_sources"),
  listSourcePresets: () => call<SourcePreset[]>("list_source_presets"),
  addSource: (name: string, url: string) => call<Source>("add_source", { payload: { name, url } }),
  installSourcePreset: (presetId: string) =>
    call<Source>("install_source_preset", { presetId }),
  syncSource: (sourceId: string) => call<Source>("sync_source", { sourceId }),
  toggleSource: (sourceId: string) => call<Source>("toggle_source", { sourceId }),
  removeSource: (sourceId: string) => call<boolean>("remove_source", { sourceId }),
  addCatalogGame: (uid: string) => call<Game>("add_catalog_game", { uid }),

  // Downloads -------------------------------------------------------------
  listDownloads: () => call<DownloadTask[]>("list_downloads"),
  startDownload: (payload: StartDownloadPayload) => call<DownloadTask>("start_download", { payload }),
  pauseDownload: (downloadId: string) => call<DownloadTask>("pause_download", { downloadId }),
  resumeDownload: (downloadId: string) => call<DownloadTask>("resume_download", { downloadId }),
  cancelDownload: (downloadId: string) => call<DownloadTask>("cancel_download", { downloadId }),
  clearFinishedDownloads: () => call<boolean>("clear_finished_downloads"),
  removeDownload: (downloadId: string) => call<boolean>("remove_download", { downloadId }),

  // Achievements ----------------------------------------------------------
  listAchievements: (gameId: string) => call<Achievement[]>("list_achievements", { gameId }),
  listGlobalAchievements: () => call<AchievementView[]>("list_global_achievements"),
  scanAchievements: (gameId?: string) => call<ScanSummary>("scan_achievements", { gameId }),
  detectGameAppId: (gameId: string) => call<string | null>("detect_game_app_id", { gameId }),
  achievementSource: (gameId: string) =>
    call<AchievementSourceInfo>("achievement_source", { gameId }),
  setGameAppId: (gameId: string, appId: string | null) =>
    call<Game>("set_game_app_id", { gameId, appId }),
  syncGameAchievements: (gameId: string) =>
    call<AchievementSyncSummary>("sync_game_achievements", { gameId }),
  achievementTotalForApp: (appId: string) =>
    call<number>("achievement_total_for_app", { appId }),
  hideHud: (token: number) => call<boolean>("hud_hide", { token }),
  testAchievementNotification: () => call<void>("test_achievement_notification"),

  // Profile & showcases ---------------------------------------------------
  getProfile: () => call<Profile>("get_profile"),
  updateProfile: (payload: Profile) => call<Profile>("update_profile", { payload }),
  getStats: () => call<Stats>("get_stats"),
  listShowcases: () => call<Showcase[]>("list_showcases"),
  createShowcase: (payload: Partial<Showcase>) => call<Showcase>("create_showcase", { payload }),
  updateShowcase: (payload: { id: string; title: string; config: Record<string, any> }) =>
    call<Showcase>("update_showcase", { payload }),
  deleteShowcase: (showcaseId: string) => call<boolean>("delete_showcase", { showcaseId }),
  reorderShowcases: (showcaseIds: string[]) =>
    call<Showcase[]>("reorder_showcases", { showcaseIds }),

  // Notes -----------------------------------------------------------------
  getNotes: (gameId: string) => call<Note | null>("get_notes", { gameId }),
  saveNote: (gameId: string, content: string) => call<Note>("save_note", { gameId, content }),

  // System ----------------------------------------------------------------
  getSettings: () => call<Record<string, string>>("get_settings"),
  setSetting: (key: string, value: string) => call<boolean>("set_setting", { key, value }),
  getAppInfo: () => call<AppInfo>("get_app_info"),
  loadDemoData: () =>
    call<{ games: number; achievements: number; showcases: number; catalog: number }>("load_demo_data"),
  clearDemoData: () => call<boolean>("clear_demo_data"),
  resetData: () => call<boolean>("reset_data"),
  toggleOverlay: () => call<boolean>("toggle_overlay"),
  quitApp: () => call<void>("quit_app"),
  revealPath: (path: string) => call<boolean>("reveal_path", { path }),

  // Accounts, discovery & sync -------------------------------------------
  getAuthState: () => call<AuthState>("get_auth_state"),
  registerAccount: (payload: RegisterPayload) =>
    call<AuthState>("register_account", { payload }),
  loginAccount: (payload: LoginPayload) => call<AuthState>("login_account", { payload }),
  logoutAccount: () => call<AuthState>("logout_account"),
  continueOffline: () => call<AuthState>("continue_offline"),
  leaveOffline: () => call<AuthState>("leave_offline"),
  getServerStatus: (force = false) => call<ServerStatus>("get_server_status", { force }),
  getSyncStatus: () => call<SyncStatus>("get_sync_status"),
  getSyncQueue: () => call<SyncQueueItem[]>("get_sync_queue"),
  clearSyncQueue: () => call<boolean>("clear_sync_queue"),
  syncNow: () => call<SyncBatchResult>("sync_now"),
  getFriends: () => call<FriendSummary[]>("get_friends"),
  getCommunity: () => call<FriendSummary[]>("get_community"),
  searchFriends: (query: string) => call<FriendSummary[]>("search_friends", { query }),
  addFriend: (username: string) => call<FriendSummary[]>("add_friend", { username }),
  removeFriend: (username: string) => call<FriendSummary[]>("remove_friend", { username }),
  getRemoteUser: (userId: string) => call<RemoteUserBundle>("get_remote_user", { userId }),
};

// ---------------------------------------------------------------------------
// Native helpers (with browser fallbacks)
// ---------------------------------------------------------------------------
export async function pickDirectory(title = "Choose a folder"): Promise<string | null> {
  if (!isTauri) {
    return window.prompt(`${title}\n\nBrowser preview: enter a path`, "AetherGames");
  }
  const { open } = await import("@tauri-apps/plugin-dialog");
  const result = await open({ directory: true, multiple: false, title });
  return typeof result === "string" ? result : null;
}

export async function pickFile(
  filters?: { name: string; extensions: string[] }[],
  title = "Choose a file",
): Promise<string | null> {
  if (!isTauri) {
    return window.prompt(`${title}\n\nBrowser preview: enter a file path`, "C:\\Games\\game.exe");
  }
  const { open } = await import("@tauri-apps/plugin-dialog");
  const result = await open({ multiple: false, title, filters });
  return typeof result === "string" ? result : null;
}

export async function openExternal(url: string): Promise<void> {
  if (!url) return;
  if (!isTauri) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  if (url.startsWith("magnet:")) {
    await call<boolean>("open_magnet", { url });
    return;
  }
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(url);
}

export async function hideOverlayWindow(): Promise<void> {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().hide();
}

export async function minimizeMainWindow(): Promise<void> {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeMainWindow(): Promise<void> {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const { LogicalSize } = await import("@tauri-apps/api/dpi");
  const win = getCurrentWindow();
  if (await win.isMaximized()) {
    await win.unmaximize();
    // Windows/WebView2 keeps the previous hit-test region after a restore, so
    // the custom drag region stops responding until the window is resized.
    // A one-pixel resize refreshes the region and makes dragging work again.
    await new Promise((resolve) => setTimeout(resolve, 60));
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (width > 0 && height > 1) {
      await win.setSize(new LogicalSize(width, height - 1));
      await new Promise((resolve) => setTimeout(resolve, 40));
      await win.setSize(new LogicalSize(width, height));
    }
    await win.setFocus();
  } else {
    await win.maximize();
  }
}

export async function closeMainWindow(): Promise<void> {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().close();
}

export function assetUrl(path?: string | null): string {
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  if (!isTauri) return path;
  return convertFileSrc(path);
}

const ICON_CACHE_KEY = "aether.iconCache.v1";
const MAX_CACHED_ICONS = 800;
let iconCache: Record<string, string> | null = null;
const pendingIconDownloads = new Map<string, Promise<string | null>>();

function loadIconCache(): Record<string, string> {
  if (iconCache) return iconCache;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ICON_CACHE_KEY) ?? "{}");
    iconCache =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, string>)
        : {};
  } catch {
    iconCache = {};
  }
  return iconCache;
}

/** Previously downloaded local path for a public HTTPS achievement icon. */
export function cachedIconFile(url?: string | null): string | null {
  if (!url || !/^https:\/\//i.test(url)) return null;
  const path = loadIconCache()[url];
  return typeof path === "string" && path ? path : null;
}

/** Drops a stale cache entry after its local file fails to render. */
export function forgetCachedIcon(url?: string | null): void {
  if (!url) return;
  const cache = loadIconCache();
  if (!(url in cache)) return;
  delete cache[url];
  try {
    window.localStorage.setItem(ICON_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // A full/disabled localStorage must not break icon rendering.
  }
}

/**
 * Downloads a public HTTPS achievement icon into the launcher cache. Returns
 * the local file path, or null when the download is unavailable. Errors are
 * swallowed so callers can keep rendering the direct remote URL.
 */
export async function cacheRemoteIcon(url?: string | null): Promise<string | null> {
  if (!url || !/^https:\/\//i.test(url)) return null;
  const cached = cachedIconFile(url);
  if (cached) return cached;
  if (!isTauri) return null;
  const pending = pendingIconDownloads.get(url);
  if (pending) return pending;
  const task = (async () => {
    try {
      const path = await tauriInvoke<string | null>("cache_remote_icon", { url });
      if (!path) return null;
      const cache = loadIconCache();
      cache[url] = path;
      const keys = Object.keys(cache);
      if (keys.length > MAX_CACHED_ICONS) {
        for (const key of keys.slice(0, keys.length - MAX_CACHED_ICONS)) {
          delete cache[key];
        }
      }
      try {
        window.localStorage.setItem(ICON_CACHE_KEY, JSON.stringify(cache));
      } catch {
        // A full/disabled localStorage must not break icon rendering.
      }
      return path;
    } catch {
      return null;
    } finally {
      pendingIconDownloads.delete(url);
    }
  })();
  pendingIconDownloads.set(url, task);
  return task;
}
