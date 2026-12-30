// Smart game title / root-folder detection for manually linked executables.
//
// Many repacks ship a generic launcher next to the real game files:
//   D:\Game\Enter the Gungeon\GameLauncher.exe
//   D:\Game\Enter the Gungeon\Binaries\Win64\GameLauncher.exe
// Binding `GameLauncher.exe` should name the game after the root folder
// ("Enter the Gungeon") and keep the whole game folder for achievement /
// save scanning, while still launching the exact chosen executable.

/** Executable stems that are launchers / bootstrappers rather than the game. */
const SERVICE_EXE_STEMS = new Set([
  "gamelauncher",
  "game_launcher",
  "launcher",
  "launchers",
  "sselauncher",
  "sse_launcher",
  "game",
  "start",
  "startgame",
  "start_game",
  "play",
  "playgame",
  "play_game",
  "run",
  "rungame",
  "run_game",
  "bootstrapper",
  "bootstrap",
  "win64-shipping",
  "win64shipping",
  "win64_shipping",
  "win32-shipping",
  "loader",
  "gameloader",
  "game_loader",
]);

/** Sub-folders that contain only binaries / engine helpers, never the root. */
const TECHNICAL_DIRS = new Set([
  "binaries",
  "binary",
  "bin",
  "bin64",
  "binaries64",
  "win64",
  "win32",
  "win64-shipping",
  "x64",
  "x86",
  "amd64",
  "i386",
  "system",
  "system32",
  "system64",
  "syswow64",
  "launcher",
  "launchers",
  "loader",
  "engine",
  "engineextras",
  "exe",
  "executables",
  "content",
  "build",
  "builds",
  "release",
  "debug",
  "shipping",
  "retail",
  "runtime",
  "gamefiles",
  "game_files",
  "support",
]);

/**
 * True when the executable is a generic launcher/helper instead of the
 * actual game binary. Covers the well-known names plus suffix/prefix variants
 * such as `MyGame_Launcher.exe`, `GameLauncher_x64.exe` or `StartGame.exe`.
 */
export function isServiceExecutable(exePathOrName: string): boolean {
  const name = baseName(exePathOrName);
  const stem = name.replace(/\.exe$/i, "").trim().toLowerCase();
  if (!stem) return false;
  if (SERVICE_EXE_STEMS.has(stem)) return true;
  // Any name containing "launcher" (GameLauncher, SSELauncher, *_launcher.exe,
  // GameLauncher_x64.exe, MyGame-Launcher.exe …).
  if (stem.includes("launcher")) return true;
  // Suffixes like "game_bootstrapper", "start_game", "run_game".
  if (/(^|[_\-\s.])(bootstrapper|bootstrap|loader|start|run|play)([_\-\s.]?(x64|x86|64|32))?$/.test(stem)) {
    return true;
  }
  if (/(^|[_\-\s.])game([_\-\s.]?(x64|x86|64|32))?$/.test(stem)) return true;
  // Unreal shipping binaries such as `MyGame-Win64-Shipping.exe`.
  if (/(^|[_\-\s.])win(32|64)([_\-\s.]|$)/.test(stem) && /shipping/.test(stem)) return true;
  return false;
}

/** Strip repacker tags, versions, years and site marks from a folder name. */
export function cleanGameFolderName(folderName: string): string {
  let out = folderName.trim();
  if (!out) return "";

  // Remove bracketed / parenthesised tags: [RePack], (2020), {FitGirl}, [v1.0.3].
  out = out.replace(/\s*[\(\[\{][^)\]\}]*[\)\]\}]\s*/g, " ");
  // Unclosed trailing bracket tag, e.g. "Game [FitGirl Repack".
  out = out.replace(/\s*[\(\[\{][^)\]\}]*$/g, " ");

  const tags = [
    // "by FitGirl", "by Xatab", "by Igruha", "by R.G. Mechanics", "by DODI" …
    /\bby\s+(?:fitgirl|xatab|igruha|igruha\.org|dodi|empress|codex|rune|plainrune|sewers|masquerade|tinyrepacks|elamigos|rg\s*mechanics|r\.?\s*g\.?\s*mechanics|darknight|kaos|canek77|chovka|fckgirl|gseo|triada|lexa|seregagame|steamrip|old[_\s-]?games|linuxfan|valtrix|hg|lutrix)\b/gi,
    // Repack / scene group marks, only after a separator (so titles like
    // "Rune Factory" or "Empress of the Ants" stay intact).
    /(?:[\s._-]+)(?:fitgirl(?:\s+repack)?|xatab|igruha|dodi|empress|codex|plainrune|rune|sewers|masquerade|tinyrepacks|elamigos|rg\s*mechanics|r\.?\s*g\.?\s*mechanics|online[-\s]?fix|steamrip|gog[-\s]?games|re[-\s]?pack(?:ed)?|repacks?|pre[-\s]?installed|rutracker|portable)(?=$|[\s._-])/gi,
    // Version tags: v1.0.3, v2, v1.0.2a.
    /\bv\d+(?:\.\d+)*[a-z]?\b/gi,
  ];
  for (const pattern of tags) {
    out = out.replace(pattern, " ");
  }

  // Collapse leftover separators.
  out = out
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—_.+]+|[\s\-–—_.+]+$/g, "")
    .trim();
  // A dangling "by" left behind at the end.
  out = out.replace(/\s+by$/i, "").trim();
  return out;
}

function splitPath(exePath: string): { dir: string; name: string } {
  const normalized = exePath.trim().replace(/\//g, "\\");
  const index = normalized.lastIndexOf("\\");
  if (index < 0) return { dir: "", name: normalized };
  return { dir: normalized.slice(0, index), name: normalized.slice(index + 1) };
}

function baseName(pathOrName: string): string {
  return splitPath(pathOrName).name;
}

function parseDir(dir: string): { prefix: string; parts: string[] } {
  if (!dir) return { prefix: "", parts: [] };
  if (dir.startsWith("\\\\")) {
    const segments = dir.slice(2).split("\\").filter(Boolean);
    return { prefix: `\\\\${segments.slice(0, 2).join("\\")}`, parts: segments.slice(2) };
  }
  const drive = /^([A-Za-z]:)(.*)$/.exec(dir);
  if (drive) {
    return { prefix: drive[1], parts: drive[2].split("\\").filter(Boolean) };
  }
  return { prefix: dir.startsWith("\\") ? "\\" : "", parts: dir.split("\\").filter(Boolean) };
}

function joinDir(prefix: string, parts: string[]): string {
  if (!prefix) return parts.join("\\");
  if (prefix === "\\") return `\\${parts.join("\\")}`;
  return parts.length ? `${prefix}\\${parts.join("\\")}` : `${prefix}\\`;
}

function prettyExeTitle(fileName: string): string {
  return fileName
    .replace(/\.(exe|bat|cmd)$/i, "")
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim();
}

/**
 * Root folder of the game for a chosen executable.
 *
 * - A normal game `.exe` keeps its own folder (previous behaviour).
 * - A generic launcher skips technical sub-folders (`Binaries`, `Win64`,
 *   `x64`, `bin`, `System`, `Launcher`, `Engine`, …) and stops at the real
 *   game folder.
 */
export function gameRootFromExe(exePath: string): string {
  const { dir, name } = splitPath(exePath);
  if (!dir) return "";
  const { prefix, parts } = parseDir(dir);
  if (!parts.length) return joinDir(prefix, parts);

  let index = parts.length - 1;
  if (isServiceExecutable(name)) {
    while (index > 0 && TECHNICAL_DIRS.has(parts[index].trim().toLowerCase())) {
      index -= 1;
    }
  }
  if (index < 0) index = 0;
  return joinDir(prefix, parts.slice(0, index + 1));
}

/**
 * Clean title shown in the "Game title" field and sent to Auto-match.
 *
 * - Regular game executable → name derived from the file itself
 *   (`Cyberpunk2077.exe` → "Cyberpunk2077").
 * - Generic launcher → cleaned root game folder
 *   (`D:\Game\Enter the Gungeon\GameLauncher.exe` → "Enter the Gungeon").
 */
export function gameTitleFromExe(exePath: string): string {
  const { name } = splitPath(exePath);
  if (!name) return "";
  if (!isServiceExecutable(name)) {
    return prettyExeTitle(name);
  }
  const root = gameRootFromExe(exePath);
  const folder = baseName(root);
  const cleaned = cleanGameFolderName(folder);
  if (cleaned) return cleaned;
  return prettyExeTitle(name);
}
