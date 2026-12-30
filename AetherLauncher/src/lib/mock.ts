/**
 * Browser preview backend.
 *
 * The real product runs on Tauri v2 + Rust + SQLite. This module mirrors the
 * command contract with an in-memory/localStorage implementation so the entire
 * UI (including the showcase builder, demo data and download manager) can be
 * explored with `npm run dev` before the Rust toolchain is installed.
 */
import {
  demoAchievements,
  demoCatalog,
  demoGames,
  demoNotes,
  demoProfile,
  demoSessions,
  demoShowcases,
  demoSources,
  daysAgo,
  now,
} from "./fixtures";
import { levelFromXp, levelProgressFromXp, xpForRarity } from "./xp";
import type {
  Achievement,
  ActiveSession,
  AppInfo,
  CatalogGame,
  DownloadTask,
  Game,
  Note,
  Profile,
  ScanSummary,
  SessionInfo,
  Showcase,
  Source,
  Stats,
} from "./types";

interface MockState {
  games: Game[];
  achievements: Achievement[];
  catalog: CatalogGame[];
  sources: Source[];
  downloads: DownloadTask[];
  profile: Profile;
  showcases: Showcase[];
  settings: Record<string, string>;
  sessions: SessionInfo[];
  notes: Note[];
  activeSession: ActiveSession | null;
}

const STORAGE_KEY = "aether.mock.v1";
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

const defaultSettings = (): Record<string, string> => ({
  downloadsDir: "AetherGames",
  scanOnStartup: "true",
  autoDetect: "true",
  minimizeToTray: "true",
  autostart: "false",
  accent: "#8b5cf6",
  overlayEnabled: "true",
  achievementSound: "true",
  demoDataLoaded: "false",
});

function seededState(): MockState {
  return {
    games: clone(demoGames),
    achievements: clone(demoAchievements),
    catalog: clone(demoCatalog),
    sources: clone(demoSources),
    downloads: [],
    profile: clone(demoProfile),
    showcases: clone(demoShowcases),
    settings: { ...defaultSettings(), demoDataLoaded: "true" },
    sessions: demoSessions(),
    notes: demoNotes(),
    activeSession: null,
  };
}

function emptyState(): MockState {
  return {
    games: [],
    achievements: [],
    catalog: [],
    sources: [],
    downloads: [],
    profile: {
      ...clone(demoProfile),
      displayName: "Player",
      bio: "A new Aether profile. Make it yours.",
      title: "Explorer",
      status: "Just arrived",
      bannerUrl: "",
      backgroundUrl: "",
      avatarUrl: "https://api.dicebear.com/9.x/glass/svg?seed=Aether",
      musicUrl: "",
      musicTitle: "",
      customCss: "",
    },
    showcases: [],
    settings: defaultSettings(),
    sessions: [],
    notes: [],
    activeSession: null,
  };
}

function loadState(): MockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockState;
      parsed.downloads = (parsed.downloads ?? []).map((d) =>
        d.status === "downloading" || d.status === "extracting" ? { ...d, status: "paused", speedBps: 0 } : d,
      );
      parsed.activeSession = null;
      return parsed;
    }
  } catch {
    /* corrupted preview state — reseed */
  }
  return seededState();
}

let state: MockState = loadState();

// ---------------------------------------------------------------------------
// Account / host / discovery mock (browser preview only)
// ---------------------------------------------------------------------------

const AUTH_KEY = "aether.mock.auth.v1";

interface MockAuth {
  authenticated: boolean;
  offlineGuest: boolean;
  username: string;
  email: string;
  createdAt: number;
  pendingEvents: number;
  lastSync: number | null;
  needsReauth: boolean;
  discoveryUrl: string;
}

function defaultAuth(): MockAuth {
  return {
    authenticated: true,
    offlineGuest: false,
    username: "aether_player",
    email: "player@aether.local",
    createdAt: Math.floor(Date.now() / 1000) - 86400 * 120,
    pendingEvents: 0,
    lastSync: Math.floor(Date.now() / 1000) - 120,
    needsReauth: false,
    discoveryUrl: "https://gist.githubusercontent.com/example/aether/raw/server.json",
  };
}

function loadAuth(): MockAuth {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (raw) return { ...defaultAuth(), ...(JSON.parse(raw) as Partial<MockAuth>) };
  } catch {
    /* ignore */
  }
  return defaultAuth();
}

function persistAuth() {
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(mockAuth));
  } catch {
    /* ignore */
  }
}

let mockAuth: MockAuth = loadAuth();

const mockServer = () => ({
  configured: true,
  online: true,
  baseUrl: "http://127.0.0.1:5252",
  discoveryUrl: mockAuth.discoveryUrl,
  inviteRequired: false,
  lastChecked: Math.floor(Date.now() / 1000),
  error: null as string | null,
  hostMode: false,
  tunnelUrl: null as string | null,
});

function mockAccount() {
  const stats = buildStats();
  return {
    id: "mock-user-1",
    username: mockAuth.username,
    email: mockAuth.authenticated ? mockAuth.email : "",
    displayName: state.profile.displayName,
    avatarUrl: state.profile.avatarUrl,
    status: state.profile.status,
    title: state.profile.title,
    createdAt: mockAuth.createdAt,
    totalPlaySeconds: stats.totalPlaySeconds,
    achievementsUnlocked: stats.achievementsUnlocked,
    totalXp: stats.totalXp,
    level: stats.level,
    friend: false,
  };
}

function mockAuthState() {
  return {
    authenticated: mockAuth.authenticated,
    offlineGuest: mockAuth.offlineGuest,
    account: mockAuth.authenticated ? mockAccount() : null,
    server: mockServer(),
    pendingEvents: mockAuth.pendingEvents,
    lastSync: mockAuth.lastSync,
    needsReauth: mockAuth.needsReauth,
  };
}

function mockAuthResponse(username?: string) {
  mockAuth = {
    ...mockAuth,
    authenticated: true,
    offlineGuest: false,
    needsReauth: false,
    username: username?.trim() || mockAuth.username,
    lastSync: Math.floor(Date.now() / 1000),
  };
  persistAuth();
  return { token: "mock-session-token", account: mockAccount() };
}

const mockFriendNames = [
  ["nova_void", "Nova", "Исследую звёзды", 18400, 64, true],
  ["pixelmancer", "Pixel", "Собираю редкие ачивки", 42100, 128, false],
  ["quiet_forest", "Forest", "Медленные игры, тёплый чай", 9600, 31, false],
] as const;

let mockFriends = mockFriendNames.map(([username, display, status, seconds, achievements, online], index) => {
  const totalXp = achievements * 40;
  return {
    id: `mock-friend-${index}`,
    username,
    displayName: display,
    avatarUrl: `https://api.dicebear.com/9.x/glass/svg?seed=${username}`,
    status,
    title: "Explorer",
    totalPlaySeconds: seconds,
    achievementsUnlocked: achievements,
    totalXp,
    level: levelFromXp(totalXp),
    online,
    friend: index < 2,
    lastSeen: Math.floor(Date.now() / 1000) - (online ? 20 : 3600 * 6),
  };
});

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full — preview keeps working in memory */
  }
}

type Handler = (event: { payload: any }) => void;
const listeners = new Map<string, Set<Handler>>();

export function mockListen(event: string, handler: Handler): () => void {
  const set = listeners.get(event) ?? new Set<Handler>();
  set.add(handler);
  listeners.set(event, set);
  return () => set.delete(handler);
}

function emit(event: string, payload: any) {
  listeners.get(event)?.forEach((handler) => {
    try {
      handler({ payload });
    } catch (error) {
      console.error(`[mock] listener for ${event} failed`, error);
    }
  });
}

const gameById = (id: string) => state.games.find((game) => game.id === id);
const achievementById = (id: string) => state.achievements.find((achievement) => achievement.id === id);

function recalcGame(gameId: string) {
  const game = gameById(gameId);
  if (!game) return;
  const achievements = state.achievements.filter((achievement) => achievement.gameId === gameId);
  game.achievementTotal = achievements.length;
  game.achievementUnlocked = achievements.filter((achievement) => achievement.unlocked).length;
}

function buildStats(): Stats {
  const libraryIds = new Set(state.games.map((game) => game.id));
  const achievements = state.achievements.filter((achievement) => libraryIds.has(achievement.gameId));
  const genreCounts = new Map<string, number>();
  state.games.forEach((game) => {
    game.genres.forEach((genre) => genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1));
  });
  const perfectGames = state.games.filter(
    (game) => game.achievementTotal > 0 && game.achievementUnlocked === game.achievementTotal,
  ).length;
  const totalXp = achievements
    .filter((achievement) => achievement.unlocked)
    .reduce((sum, achievement) => sum + xpForRarity(achievement.rarity), 0);
  return {
    gamesCount: state.games.length,
    installedCount: state.games.filter((game) => game.exePath).length,
    totalPlaySeconds: state.games.reduce((sum, game) => sum + game.totalPlaySeconds, 0),
    achievementsUnlocked: achievements.filter((achievement) => achievement.unlocked).length,
    achievementsTotal: achievements.length,
    perfectGames,
    sessionsCount: state.sessions.length,
    favoritesCount: state.games.filter((game) => game.favorite).length,
    topGenres: [...genreCounts.entries()]
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    totalXp,
    level: levelFromXp(totalXp),
    levelProgressPercent: levelProgressFromXp(totalXp),
  };
}

function achievementViews() {
  return state.achievements
    .filter((achievement) => gameById(achievement.gameId))
    .map((achievement) => {
      const game = gameById(achievement.gameId)!;
      return { ...achievement, gameTitle: game.title, gameCover: game.coverUrl };
    })
    .sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0) || b.rarity - a.rarity);
}

function addCatalogGame(uid: string): Game {
  const item = state.catalog.find((entry) => entry.id === uid);
  if (!item) throw new Error("Catalog entry not found. Sync the source and try again.");
  const existing = state.games.find((game) => game.catalogUid === uid);
  if (existing) return existing;

  let game: Game = {
    id: `game-${item.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`,
    title: item.title,
    description: item.description,
    developer: item.developer,
    publisher: item.publisher,
    genres: item.genres,
    coverUrl: item.coverUrl,
    bannerUrl: item.bannerUrl,
    trailerUrl: item.trailerUrl,
    exePath: null,
    installDir: null,
    sourceId: item.sourceId,
    appId: item.appId,
    catalogUid: item.id,
    sizeBytes: item.sizeBytes,
    requirements: item.requirements,
    status: "ready",
    favorite: false,
    addedAt: now(),
    lastPlayed: null,
    totalPlaySeconds: 0,
    playCount: 0,
    achievementTotal: 0,
    achievementUnlocked: 0,
  };
  game = game as Game;
  state.games.push(game);
  item.achievements.forEach((definition, index) => {
    state.achievements.push({
      id: `ach-${game.id}-${index}`,
      gameId: game.id,
      name: definition.name,
      title: definition.title,
      description: definition.description,
      icon: definition.icon,
      iconUrl: definition.iconUrl,
      hidden: Boolean(definition.hidden),
      rarity: definition.rarity ?? 10,
      unlocked: false,
      unlockedAt: null,
      source: "catalog",
    });
  });
  recalcGame(game.id);
  item.installed = true;
  persist();
  emit("library:updated", game);
  return game;
}

function unlockAchievement(achievement: Achievement, source = "test"): Achievement {
  if (!achievement.unlocked) {
    achievement.unlocked = true;
    achievement.unlockedAt = now();
    achievement.source = source;
    recalcGame(achievement.gameId);
    const game = gameById(achievement.gameId);
    emit("achievement:unlocked", { achievement, gameTitle: game?.title ?? "" });
  }
  return achievement;
}

// ---------------------------------------------------------------------------
// Download simulation
// ---------------------------------------------------------------------------
const timers = new Map<string, ReturnType<typeof setInterval>>();

function startMockDownload(payload: {
  url: string;
  title: string;
  destDir?: string;
  gameId?: string;
  catalogUid?: string;
  extract?: boolean;
  createShortcut?: boolean;
  deleteArchives?: boolean;
  coverUrl?: string;
}): DownloadTask {
  const catalog = payload.catalogUid ? state.catalog.find((entry) => entry.id === payload.catalogUid) : undefined;
  const total = catalog?.sizeBytes || 2.5 * 1024 ** 3;
  const id = `dl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const task: DownloadTask = {
    id,
    gameId: payload.gameId ?? null,
    title: payload.title,
    url: payload.url,
    dest: payload.destDir || state.settings.downloadsDir || "AetherGames",
    totalBytes: total,
    downloadedBytes: 0,
    status: "downloading",
    speedBps: 0,
    etaSeconds: Math.round(total / (110 * 1024 ** 2)),
    error: null,
    createdAt: now(),
    extract: payload.extract ?? true,
    createShortcut: payload.createShortcut ?? true,
    deleteArchives: payload.deleteArchives ?? true,
    coverUrl: payload.coverUrl ?? catalog?.coverUrl ?? null,
  };
  state.downloads.unshift(task);
  persist();
  emit("download:progress", task);

  let lastBytes = 0;
  const timer = setInterval(() => {
    const current = state.downloads.find((entry) => entry.id === id);
    if (!current) {
      clearInterval(timer);
      timers.delete(id);
      return;
    }
    if (current.status === "paused") {
      current.speedBps = 0;
      emit("download:progress", current);
      return;
    }
    if (current.status === "cancelled" || current.status === "failed") {
      clearInterval(timer);
      timers.delete(id);
      return;
    }
    const chunk = Math.max(current.totalBytes / 30, 6 * 1024 ** 2);
    current.downloadedBytes = Math.min(current.totalBytes, current.downloadedBytes + chunk);
    current.speedBps = Math.round((current.downloadedBytes - lastBytes) * 2);
    lastBytes = current.downloadedBytes;
    current.etaSeconds = current.speedBps > 0 ? Math.round((current.totalBytes - current.downloadedBytes) / current.speedBps) : 0;
    if (current.downloadedBytes >= current.totalBytes) {
      current.status = "completed";
      current.speedBps = 0;
      current.etaSeconds = 0;
      clearInterval(timer);
      timers.delete(id);
      if (payload.catalogUid) {
        try {
          addCatalogGame(payload.catalogUid);
        } catch {
          /* catalog entry may have been removed */
        }
      }
      if (payload.gameId) {
        const game = gameById(payload.gameId);
        if (game) game.status = "installed";
      }
      emit("download:progress", current);
      emit("download:completed", current);
      persist();
      return;
    }
    emit("download:progress", current);
    persist();
  }, 500);
  timers.set(id, timer);
  return task;
}

// ---------------------------------------------------------------------------
// Command router
// ---------------------------------------------------------------------------
export async function mockInvoke<T>(cmd: string, args: Record<string, any> = {}): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  const result = route(cmd, args);
  return clone(result) as T;
}

function route(cmd: string, args: Record<string, any>): any {
  switch (cmd) {
    case "list_games":
      return [...state.games].sort(
        (a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || b.addedAt - a.addedAt,
      );
    case "get_game": {
      const game = gameById(args.gameId);
      if (!game) throw new Error("Game not found");
      return game;
    }
    case "refresh_game_details": {
      const game = gameById(args.gameId);
      if (!game) throw new Error("Game not found");
      return game;
    }
    case "list_catalog":
      return state.catalog.map((item) => ({
        ...item,
        installed: state.games.some((game) => game.catalogUid === item.id),
      }));
    case "list_catalog_index": {
      // Mirrors the Rust wire shape: grouped by source with compact entries.
      const groups = new Map<
        string,
        { i: string; n: string; e: Array<{ i: string; t: string; b: number; r: string | null; k: string }> }
      >();
      for (const item of state.catalog) {
        let group = groups.get(item.sourceId);
        if (!group) {
          group = { i: item.sourceId, n: item.sourceName, e: [] };
          groups.set(item.sourceId, group);
        }
        group.e.push({
          i: item.id,
          t: item.title,
          b: item.sizeBytes,
          r: item.releaseDate ?? null,
          k: item.downloads[0]?.kind ?? "",
        });
      }
      return [...groups.values()];
    }
    case "get_catalog_game": {
      const item = state.catalog.find((entry) => entry.id === args.id);
      if (!item) throw new Error("Catalog entry not found. Sync the source and try again.");
      return {
        ...clone(item),
        installed: state.games.some((game) => game.catalogUid === item.id),
      };
    }
    case "list_sources":
      return [...state.sources].sort((a, b) => a.name.localeCompare(b.name));
    case "list_downloads":
      return [...state.downloads].sort((a, b) => b.createdAt - a.createdAt);
    case "get_profile":
      return state.profile;
    case "update_profile": {
      state.profile = { ...state.profile, ...(args.payload ?? {}), updatedAt: now() };
      persist();
      return state.profile;
    }
    case "list_showcases":
      return [...state.showcases].sort((a, b) => a.position - b.position);
    case "create_showcase": {
      const payload = args.payload ?? {};
      const showcase: Showcase = {
        id: `sc-${Date.now().toString(36)}`,
        kind: payload.kind ?? "markdown",
        title: payload.title ?? "Untitled showcase",
        position: payload.position ?? state.showcases.length,
        config: payload.config ?? {},
        createdAt: now(),
      };
      state.showcases.push(showcase);
      persist();
      return showcase;
    }
    case "update_showcase": {
      const payload = args.payload ?? {};
      const showcase = state.showcases.find((entry) => entry.id === payload.id);
      if (!showcase) throw new Error("Showcase not found");
      Object.assign(showcase, {
        title: payload.title ?? showcase.title,
        config: payload.config ?? showcase.config,
      });
      persist();
      return showcase;
    }
    case "delete_showcase":
      state.showcases = state.showcases.filter((entry) => entry.id !== args.showcaseId);
      persist();
      return true;
    case "reorder_showcases": {
      const ids: string[] = args.showcaseIds ?? [];
      ids.forEach((id, index) => {
        const showcase = state.showcases.find((entry) => entry.id === id);
        if (showcase) showcase.position = index;
      });
      persist();
      return [...state.showcases].sort((a, b) => a.position - b.position);
    }
    case "get_stats":
      return buildStats();
    case "get_settings":
      return { ...defaultSettings(), ...state.settings };
    case "set_setting": {
      state.settings[args.key] = String(args.value);
      persist();
      return true;
    }
    case "get_active_session":
      return state.activeSession;
    case "list_achievements":
      return state.achievements
        .filter((achievement) => achievement.gameId === args.gameId)
        .sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.rarity - a.rarity);
    case "achievement_source": {
      const game = gameById(args.gameId);
      const list = state.achievements.filter((achievement) => achievement.gameId === args.gameId);
      return {
        appId: game?.appId ?? null,
        appIdSource: game?.appId ? "manual" : null,
        launcher: null,
        trackingSources: list.length > 0 ? ["demo"] : [],
        files: [],
        warning: null,
      };
    }
    case "sync_game_achievements": {
      const game = gameById(args.gameId);
      const list = state.achievements.filter((achievement) => achievement.gameId === args.gameId);
      return {
        appId: game?.appId ?? null,
        total: list.length,
        unlocked: list.filter((achievement) => achievement.unlocked).length,
        source: "demo",
      };
    }
    case "list_global_achievements":
      return achievementViews();
    case "get_notes": {
      const note = state.notes.find((entry) => entry.gameId === args.gameId);
      return note ?? null;
    }
    case "save_note": {
      let note = state.notes.find((entry) => entry.gameId === args.gameId);
      if (!note) {
        note = { id: `note-${Date.now()}`, gameId: args.gameId, content: args.content ?? "", updatedAt: now() };
        state.notes.push(note);
      } else {
        note.content = args.content ?? "";
        note.updatedAt = now();
      }
      persist();
      return note;
    }
    case "list_sessions":
      return state.sessions
        .filter((session) => session.gameId === args.gameId)
        .sort((a, b) => b.startedAt - a.startedAt);
    case "toggle_favorite": {
      const game = gameById(args.gameId);
      if (!game) throw new Error("Game not found");
      game.favorite = !game.favorite;
      persist();
      emit("library:updated", game);
      return game;
    }
    case "set_game_executable": {
      const game = gameById(args.gameId);
      if (!game) throw new Error("Game not found");
      game.exePath = args.exePath;
      game.installDir = args.installDir ?? args.exePath.replace(/[\\/][^\\/]+$/, "");
      game.status = "installed";
      persist();
      emit("library:updated", game);
      return game;
    }
    case "add_manual_game": {
      const payload = args.payload ?? {};
      const title = payload.title || "Untitled game";
      const game: Game = {
        id: `game-manual-${Date.now().toString(36)}`,
        title,
        description: payload.description ?? "",
        developer: "",
        publisher: "",
        genres: (payload.genres ?? []).filter(
          (genre: string) =>
            genre.trim() && !["unknown", "unknown genre", "неизвестно", "n/a", "none", "-", "—"].includes(genre.trim().toLowerCase()),
        ),
        coverUrl: payload.coverUrl ?? null,
        bannerUrl: payload.bannerUrl ?? null,
        trailerUrl: null,
        exePath: payload.exePath,
        installDir: payload.installDir ?? null,
        sourceId: null,
        appId: payload.appId ?? null,
        catalogUid: null,
        sizeBytes: 0,
        requirements: { minimum: "", recommended: "" },
        status: "installed",
        favorite: false,
        addedAt: now(),
        lastPlayed: null,
        totalPlaySeconds: 0,
        playCount: 0,
        achievementTotal: 0,
        achievementUnlocked: 0,
      };
      state.games.push(game);
      persist();
      emit("library:updated", game);
      return game;
    }
    case "remove_game": {
      state.games = state.games.filter((game) => game.id !== args.gameId);
      state.achievements = state.achievements.filter((achievement) => achievement.gameId !== args.gameId);
      state.sessions = state.sessions.filter((session) => session.gameId !== args.gameId);
      state.notes = state.notes.filter((note) => note.gameId !== args.gameId);
      state.catalog.forEach((item) => {
        item.installed = state.games.some((game) => game.catalogUid === item.id);
      });
      if (state.activeSession?.gameId === args.gameId) {
        state.activeSession = null;
        emit("session:update", null);
      }
      persist();
      emit("library:updated", null);
      return true;
    }
    case "launch_game": {
      if (state.activeSession) throw new Error("Another game is already running through Aether.");
      const game = gameById(args.gameId);
      if (!game) throw new Error("Game not found");
      const session: ActiveSession = {
        sessionId: `session-${Date.now().toString(36)}`,
        gameId: game.id,
        title: game.title,
        startedAt: now(),
        pid: 4242,
        autoDetected: false,
      };
      state.activeSession = session;
      game.lastPlayed = now();
      persist();
      emit("session:update", session);
      return session;
    }
    case "stop_game": {
      const active = state.activeSession;
      if (!active) return null;
      const seconds = Math.max(1, now() - active.startedAt);
      const game = gameById(active.gameId);
      if (game) {
        game.totalPlaySeconds += seconds;
        game.playCount += 1;
        game.lastPlayed = active.startedAt;
      }
      state.sessions.push({
        id: active.sessionId,
        gameId: active.gameId,
        startedAt: active.startedAt,
        endedAt: now(),
        seconds,
        auto: active.autoDetected,
      });
      state.activeSession = null;
      persist();
      emit("session:update", null);
      emit("library:updated", game ?? null);
      return null;
    }
    case "add_source": {
      const payload = args.payload ?? {};
      const id = `src-${Date.now().toString(36)}`;
      const source: Source = {
        id,
        name: payload.name || new URL(payload.url).hostname,
        url: payload.url,
        enabled: true,
        kind: payload.url.startsWith("magnet:") ? "magnet" : "json",
        addedAt: now(),
        lastSync: now(),
        gameCount: 0,
        error: null,
      };
      const imports = state.catalog.slice(0, 4);
      imports.forEach((item) => {
        const copy: CatalogGame = {
          ...clone(item),
          id: `${id}::${item.id.split("::").pop()}`,
          sourceId: id,
          sourceName: source.name,
          installed: false,
        };
        state.catalog.push(copy);
      });
      source.gameCount = imports.length;
      state.sources.push(source);
      persist();
      emit("catalog:updated", null);
      return source;
    }
    case "sync_source": {
      const source = state.sources.find((entry) => entry.id === args.sourceId);
      if (!source) throw new Error("Source not found");
      source.lastSync = now();
      source.error = null;
      source.gameCount = state.catalog.filter((item) => item.sourceId === source.id).length;
      persist();
      emit("catalog:updated", null);
      return source;
    }
    case "toggle_source": {
      const source = state.sources.find((entry) => entry.id === args.sourceId);
      if (!source) throw new Error("Source not found");
      source.enabled = !source.enabled;
      persist();
      emit("catalog:updated", null);
      return source;
    }
    case "remove_source": {
      state.sources = state.sources.filter((entry) => entry.id !== args.sourceId);
      state.catalog = state.catalog.filter((item) => item.sourceId !== args.sourceId);
      persist();
      emit("catalog:updated", null);
      return true;
    }
    case "add_catalog_game":
      return addCatalogGame(args.uid);
    case "start_download":
      return startMockDownload(args.payload ?? {});
    case "pause_download": {
      const task = state.downloads.find((entry) => entry.id === args.downloadId);
      if (task && task.status === "downloading") {
        task.status = "paused";
        task.speedBps = 0;
        persist();
        emit("download:progress", task);
      }
      return task;
    }
    case "resume_download": {
      const task = state.downloads.find((entry) => entry.id === args.downloadId);
      if (task && task.status === "paused") {
        task.status = "downloading";
        persist();
        emit("download:progress", task);
      }
      return task;
    }
    case "cancel_download": {
      const task = state.downloads.find((entry) => entry.id === args.downloadId);
      if (task) {
        task.status = "cancelled";
        task.speedBps = 0;
        const timer = timers.get(task.id);
        if (timer) clearInterval(timer);
        timers.delete(task.id);
        persist();
        emit("download:progress", task);
      }
      return task;
    }
    case "clear_finished_downloads":
      state.downloads = state.downloads.filter(
        (task) => !["completed", "cancelled", "failed"].includes(task.status),
      );
      persist();
      return true;
    case "remove_download":
      state.downloads = state.downloads.filter((task) => task.id !== args.downloadId);
      persist();
      return true;
    case "scan_achievements": {
      const locked = state.achievements.filter(
        (achievement) => !achievement.unlocked && state.games.some((game) => game.id === achievement.gameId),
      );
      const picks = [...locked].sort(() => Math.random() - 0.5).slice(0, 2);
      picks.forEach((achievement) => unlockAchievement(achievement, "emulator-scan"));
      persist();
      return {
        filesScanned: 18,
        gamesMatched: new Set(picks.map((achievement) => achievement.gameId)).size,
        newlyUnlocked: picks.length,
        totalUnlocked: state.achievements.filter((achievement) => achievement.unlocked).length,
      } satisfies ScanSummary;
    }
    case "fetch_game_art": {
      const query = String(args.title ?? "").toLowerCase().trim();
      const item = state.catalog.find(
        (entry) => entry.title.toLowerCase().includes(query) || query.includes(entry.title.toLowerCase()),
      );
      if (item) {
        return {
          title: item.title,
          coverUrl: item.coverUrl,
          bannerUrl: item.bannerUrl,
          appId: item.appId,
          genres: item.genres,
        };
      }
      return { title: args.title, coverUrl: null, bannerUrl: null, appId: null, genres: [] };
    }
    case "search_steam_store": {
      const query = String(args.query ?? "").toLowerCase().trim();
      const items = [
        {
          appId: "1245620",
          title: "ELDEN RING",
          coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/capsule_231x87.jpg",
          bannerUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/header.jpg",
          releaseDate: "Feb 24, 2022",
          reviewLabel: "Very Positive",
          reviewPercent: 94,
          price: "$59.99",
          discountPercent: 0,
          platforms: ["windows"],
        },
        {
          appId: "1091500",
          title: "Cyberpunk 2077",
          coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/capsule_231x87.jpg",
          bannerUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/header.jpg",
          releaseDate: "Dec 9, 2020",
          reviewLabel: "Very Positive",
          reviewPercent: 87,
          price: "$59.99",
          discountPercent: 50,
          platforms: ["windows"],
        },
      ].filter((item) => !query || item.title.toLowerCase().includes(query));
      return {
        items,
        total: items.length,
        page: Number(args.page ?? 0),
        pageSize: Number(args.pageSize ?? 50),
        hasMore: false,
      };
    }
    case "get_steam_store_game":
      return {
        appId: String(args.appId ?? ""),
        title: "Steam Store game",
        description: "Steam Store metadata is available in the desktop app.",
        shortDescription: "",
        developer: "Steam",
        publisher: "Steam",
        genres: ["Action"],
        coverUrl: null,
        bannerUrl: null,
        screenshots: [],
        releaseDate: null,
        requirementsMinimum: "",
        requirementsRecommended: "",
        price: null,
        isFree: false,
        platforms: ["windows"],
      };
    case "get_app_info":
      return {
        version: "0.1.0",
        tauriVersion: "preview",
        platform: "browser",
        dataDir: "%APPDATA%\\com.aether.launcher",
        downloadsDir: state.settings.downloadsDir ?? "AetherGames",
        isDesktop: false,
      } satisfies AppInfo;
    case "load_demo_data": {
      state = seededState();
      state.settings = { ...defaultSettings(), ...state.settings };
      persist();
      emit("library:updated", null);
      emit("catalog:updated", null);
      emit("session:update", null);
      return {
        games: state.games.length,
        achievements: state.achievements.length,
        showcases: state.showcases.length,
        catalog: state.catalog.length,
      };
    }
    case "reset_data": {
      const settings = { ...state.settings, demoDataLoaded: "false" };
      state = emptyState();
      state.settings = settings;
      persist();
      emit("library:updated", null);
      emit("catalog:updated", null);
      emit("session:update", null);
      return true;
    }
    case "clear_demo_data": {
      const gameIds = new Set(demoGames.map((game) => game.id));
      const showcaseIds = new Set(demoShowcases.map((showcase) => showcase.id));
      state.games = state.games.filter((game) => !gameIds.has(game.id));
      state.achievements = state.achievements.filter((achievement) => !gameIds.has(achievement.gameId));
      state.sessions = state.sessions.filter((session) => !gameIds.has(session.gameId));
      state.notes = state.notes.filter((note) => !gameIds.has(note.gameId));
      state.showcases = state.showcases.filter((showcase) => !showcaseIds.has(showcase.id));
      state.settings.demoDataLoaded = "false";
      persist();
      emit("library:updated", null);
      emit("catalog:updated", null);
      emit("session:update", null);
      return true;
    }
    case "reveal_path":
    case "toggle_overlay":
      return true;
    case "quit_app":
      return null;

    // Accounts / discovery / sync -----------------------------------------
    case "get_auth_state":
      return mockAuthState();
    case "register_account": {
      const payload = (args.payload ?? {}) as { username?: string; email?: string };
      const response = mockAuthResponse(payload.username);
      if (payload.email) mockAuth.email = payload.email;
      persistAuth();
      return mockAuthState();
    }
    case "login_account": {
      const payload = (args.payload ?? {}) as { username?: string };
      mockAuthResponse(payload.username);
      return mockAuthState();
    }
    case "logout_account":
      mockAuth = { ...mockAuth, authenticated: false, offlineGuest: false, needsReauth: false };
      persistAuth();
      return mockAuthState();
    case "continue_offline":
      mockAuth = { ...mockAuth, offlineGuest: true };
      persistAuth();
      return mockAuthState();
    case "leave_offline":
      mockAuth = { ...mockAuth, offlineGuest: false };
      persistAuth();
      return mockAuthState();
    case "get_server_status":
      return mockServer();
    case "get_sync_status":
      return {
        online: true,
        authenticated: mockAuth.authenticated,
        pending: mockAuth.pendingEvents,
        lastSync: mockAuth.lastSync,
        lastError: null,
        syncing: false,
        serverUrl: "http://127.0.0.1:5252",
      };
    case "get_sync_queue":
      return [];
    case "clear_sync_queue":
      mockAuth.pendingEvents = 0;
      persistAuth();
      return true;
    case "sync_now":
      mockAuth.pendingEvents = 0;
      mockAuth.lastSync = Math.floor(Date.now() / 1000);
      persistAuth();
      return {
        ok: true,
        applied: { achievements: 0, playtimeSeconds: 0, showcases: 0, profile: false, xp: 0 },
        pendingTotal: 0,
        message: null,
      };
    case "get_friends":
      return mockFriends.filter((friend) => friend.friend);
    case "get_community":
      return mockFriends;
    case "search_friends": {
      const needle = String(args.query ?? "").trim().toLowerCase();
      return mockFriends.filter(
        (friend) =>
          !needle ||
          friend.username.toLowerCase().includes(needle) ||
          friend.displayName.toLowerCase().includes(needle),
      );
    }
    case "add_friend":
      mockFriends = mockFriends.map((friend) =>
        friend.username === args.username ? { ...friend, friend: true } : friend,
      );
      return mockFriends.filter((friend) => friend.friend);
    case "remove_friend":
      mockFriends = mockFriends.map((friend) =>
        friend.username === args.username ? { ...friend, friend: false } : friend,
      );
      return mockFriends.filter((friend) => friend.friend);
    case "get_remote_user": {
      const friend =
        mockFriends.find((entry) => entry.id === args.userId) ?? mockFriends[0];
      return {
        user: {
          ...mockAccount(),
          id: friend.id,
          username: friend.username,
          displayName: friend.displayName,
          avatarUrl: friend.avatarUrl,
          status: friend.status,
          title: friend.title,
          totalXp: friend.totalXp,
          level: friend.level,
          friend: friend.friend,
        },
        profile: {
          ...state.profile,
          displayName: friend.displayName,
          avatarUrl: friend.avatarUrl,
          status: friend.status,
          bio: "A preview of a friend's profile on the shared host server.",
        },
        showcases: state.showcases.slice(0, 2).map((showcase) => ({
          id: showcase.id,
          kind: showcase.kind,
          title: showcase.title,
          position: showcase.position,
          config: showcase.config,
        })),
        achievements: state.achievements
          .filter((achievement) => achievement.unlocked)
          .slice(0, 6)
          .map((achievement) => ({
            gameId: achievement.gameId,
            achievementId: achievement.id,
            title: achievement.title,
            description: achievement.description,
            gameTitle: state.games.find((game) => game.id === achievement.gameId)?.title ?? "",
            icon: achievement.icon,
            iconUrl: achievement.iconUrl,
            rarity: achievement.rarity,
            unlockedAt: achievement.unlockedAt ?? now(),
          })),
        games: state.games.slice(0, 6).map((game) => ({
          gameId: game.id,
          title: game.title,
          coverUrl: game.coverUrl,
          totalPlaySeconds: game.totalPlaySeconds,
          achievementTotal: game.achievementTotal,
          achievementUnlocked: game.achievementUnlocked,
          favorite: game.favorite,
        })),
        totalPlaySeconds: friend.totalPlaySeconds,
        achievementTotal: friend.achievementsUnlocked,
        achievementUnlocked: friend.achievementsUnlocked,
        totalXp: friend.totalXp,
        level: friend.level,
      };
    }

    default:
      throw new Error(`[mock] Unknown command: ${cmd}`);
  }
}

/** Used by the preview-only "reset demo" button in the dev console. */
export function resetMockPreview() {
  localStorage.removeItem(STORAGE_KEY);
  state = seededState();
  persist();
}

export { daysAgo };
