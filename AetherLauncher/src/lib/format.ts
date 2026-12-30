import { getCurrentLanguage } from "../i18n";

function isRu(): boolean {
  return getCurrentLanguage() === "ru";
}

export function formatHours(seconds: number): string {
  const h = isRu() ? "ч" : "h";
  const m = isRu() ? "м" : "m";
  if (!seconds) return `0 ${h}`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours >= 1000) return isRu() ? `${(hours / 1000).toFixed(1)} тыс. ${h}` : `${(hours / 1000).toFixed(1)}k ${h}`;
  if (hours === 0) return `${minutes} ${m}`;
  return minutes > 0 ? `${hours} ${h} ${minutes} ${m}` : `${hours} ${h}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(isRu() ? "ru-RU" : "en-US").format(value);
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : decimals)} ${units[index]}`;
}

export function formatSpeed(bytesPerSecond: number): string {
  if (!bytesPerSecond) return "—";
  return `${formatBytes(bytesPerSecond)}/s`;
}

export function formatEta(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const s = isRu() ? "с" : "s";
  const m = isRu() ? "м" : "m";
  const h = isRu() ? "ч" : "h";
  if (seconds < 60) return `${Math.round(seconds)}${s}`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}${m} ${Math.round(seconds % 60)}${s}`;
  return `${Math.floor(seconds / 3600)}${h} ${Math.floor((seconds % 3600) / 60)}${m}`;
}

export function timeAgo(timestamp?: number | null): string {
  const ru = isRu();
  if (!timestamp) return ru ? "Никогда" : "Never";
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - timestamp);
  if (diff < 60) return ru ? "Только что" : "Just now";
  if (diff < 3600) return ru ? `${Math.floor(diff / 60)} мин назад` : `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return ru ? `${Math.floor(diff / 3600)} ч назад` : `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return ru ? `${Math.floor(diff / 86400)} дн. назад` : `${Math.floor(diff / 86400)}d ago`;
  if (diff < 86400 * 30) return ru ? `${Math.floor(diff / (86400 * 7))} нед. назад` : `${Math.floor(diff / (86400 * 7))}w ago`;
  return new Date(timestamp * 1000).toLocaleDateString(ru ? "ru-RU" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDate(timestamp?: number | null): string {
  if (!timestamp) return "—";
  return new Date(timestamp * 1000).toLocaleDateString(isRu() ? "ru-RU" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function elapsed(startedAt: number): string {
  const seconds = Math.max(0, Math.floor(Date.now() / 1000) - startedAt);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function completionPercent(game: { achievementUnlocked: number; achievementTotal: number }): number {
  if (!game.achievementTotal) return 0;
  return Math.round((game.achievementUnlocked / game.achievementTotal) * 100);
}

export function shortPath(path?: string | null, max = 44): string {
  if (!path) return isRu() ? "Не настроено" : "Not configured";
  if (path.length <= max) return path;
  return `${path.slice(0, 12)}…${path.slice(-(max - 14))}`;
}

export function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const int = parseInt(full, 16);
  if (Number.isNaN(int)) return "139 92 246";
  return `${(int >> 16) & 255} ${(int >> 8) & 255} ${int & 255}`;
}

const PLACEHOLDER_GENRES = new Set([
  "",
  "unknown",
  "unknown genre",
  "неизвестно",
  "жанр неизвестен",
  "n/a",
  "na",
  "none",
  "-",
  "—",
]);

const PLACEHOLDER_CREDITS = new Set(["", "unknown", "неизвестно", "n/a", "na", "none", "-", "—"]);

const PLACEHOLDER_DESCRIPTIONS = new Set([
  "",
  "unknown",
  "неизвестно",
  "n/a",
  "na",
  "none",
  "-",
  "—",
  "manually added game",
  "imported from your steam library",
  "no description provided",
  "описание не указано",
]);

/** Drops placeholder tags and case-insensitive duplicates from genre lists. */
export function cleanGenres(genres?: readonly string[] | null): string[] {
  if (!genres) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of genres) {
    const value = typeof raw === "string" ? raw.trim() : "";
    const key = value.toLowerCase();
    if (PLACEHOLDER_GENRES.has(key) || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

export function isPlaceholderCredit(value?: string | null): boolean {
  return PLACEHOLDER_CREDITS.has((value ?? "").trim().toLowerCase());
}

export function isPlaceholderDescription(value?: string | null): boolean {
  const normalized = (value ?? "").trim().toLowerCase().replace(/\.+$/, "");
  return PLACEHOLDER_DESCRIPTIONS.has(normalized);
}

export function realDescription(value?: string | null): string {
  return isPlaceholderDescription(value) ? "" : (value ?? "").trim();
}

/** True while a library row still lacks visible Steam Store metadata. */
export function needsGameDetails(game: {
  description?: string | null;
  developer?: string | null;
  publisher?: string | null;
  genres?: readonly string[] | null;
}): boolean {
  return (
    isPlaceholderDescription(game.description) ||
    isPlaceholderCredit(game.developer) ||
    isPlaceholderCredit(game.publisher) ||
    cleanGenres(game.genres).length === 0
  );
}
