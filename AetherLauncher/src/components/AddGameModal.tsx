import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSearch, FolderOpen, Image, Loader2, Sparkles, Wand2 } from "lucide-react";
import { api, pickFile } from "../lib/api";
import { gameRootFromExe, gameTitleFromExe, isServiceExecutable } from "../lib/gameTitle";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";

interface Props {
  open: boolean;
  onClose: () => void;
  initialExe?: string;
  gameId?: string;
}

export function AddGameModal({ open, onClose, initialExe, gameId }: Props) {
  const { t } = useI18n();
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const [exePath, setExePath] = useState(initialExe ?? "");
  const [title, setTitle] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [appId, setAppId] = useState<string | null>(null);
  const [fetchingArt, setFetchingArt] = useState(false);
  const [saving, setSaving] = useState(false);
  // Tracks whether the user typed a custom title. While false, the title
  // follows the smart guess derived from the executable path.
  const titleEditedRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setExePath(initialExe ?? "");
    titleEditedRef.current = false;
    setTitle(initialExe ? gameTitleFromExe(initialExe) : "");
    setCoverUrl(null);
    setBannerUrl(null);
    setAppId(null);
    setFetchingArt(false);
    setSaving(false);
  }, [open, initialExe]);

  async function chooseExe() {
    const path = await pickFile(
      [
        { name: t("Windows executable"), extensions: ["exe"] },
        { name: t("All files"), extensions: ["*"] },
      ],
      t("Select the game executable"),
    );
    if (!path) return;
    setExePath(path);
    // Generic launchers (GameLauncher.exe, Launcher.exe, *Launcher.exe and
    // nested Binaries/Win64 helpers) are named after the root game folder;
    // real game executables keep their own file name.
    const guessed = gameTitleFromExe(path);
    titleEditedRef.current = false;
    setTitle(guessed);
    await fetchArt(guessed);
  }

  async function fetchArt(forTitle = title) {
    if (!forTitle.trim()) return;
    setFetchingArt(true);
    try {
      const art = await api.fetchGameArt(forTitle);
      if (art.coverUrl) setCoverUrl(art.coverUrl);
      if (art.bannerUrl) setBannerUrl(art.bannerUrl);
      if (art.appId) setAppId(art.appId);
      if (art.title) setTitle(art.title);
    } catch (error) {
      console.warn("Artwork lookup failed", error);
    } finally {
      setFetchingArt(false);
    }
  }

  async function submit() {
    if (!exePath.trim()) {
      pushToast({
        kind: "error",
        title: t("Executable required"),
        message: t("Choose the .exe you want to launch."),
      });
      return;
    }
    if (!title.trim()) {
      pushToast({ kind: "error", title: t("Title required"), message: t("Give the game a name.") });
      return;
    }
    setSaving(true);
    try {
      const trimmedExe = exePath.trim();
      const rootDir = gameRootFromExe(trimmedExe);
      if (gameId) {
        await api.setGameExecutable(gameId, trimmedExe, rootDir || undefined);
        pushToast({
          kind: "success",
          title: t("Executable linked"),
          message: t("This game can now be launched and tracked."),
        });
        await refreshAll();
        onClose();
        return;
      }
      const game = await api.addManualGame({
        title: title.trim(),
        exePath: trimmedExe,
        installDir: rootDir || trimmedExe.replace(/[\\/][^\\/]+$/, ""),
        appId: appId ?? undefined,
        coverUrl: coverUrl ?? undefined,
        bannerUrl: bannerUrl ?? undefined,
      });
      await refreshAll();
      pushToast({
        kind: "success",
        title: t("Game added"),
        message: t("{title} is in your library. Playtime and achievements will be tracked automatically.", {
          title: game.title,
        }),
      });
      onClose();
      navigate(`/game/${game.id}`);
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not add game"), message: String(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={gameId ? t("Link executable") : t("Add an installed game")}
      subtitle={
        gameId
          ? t("Point Aether at the game's .exe to enable playtime tracking and launching.")
          : t("Any game on your PC. Aether matches artwork automatically and tracks it like a store game.")
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button variant="primary" loading={saving} icon={<Sparkles size={15} />} onClick={() => void submit()}>
            {gameId ? t("Save executable") : t("Add to library")}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[190px_1fr]">
        <div>
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-ink-800">
            {coverUrl ? (
              <img src={coverUrl} alt={t("Cover preview")} className="h-full w-full object-cover" />
            ) : (
              <div className="cover-fallback flex h-full w-full flex-col items-center justify-center gap-2 text-white/25">
                <Image size={26} />
                <span className="text-[10px]">{t("Cover preview")}</span>
              </div>
            )}
            {fetchingArt && (
              <div className="absolute inset-0 grid place-items-center bg-black/55 backdrop-blur-sm">
                <Loader2 size={22} className="animate-spin text-accent" />
              </div>
            )}
            {coverUrl && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-center text-[9px] text-white/50">
                {t("Artwork matched")}
                {appId ? ` · Steam ${appId}` : ""}
              </div>
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2 w-full"
            loading={fetchingArt}
            icon={<Wand2 size={13} />}
            onClick={() => void fetchArt()}
          >
            {t("Match artwork")}
          </Button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="label">{t("Executable")}</div>
            <div className="flex gap-2">
              <input
                value={exePath}
                onChange={(event) => {
                  const nextPath = event.target.value;
                  setExePath(nextPath);
                  if (!titleEditedRef.current) setTitle(gameTitleFromExe(nextPath));
                }}
                placeholder="C:\\Games\\MyGame\\Game.exe"
                className="input-base flex-1 font-mono text-[11px]"
              />
              <Button variant="secondary" icon={<FileSearch size={14} />} onClick={() => void chooseExe()}>
                {t("Browse")}
              </Button>
            </div>
            <p className="mt-1.5 text-[10px] text-white/25">
              {t("Tip: choose the shipping .exe, not a launcher or crash reporter. You can change it later.")}
            </p>
            {exePath.trim() && isServiceExecutable(exePath.trim()) && (
              <p className="mt-1 text-[10px] text-accent-soft/80">
                {t("Launcher detected — the title is taken from the game folder: {title}", {
                  title: gameTitleFromExe(exePath.trim()) || "?",
                })}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <div>
              <div className="label">{t("Game title")}</div>
              <input
                value={title}
                onChange={(event) => {
                  titleEditedRef.current = true;
                  setTitle(event.target.value);
                }}
                placeholder={t("e.g. Cyberpunk 2077")}
                className="input-base"
              />
            </div>
            <div className="sm:pt-[22px]">
              <Button variant="outline" loading={fetchingArt} icon={<Wand2 size={13} />} onClick={() => void fetchArt()}>
                {t("Auto-match")}
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-[10px] leading-relaxed text-white/35">
            {t("Game genres are determined automatically and shown in your statistics!")}
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-medium text-white/65">
              <FolderOpen size={13} className="text-accent" /> {t("What happens next?")}
            </div>
            <ul className="mt-2 space-y-1.5 text-[10.5px] leading-relaxed text-white/35">
              <li>• {t("Aether launches the game and starts a playtime session automatically.")}</li>
              <li>• {t("Goldberg / CODEX / RUNE / EMPRESS achievement files are linked when found.")}</li>
              <li>• {t("You can build a showcase around the game immediately — no store integration needed.")}</li>
            </ul>
          </div>
        </div>
      </div>
    </Modal>
  );
}
