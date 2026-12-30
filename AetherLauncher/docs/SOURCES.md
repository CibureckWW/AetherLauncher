# Aether catalog sources

Aether's **Sources** page connects a plain JSON document over HTTPS and imports its games into the local catalog. There is no SDK, no API key and no proprietary format. This document is the complete specification, plus a [ready-to-use example](../examples/aether-source.example.json).

---

## 1. How syncing works

1. You add a URL on the **Sources** page (or call `add_source`).
2. The Rust backend fetches it with `reqwest` (180 s timeout, `AetherLauncher/0.2` user agent).
3. The JSON is parsed tolerantly into the internal `CatalogGame` shape. Aether understands both its own `games` catalogs and Hydra's `downloads` feeds.
4. Every entry is stored in SQLite with a stable ID: `<source-id>::<slug>`.
5. Re-syncing a source replaces **its own** catalog rows. Other sources and your library are untouched.
6. A failed sync keeps the last good rows and records the error on the source card.

Because the fetch happens in Rust, the catalog server does **not** need CORS headers. It does need to be reachable over HTTPS (or HTTP for local testing).

---

## 2. Top-level document

Two shapes are accepted.

### Named catalog (recommended)

```json
{
  "name": "My Aether Catalog",
  "version": 1,
  "games": []
}
```

### Bare array

```json
[
  { "title": "Game One" },
  { "title": "Game Two" }
]
```

For a named catalog, `name` (or `title` / `label`) becomes the source display name unless you typed a custom name in the UI. `games`, `items` or `entries` may hold the array.

### Hydra download source

Feeds built for [Hydra](https://github.com/hydralauncher/hydra) are accepted as-is. They use a top-level `downloads` array instead of `games`:

```json
{
  "name": "FitGirl Repacks",
  "downloads": [
    {
      "title": "Metro 2033 Redux [v1.03] (2014) PC | RePack",
      "uris": ["magnet:?xt=urn:btih:0000000000000000000000000000000000000000"],
      "uploadDate": "2024-02-26T23:54:47.000Z",
      "fileSize": "15.6 GB"
    }
  ]
}
```

Aether stores one catalog row per unique release. Duplicate ports of the same game inside one feed are collapsed by a normalised title (bracketed tags, version numbers and repack chatter removed); the newest upload wins, then the largest build.

### Recommended presets

The **Sources** page ships one-click presets for the feeds Aether is designed around:

| Preset | Feed |
| --- | --- |
| FitGirl Repacks | `TypeHintsFun/HydraRepacks` |
| GOG | `TypeHintsFun/HydraRepacks` |
| Xatab | `TypeHintsFun/HydraRepacks` |
| SteamRip | `ArnamentGames/HydraLinks` |
| RuTracker + Rutor | `gdetotut1/hydra-rutracker-feed` |

The first five are imported automatically in the background on first launch. Everything comes from public GitHub mirrors of the Hydra feeds; the official `hydralinks.cloud` host sits behind a Cloudflare challenge.

The document must contain at least one entry with a non-empty title, otherwise the sync reports **“The catalog contained no game entries.”**

---

## 3. Game entry

Only `title` is effectively required. IDs are generated automatically.

```json
{
  "title": "Example Game",
  "description": "A short description shown on the detail page.",
  "developer": "Example Studio",
  "publisher": "Example Publishing",
  "genres": ["Action", "RPG", "Open World"],
  "coverUrl": "https://example.com/cover.jpg",
  "bannerUrl": "https://example.com/banner.jpg",
  "trailerUrl": "https://www.youtube.com/watch?v=example",
  "releaseDate": "2026-03-14",
  "steamAppId": "1234560",
  "sizeBytes": 75161927680,
  "requirements": {
    "minimum": "Windows 10 64-bit · 8 GB RAM · GTX 1060",
    "recommended": "Windows 11 64-bit · 16 GB RAM · RTX 3070"
  },
  "downloads": [],
  "achievements": []
}
```

### Field reference

| Field | Type | Notes |
| --- | --- | --- |
| `title` | string | **Required.** Used for search and display. |
| `id` / `slug` / `uid` | string | Optional stable identifier. Slugified; duplicates inside one document get `-2`, `-3`, … |
| `description` | string | Detail page body. |
| `developer` | string or string[] | Displayed on cards and detail pages. |
| `publisher` | string or string[] | Same. |
| `genres` | string[] or string | A string may be comma-, slash- or pipe-separated. |
| `coverUrl` | string | Portrait artwork, ideally 600×900. |
| `bannerUrl` | string | Wide artwork, ideally 1920×620. |
| `trailerUrl` | string | Embeddable URL; YouTube links work in the detail modal. |
| `releaseDate` | string | Free-form; shown as-is. |
| `steamAppId` | string or number | Enables Steam CDN artwork and achievement folder matching. |
| `sizeBytes` | number or string | Bytes, or strings like `"70 GB"`, `"512 MB"`. Also accepts `sizeGb` / `size_gb`. |
| `requirements` | object or string | `{ minimum, recommended }` (aliases `min` / `rec`). A plain string becomes `minimum`. |
| `downloads` | array | See [Downloads](#4-downloads). |
| `achievements` | array | See [Achievements](#5-achievements). |

### Accepted aliases

The mapper accepts common alternatives so existing catalogs usually work without edits.

| Canonical | Aliases |
| --- | --- |
| `title` | `name`, `gameName` |
| `coverUrl` | `cover`, `coverImage`, `cover_url`, `image`, `portrait` |
| `bannerUrl` | `banner`, `bannerImage`, `banner_url`, `hero`, `libraryImage` |
| `trailerUrl` | `trailer`, `video`, `youtube` |
| `releaseDate` | `release_date`, `release`, `date` |
| `steamAppId` | `appId`, `steam_appid`, `steamId` |
| `sizeBytes` | `size_bytes`, `bytes`, `installSize` |
| `developer` | `developers`, `company`, `studio` |
| `publisher` | `publishers` |
| `genres` | `categories`, `tags`, `genre` |
| `description` | `summary`, `about` |
| `downloads` | `uris`, `links` |

---

## 4. Downloads

Each entry in `downloads` is either a URL string or an object.

```json
"downloads": [
  "https://cdn.example.com/example-game.zip",
  {
    "name": "Direct mirror",
    "url": "https://mirror.example.com/example-game.zip",
    "sizeBytes": 25769803776,
    "kind": "http"
  },
  {
    "name": "Torrent",
    "url": "magnet:?xt=urn:btih:0000000000000000000000000000000000000000",
    "kind": "magnet"
  }
]
```

| Field | Type | Notes |
| --- | --- | --- |
| `name` / `label` / `title` | string | Shown in the install dialog. Defaults to “Download”. |
| `url` / `uri` / `link` / `magnet` | string | **Required per entry.** |
| `sizeBytes` / `size` | number or string | Optional; improves progress accuracy before the server responds. |
| `kind` / `type` | `"http"` or `"magnet"` | Inferred from the URL when omitted. |

A single top-level `url`, `downloadUrl` or `magnet` is also accepted and wrapped into one download option.

### Built-in downloader

- `http://` and `https://` only.
- Streaming with live speed/ETA, pause, resume (`Range` requests), cancel.
- Partial files use the suffix `.aether-part`.
- `.zip` archives are extracted automatically unless you disable **Extract archive** in the install dialog.
- After extraction, Aether picks the largest plausible `.exe` (skipping `unins*`, `vcredist*`, `dxsetup*`, `UnityCrashHandler*`, crash reporters) and attaches it to the game.
- If the download is tied to a catalog entry, the entry is added to your library as `installed`.

### Magnet links

Aether does not embed a BitTorrent engine. `magnet:` entries are imported so they appear in the install dialog, and **Open torrent client** hands the link to your installed client (qBittorrent, Transmission, etc.). The built-in downloader never receives magnet URIs.

---

## 5. Achievements

Catalog entries may define the achievement list for a game. Imported games receive these as **locked** achievements; player progress comes from local emulator scans or manual toggles.

```json
"achievements": [
  {
    "name": "FIRST_STEPS",
    "title": "First Steps",
    "description": "Finish the prologue.",
    "icon": "🌱",
    "hidden": false,
    "rarity": 42.5
  },
  {
    "name": "NIGHT_OWL",
    "title": "Night Owl",
    "description": "Play for four hours after midnight.",
    "iconUrl": "https://example.com/icons/night-owl.png",
    "hidden": true,
    "rarity": 3.1
  }
]
```

| Field | Type | Notes |
| --- | --- | --- |
| `name` / `apiName` / `id` / `key` | string | **Required in practice.** Case-insensitive match against emulator files. Falls back to `ACHIEVEMENT_<n>`. |
| `title` / `displayName` | string | Visible name; defaults to `name`. |
| `description` / `desc` / `text` | string | Shown in tooltips and cards. |
| `icon` / `emoji` | string | Emoji or short glyph. |
| `iconUrl` / `icon_url` / `image` | string | Image URL; takes precedence over the emoji. |
| `hidden` | boolean | Hides the title/description until unlocked. |
| `rarity` / `percent` / `globalPercent` | number | Global unlock percentage; lower is rarer. Defaults to `10`. |

### Matching with emulator files

The achievement scanner compares emulator names to the imported `name` field, case-insensitively. For best results, use the exact API names the emulator writes (for example `ACH_WIN_THE_GAME`), not the human-readable titles.

See the main [README](../README.md#achievement-engine) for the list of scanned folders and supported JSON/INI shapes.

---

## 6. Artwork and trailers

- Cover and banner can be any HTTPS image URL. Steam CDN URLs (`https://cdn.cloudflare.steamstatic.com/steam/apps/<appid>/...`) are used by the demo data.
- If a game has no artwork, Aether renders a deterministic gradient placeholder.
- `steamAppId` also enables **Fetch artwork** for manual games: Aether queries the public Steam Store search endpoint and derives CDN cover/banner URLs when a match is found. No API key is used.
- Local files are supported anywhere the UI offers a file picker (profile images, custom screenshots). They are loaded through the Tauri asset protocol.

---

## 7. Hosting your catalog

Any static host works. The document is fetched once per sync.

### GitHub

1. Create a repository with `catalog.json`.
2. Open the raw URL, e.g. `https://raw.githubusercontent.com/<user>/<repo>/main/catalog.json`.
3. Add that raw URL in Aether.

### Local development

```powershell
# from the folder containing catalog.json
npx serve .
```

Then add `http://localhost:3000/catalog.json`. HTTP is accepted for local testing.

### Validation checklist

- [ ] Valid UTF-8 JSON (a UTF-8 BOM is tolerated).
- [ ] Top level is an object with a `games` array, or a bare array.
- [ ] Every intended entry has a non-empty `title`.
- [ ] Image and download URLs are absolute (`https://…`).
- [ ] `sizeBytes` is a number or a size string, not an object.
- [ ] Achievement names are unique within the game.
- [ ] No trailing commas.

A quick local check with Node:

```powershell
node -e "const j=require('./catalog.json'); console.log(j.games?.length ?? j.length, 'entries')"
```

---

## 8. Steam library import

Aether reads Steam's own files instead of asking you to type paths:

1. `HKCU\Software\Valve\Steam` → `SteamPath` (with `HKLM` and `Program Files` fallbacks).
2. `<Steam>\steamapps\libraryfolders.vdf` → every library drive.
3. `<library>\steamapps\appmanifest_<appid>.acf` → installed games, install folder, `SizeOnDisk`, `LastPlayed`.

Tools and runtimes (`Steamworks Common Redistributables`, Steam Linux Runtime, Proton) are skipped. Each game is upserted as `game-steam-<appid>` with `artwork from the Steam CDN`; playtime, notes and achievements survive later imports. The import runs in the background at launch (`steamAutoImport`) and can be triggered with **Import from Steam** on the Library page.

### Repack matching

Repack availability is computed locally: both the Steam title and every catalog title are normalised (brackets, years, versions, repack tags and edition words removed), then compared. A repack badge on a game card and the **Repacks & downloads** section on the game page count matches from all connected sources. Downloads open the same install dialog, which hands magnet links to your torrent client.

---

## 9. Security model

- Remote JSON is treated as **data**. It cannot execute code, register commands, or read local files.
- Download URLs are not fetched during sync; they are only used when you explicitly install.
- Artwork URLs are loaded by the webview; treat unknown hosts with the same caution as any website.
- Aether sends only the catalog URL and standard HTTP headers. No identifiers, tokens or machine fingerprints are attached.
- You are responsible for the legality and safety of the sources you connect and the files you run.

---

## 10. Reference example

A complete, self-contained file lives at [`examples/aether-source.example.json`](../examples/aether-source.example.json). It demonstrates:

- a named catalog with metadata,
- two games with full artwork and requirement fields,
- HTTP and magnet download options,
- achievement definitions with emoji and image icons,
- alternate field aliases (`cover`, `sizeGb`, `genres` as a string).

Use it as a template: replace the placeholder URLs, keep the shape, and host it anywhere.
