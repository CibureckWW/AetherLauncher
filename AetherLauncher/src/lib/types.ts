// Shared types. Field names mirror the Rust models (serde camelCase).

export interface Requirements {
  minimum: string;
  recommended: string;
}

export type GameStatus = "ready" | "downloading" | "installed" | "missing";

export interface SteamScanSummary {
  steamPath: string;
  found: number;
  imported: number;
  updated: number;
  skipped: number;
}

export interface SteamStoreItem {
  appId: string;
  title: string;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  releaseDate?: string | null;
  reviewLabel?: string | null;
  reviewPercent?: number | null;
  price?: string | null;
  discountPercent?: number | null;
  platforms: string[];
}

export interface SteamStorePage {
  items: SteamStoreItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface SteamStoreGame {
  appId: string;
  title: string;
  description: string;
  shortDescription: string;
  developer: string;
  publisher: string;
  genres: string[];
  coverUrl?: string | null;
  bannerUrl?: string | null;
  screenshots: string[];
  releaseDate?: string | null;
  requirementsMinimum: string;
  requirementsRecommended: string;
  price?: string | null;
  isFree: boolean;
  platforms: string[];
}

export interface SourcePreset {
  id: string;
  name: string;
  url: string;
  kind: string;
  description: string;
  installed: boolean;
  enabled: boolean;
}

export interface Game {
  id: string;
  title: string;
  description: string;
  developer: string;
  publisher: string;
  genres: string[];
  coverUrl?: string | null;
  bannerUrl?: string | null;
  trailerUrl?: string | null;
  exePath?: string | null;
  installDir?: string | null;
  sourceId?: string | null;
  appId?: string | null;
  catalogUid?: string | null;
  sizeBytes: number;
  requirements: Requirements;
  status: GameStatus | string;
  favorite: boolean;
  addedAt: number;
  lastPlayed?: number | null;
  totalPlaySeconds: number;
  playCount: number;
  achievementTotal: number;
  achievementUnlocked: number;
}

export interface Achievement {
  id: string;
  gameId: string;
  name: string;
  title: string;
  titleEn?: string | null;
  description: string;
  icon?: string | null;
  iconUrl?: string | null;
  iconRemoteUrl?: string | null;
  hidden: boolean;
  rarity: number;
  unlocked: boolean;
  unlockedAt?: number | null;
  source: string;
  orderIndex?: number;
}

export interface AchievementDef {
  name: string;
  title: string;
  description: string;
  icon?: string | null;
  iconUrl?: string | null;
  hidden?: boolean;
  rarity?: number;
}

export interface DownloadOption {
  name: string;
  url: string;
  sizeBytes: number;
  kind: string;
}

/** Slim catalog row used for repack matching and release lists. */
export interface CatalogEntry {
  id: string;
  sourceId: string;
  sourceName: string;
  title: string;
  sizeBytes: number;
  releaseDate?: string | null;
  /** Kind of the first download option ("magnet", "http", "demo", …). */
  downloadKind: string;
}

export interface CatalogGame {
  id: string;
  sourceId: string;
  sourceName: string;
  title: string;
  description: string;
  developer: string;
  publisher: string;
  genres: string[];
  coverUrl?: string | null;
  bannerUrl?: string | null;
  trailerUrl?: string | null;
  releaseDate?: string | null;
  appId?: string | null;
  sizeBytes: number;
  requirements: Requirements;
  downloads: DownloadOption[];
  achievements: AchievementDef[];
  installed: boolean;
}

export interface Source {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  kind: string;
  addedAt: number;
  lastSync?: number | null;
  gameCount: number;
  error?: string | null;
}

export type DownloadStatus =
  | "queued"
  | "downloading"
  | "paused"
  | "completed"
  | "cancelled"
  | "failed"
  | "extracting";

export interface DownloadTask {
  id: string;
  gameId?: string | null;
  title: string;
  url: string;
  dest: string;
  totalBytes: number;
  downloadedBytes: number;
  status: DownloadStatus | string;
  speedBps: number;
  etaSeconds: number;
  error?: string | null;
  createdAt: number;
  extract: boolean;
  createShortcut: boolean;
  deleteArchives: boolean;
  coverUrl?: string | null;
}

export interface ImageCrop {
  x: number;
  y: number;
  zoom: number;
}

export interface Profile {
  displayName: string;
  bio: string;
  avatarUrl: string;
  avatarAnim: string;
  avatarCrop: ImageCrop;
  bannerUrl: string;
  bannerCrop: ImageCrop;
  backgroundUrl: string;
  backgroundKind: string;
  accent: string;
  glassOpacity: number;
  glassBlur: number;
  bannerDim: number;
  frameStyle: string;
  frameColor: string;
  pulseSpeed: number;
  customCss: string;
  musicUrl: string;
  musicTitle: string;
  status: string;
  title: string;
  updatedAt?: number;
}

export type ShowcaseKind = "favorites" | "achievements" | "gallery" | "markdown" | "stats";

export interface Showcase {
  id: string;
  kind: ShowcaseKind | string;
  title: string;
  position: number;
  config: Record<string, any>;
  createdAt?: number;
}

export interface GenreStat {
  genre: string;
  count: number;
}

export interface Stats {
  gamesCount: number;
  installedCount: number;
  totalPlaySeconds: number;
  achievementsUnlocked: number;
  achievementsTotal: number;
  perfectGames: number;
  sessionsCount: number;
  favoritesCount: number;
  topGenres: GenreStat[];
  totalXp: number;
  level: number;
  levelProgressPercent: number;
}

export interface XpAward {
  appId: string;
  achievementId: string;
  rarityPercent: number;
  xpAwarded: number;
  totalXp: number;
  level: number;
  levelUp: boolean;
  earnedAt: number;
}

export interface AchievementView extends Achievement {
  gameTitle: string;
  gameCover?: string | null;
}

export interface AchievementSyncSummary {
  appId?: string | null;
  total: number;
  unlocked: number;
  source: string;
}

export interface AchievementSourceInfo {
  appId?: string | null;
  appIdSource?: string | null;
  launcher?: string | null;
  trackingSources: string[];
  files: string[];
  warning?: string | null;
}

export interface Note {
  id: string;
  gameId: string;
  content: string;
  updatedAt: number;
}

export interface SessionInfo {
  id: string;
  gameId: string;
  startedAt: number;
  endedAt?: number | null;
  seconds: number;
  auto: boolean;
}

export interface ActiveSession {
  sessionId: string;
  gameId: string;
  title: string;
  startedAt: number;
  pid: number;
  autoDetected: boolean;
}

export interface ArtResult {
  title: string;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  appId?: string | null;
  genres?: string[];
}

export interface ScanSummary {
  filesScanned: number;
  gamesMatched: number;
  newlyUnlocked: number;
  totalUnlocked: number;
}

export interface ScanProgress {
  processed: number;
  total: number;
  gameId?: string;
  title?: string;
  filesScanned?: number;
  newlyUnlocked?: number;
}

export interface AppInfo {
  version: string;
  tauriVersion: string;
  platform: string;
  dataDir: string;
  downloadsDir: string;
  isDesktop: boolean;
}

export interface ManualGamePayload {
  title?: string;
  exePath: string;
  installDir?: string;
  appId?: string;
  coverUrl?: string;
  bannerUrl?: string;
  description?: string;
  genres?: string[];
}

export interface StartDownloadPayload {
  url: string;
  title: string;
  destDir?: string;
  gameId?: string;
  catalogUid?: string;
  extract?: boolean;
  createShortcut?: boolean;
  deleteArchives?: boolean;
  coverUrl?: string;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  kind: "info" | "success" | "error";
  title: string;
  message?: string;
  icon?: string;
  action?: ToastAction;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Accounts, host discovery and synchronisation
// ---------------------------------------------------------------------------

export interface AccountUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  status: string;
  title: string;
  createdAt: number;
  totalPlaySeconds: number;
  achievementsUnlocked: number;
  totalXp: number;
  level: number;
  online?: boolean;
  lastSeen?: number;
  friend: boolean;
}

export interface ServerStatus {
  configured: boolean;
  online: boolean;
  baseUrl?: string | null;
  discoveryUrl: string;
  inviteRequired: boolean;
  lastChecked: number;
  error?: string | null;
  hostMode: boolean;
  tunnelUrl?: string | null;
}

export interface AuthState {
  authenticated: boolean;
  offlineGuest: boolean;
  account?: AccountUser | null;
  server: ServerStatus;
  pendingEvents: number;
  lastSync?: number | null;
  needsReauth: boolean;
}

export interface SyncStatus {
  online: boolean;
  authenticated: boolean;
  pending: number;
  lastSync?: number | null;
  lastError?: string | null;
  syncing: boolean;
  serverUrl?: string | null;
}

export interface SyncApplied {
  achievements: number;
  playtimeSeconds: number;
  showcases: number;
  profile: boolean;
  xp: number;
}

export interface SyncBatchResult {
  ok: boolean;
  applied: SyncApplied;
  pendingTotal: number;
  message?: string | null;
}

export interface SyncQueueItem {
  id: string;
  kind: string;
  payload: unknown;
  createdAt: number;
  attempts: number;
  lastError?: string | null;
}

export interface FriendSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  status: string;
  title: string;
  totalPlaySeconds: number;
  achievementsUnlocked: number;
  totalXp: number;
  level: number;
  online: boolean;
  friend: boolean;
  lastSeen: number;
}

export interface RemoteShowcase {
  id: string;
  kind: string;
  title: string;
  position: number;
  config: Record<string, any>;
}

export interface RemoteAchievement {
  gameId: string;
  achievementId: string;
  title: string;
  description: string;
  gameTitle: string;
  icon?: string | null;
  iconUrl?: string | null;
  rarity: number;
  unlockedAt: number;
}

export interface RemoteGame {
  gameId: string;
  title: string;
  coverUrl?: string | null;
  totalPlaySeconds: number;
  achievementTotal: number;
  achievementUnlocked: number;
  favorite: boolean;
}

export interface RemoteUserBundle {
  user: AccountUser;
  profile: Profile;
  showcases: RemoteShowcase[];
  achievements: RemoteAchievement[];
  games: RemoteGame[];
  totalPlaySeconds: number;
  achievementTotal: number;
  achievementUnlocked: number;
  totalXp: number;
  level: number;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  inviteCode?: string | null;
}

export interface LoginPayload {
  username: string;
  password: string;
}
