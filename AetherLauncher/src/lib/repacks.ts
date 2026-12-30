// Title matching between the local library (Steam/manual) and Hydra-style
// repack feeds. Hydra itself matches by title, so we normalise both sides:
// drop bracketed tags, release metadata and version numbers, then cut at the
// first "– / | / +" separator. This keeps matches conservative.
import type { CatalogEntry, Game } from "./types";

const SEPARATORS = [" – ", " — ", " | ", " / ", " + ", " - "];
const NOISE = new Set([
  "repack",
  "rip",
  "pc",
  "gog",
  "steamrip",
  "fitgirl",
  "xatab",
  "rutracker",
  "rutor",
  "igruha",
  "onlinefix",
  "online",
  "fix",
  "crackfix",
  "crack",
  "proper",
  "readnfo",
  "internal",
  "dlc",
  "update",
  "build",
  "обновление",
  "лицензия",
  "портативная",
  "portable",
  "серия",
  "версия",
  "goty",
  "early",
  "access",
  "архив",
  // Scene release groups (EMPRESS, CODEX, …) trail dotted release names.
  "empress",
  "codex",
  "plaza",
  "skidrow",
  "reloaded",
  "cpy",
  "razor1911",
  "elamigos",
  "dodi",
  "tinyiso",
  "prophet",
  "kaos",
  "rarbg",
]);

function stripBrackets(input: string): string {
  let output = "";
  let round = 0;
  let square = 0;
  for (const character of input) {
    if (character === "(") round += 1;
    else if (character === ")") round = Math.max(round - 1, 0);
    else if (character === "[") square += 1;
    else if (character === "]") square = Math.max(square - 1, 0);
    else if (round === 0 && square === 0) output += character;
  }
  return output;
}

function isNoiseToken(token: string): boolean {
  const lower = token.toLowerCase();
  if (NOISE.has(lower)) return true;
  if (lower.startsWith("v") && lower.length > 1 && /[0-9.]/.test(lower[1])) return true;
  if (/^build\d/.test(lower) || /^build[.-]?\d/.test(lower)) return true;
  if (/^multi[0-9x]+$/.test(lower) || lower === "multi") return true;
  return false;
}

function dashStartsEdition(input: string): boolean {
  const token = input.replace(/^[^\p{L}\p{N}]+/u, "").split(/[^\p{L}\p{N}]+/u)[0]?.toLowerCase() ?? "";
  return [
    "redux",
    "remastered",
    "remaster",
    "definitive",
    "deluxe",
    "ultimate",
    "complete",
    "enhanced",
    "anniversary",
    "edition",
    "goty",
  ].includes(token);
}

/** One or two normalised keys for a title (full and edition-stripped). */
export function repackTitleKeys(title: string): string[] {
  if (typeof title !== "string" || !title) return [];
  let text = title
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/&/g, " and ")
    .replace(/[’']/g, "");
  text = stripBrackets(text);

  for (const separator of SEPARATORS) {
    const index = text.indexOf(separator);
    if (index > 0) {
      const prefix = text.slice(0, index);
      if ((prefix.match(/[\p{L}\p{N}]/gu) ?? []).length >= 3) {
        if (separator === " - " && dashStartsEdition(text.slice(index + separator.length))) {
          continue;
        }
        text = prefix;
        break;
      }
    }
  }

  const tokens = text.split(/\s+/);
  const words: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const raw = tokens[index];
    // Scene releases use dots as separators (`Game.Name.2-EMPRESS`) and append
    // build/version numbers (`Squad Build 04122024`, `Returnal 1.3.195864`).
    // Drop the version token as a whole, then split the rest on `._-` so the
    // remaining words match library titles written with spaces.
    if (isNoiseToken(raw)) continue;
    if (/^v?\d+(?:\.\d+)+$/i.test(raw) || /^\d{5,}$/.test(raw)) continue;
    if (raw === "от" || raw === "by") {
      index += 1;
      continue;
    }
    const parts = raw.split(/[._-]+/).filter(Boolean);
    for (const part of parts) {
      const token = part.replace(/^[^\p{L}\p{N}.]+|[^\p{L}\p{N}.]+$/gu, "");
      if (!token) continue;
      if (isNoiseToken(token)) continue;
      const word = token.replace(/[^\p{L}\p{N}]/gu, "");
      if (word) words.push(word);
    }
  }
  const full = words.join(" ");
  const base = full
    .replace(
      /\b(remastered|definitive|deluxe|ultimate|complete|enhanced|anniversary|edition)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  return [...new Set([full, base].filter((value) => value.length >= 3))];
}

export type RepackIndex = Map<string, CatalogEntry[]>;

export function buildRepackIndex(catalog: CatalogEntry[]): RepackIndex {
  const index: RepackIndex = new Map();
  for (const item of catalog) {
    // "Aether Featured" is bundled demo metadata, not a downloadable release.
    // A real game with the same title must match real sources only.
    if (item.sourceId === "aether-featured" || item.sourceName === "Aether Featured") continue;
    const seen = new Set<string>();
    for (const key of repackTitleKeys(item.title)) {
      const compact = key.replace(/\s+/g, "");
      if (compact.length < 3 || seen.has(compact)) continue;
      seen.add(compact);
      const bucket = index.get(compact);
      if (bucket) bucket.push(item);
      else index.set(compact, [item]);
    }
  }
  return index;
}

// Building the index normalises every release title, which is the most
// expensive client-side step for 70k-row catalogs. The store replaces the
// catalog array only when the catalog actually changes, so cache the index per
// array identity and reuse it across pages instead of rebuilding on each tab
// switch.
const indexCache = new WeakMap<CatalogEntry[], RepackIndex>();

export function getRepackIndex(catalog: CatalogEntry[]): RepackIndex {
  const cached = indexCache.get(catalog);
  if (cached) return cached;
  const index = buildRepackIndex(catalog);
  indexCache.set(catalog, index);
  return index;
}

const SOURCE_ORDER = ["FitGirl Repacks", "FitGirl", "GOG", "Xatab", "SteamRip", "Online-Fix", "Empress", "RuTracker + Rutor", "Rutor", "Torrent Igruha"];

export function findRepacks(game: Pick<Game, "title">, index: RepackIndex): CatalogEntry[] {
  const seen = new Set<string>();
  const matches: CatalogEntry[] = [];
  for (const key of repackTitleKeys(game.title)) {
    const bucket = index.get(key.replace(/\s+/g, ""));
    if (!bucket) continue;
    for (const item of bucket) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      matches.push(item);
    }
  }
  return matches.sort((a, b) => {
    const ai = SOURCE_ORDER.indexOf(a.sourceName);
    const bi = SOURCE_ORDER.indexOf(b.sourceName);
    if (ai !== bi) return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    return b.sizeBytes - a.sizeBytes;
  });
}

/** Game id → number of matching repack releases in the connected catalog. */
export function repackCounts(games: Game[], catalog: CatalogEntry[]): Map<string, number> {
  const index = getRepackIndex(catalog);
  const counts = new Map<string, number>();
  for (const game of games) {
    const matches = findRepacks(game, index);
    if (matches.length > 0) counts.set(game.id, matches.length);
  }
  return counts;
}
