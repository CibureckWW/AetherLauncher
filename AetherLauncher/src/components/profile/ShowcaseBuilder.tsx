import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Gamepad2,
  Images,
  Plus,
  Search,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import { api, assetUrl, pickFile } from "../../lib/api";
import { useAppStore } from "../../store/useAppStore";
import { useI18n } from "../../i18n/useI18n";
import { AchievementIcon } from "../ui/AchievementIcon";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { cx } from "../../lib/format";
import type { Showcase, ShowcaseKind } from "../../lib/types";

const kinds: { id: ShowcaseKind; label: string; description: string; icon: any }[] = [
  { id: "favorites", label: "Favorite games", description: "A grid of worlds you love, with hours and completion.", icon: Gamepad2 },
  { id: "achievements", label: "Rare achievements", description: "Your trophy cabinet — any unlocked achievement.", icon: Trophy },
  { id: "gallery", label: "Screenshots & art", description: "A gallery of screenshots, GIFs or personal artwork.", icon: Images },
  { id: "markdown", label: "Markdown", description: "Bio, links, ASCII art or anything you can type.", icon: FileText },
  { id: "stats", label: "Gamer stats", description: "Hours, games, completion and top genres.", icon: BarChart3 },
];

const defaultTitles: Record<ShowcaseKind, string> = {
  favorites: "Hall of Worlds",
  achievements: "Trophy Cabinet",
  gallery: "Postcards",
  markdown: "Field Notes",
  stats: "The Numbers",
};

export function ShowcaseBuilder({
  open,
  onClose,
  showcase,
  defaultKind = "favorites",
}: {
  open: boolean;
  onClose: () => void;
  showcase?: Showcase | null;
  defaultKind?: ShowcaseKind;
}) {
  const { t } = useI18n();
  const games = useAppStore((state) => state.games);
  const globalAchievements = useAppStore((state) => state.globalAchievements);
  const showcases = useAppStore((state) => state.showcases);
  const refreshShowcases = useAppStore((state) => state.refreshShowcases);
  const pushToast = useAppStore((state) => state.pushToast);
  const [kind, setKind] = useState<ShowcaseKind>(defaultKind);
  const [title, setTitle] = useState(() => t(defaultTitles[defaultKind]));
  const [config, setConfig] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [achievementSearch, setAchievementSearch] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageCaption, setNewImageCaption] = useState("");
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (showcase) {
      setKind((showcase.kind as ShowcaseKind) ?? "favorites");
      setTitle(showcase.title);
      setConfig({ ...showcase.config });
    } else {
      setKind(defaultKind);
      setTitle(t(defaultTitles[defaultKind]));
      setConfig(kindDefaults(defaultKind));
    }
    setAchievementSearch("");
    setNewImageUrl("");
    setNewImageCaption("");
    setPreview(false);
  }, [open, showcase, defaultKind]);

  const unlocked = useMemo(
    () =>
      globalAchievements.filter(
        (achievement) =>
          achievement.unlocked &&
          (!achievementSearch.trim() ||
            achievement.title.toLowerCase().includes(achievementSearch.toLowerCase()) ||
            achievement.gameTitle.toLowerCase().includes(achievementSearch.toLowerCase())),
      ),
    [globalAchievements, achievementSearch],
  );

  function switchKind(next: ShowcaseKind) {
    setKind(next);
    setTitle(t(defaultTitles[next]));
    setConfig(kindDefaults(next));
  }

  function toggleGame(gameId: string) {
    setConfig((current) => {
      const ids: string[] = current.gameIds ?? [];
      return { ...current, gameIds: ids.includes(gameId) ? ids.filter((id) => id !== gameId) : [...ids, gameId] };
    });
  }

  function toggleAchievement(achievementId: string) {
    setConfig((current) => {
      const ids: string[] = current.achievementIds ?? [];
      return {
        ...current,
        achievementIds: ids.includes(achievementId)
          ? ids.filter((id) => id !== achievementId)
          : [...ids, achievementId],
      };
    });
  }

  function addImage() {
    if (!newImageUrl.trim()) return;
    setConfig((current) => ({
      ...current,
      images: [
        ...(current.images ?? []),
        { id: `img-${Date.now()}`, url: newImageUrl.trim(), caption: newImageCaption.trim() },
      ],
    }));
    setNewImageUrl("");
    setNewImageCaption("");
  }

  async function uploadImage() {
    const path = await pickFile(
      [
        { name: t("Images"), extensions: ["png", "jpg", "jpeg", "webp", "gif", "avif"] },
        { name: t("All files"), extensions: ["*"] },
      ],
      t("Choose artwork"),
    );
    if (!path) return;
    setConfig((current) => ({
      ...current,
      images: [...(current.images ?? []), { id: `img-${Date.now()}`, url: path, caption: newImageCaption.trim() }],
    }));
    setNewImageCaption("");
  }

  function moveImage(index: number, direction: -1 | 1) {
    setConfig((current) => {
      const images = [...(current.images ?? [])];
      const target = index + direction;
      if (target < 0 || target >= images.length) return current;
      [images[index], images[target]] = [images[target], images[index]];
      return { ...current, images };
    });
  }

  async function save() {
    if (!title.trim()) {
      pushToast({ kind: "error", title: t("Give this showcase a title") });
      return;
    }
    setSaving(true);
    try {
      if (showcase) {
        await api.updateShowcase({ id: showcase.id, title: title.trim(), config });
      } else {
        await api.createShowcase({ kind, title: title.trim(), position: showcases.length, config });
      }
      await refreshShowcases();
      pushToast({
        kind: "success",
        title: showcase ? t("Showcase updated") : t("Showcase added"),
        message: title.trim(),
      });
      onClose();
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not save showcase"), message: String(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={showcase ? t("Edit showcase") : t("Add a showcase")}
      subtitle={t("Unlimited widgets. Reorder them freely. Everything is free.")}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button variant="primary" loading={saving} icon={<Check size={14} />} onClick={() => void save()}>
            {showcase ? t("Save changes") : t("Add showcase")}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <div className="label">{t("Widget type")}</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {kinds.map((entry) => {
              const Icon = entry.icon;
              return (
                <button
                  key={entry.id}
                  onClick={() => switchKind(entry.id)}
                  className={cx(
                    "rounded-xl border p-3 text-left transition",
                    kind === entry.id
                      ? "border-accent/40 bg-accent/[0.08]"
                      : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.13]",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon size={14} className={kind === entry.id ? "text-accent-soft" : "text-white/35"} />
                    <span className="text-[11.5px] font-medium text-white/80">{t(entry.label)}</span>
                  </div>
                  <p className="mt-1 text-[9.5px] leading-relaxed text-white/30">{t(entry.description)}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="label">{t("Showcase title")}</div>
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="input-base" />
        </div>

        {kind === "favorites" && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="label mb-0">{t("Pick games")}</div>
              <span className="text-[9px] text-white/25">
                {t("{n} selected", { n: (config.gameIds ?? []).length })}
              </span>
            </div>
            {games.length ? (
              <div className="grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {games.map((game) => {
                  const selected = (config.gameIds ?? []).includes(game.id);
                  return (
                    <button
                      key={game.id}
                      onClick={() => toggleGame(game.id)}
                      className={cx(
                        "flex items-center gap-2 rounded-lg border p-1.5 text-left transition",
                        selected ? "border-accent/40 bg-accent/10" : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.13]",
                      )}
                    >
                      <img src={assetUrl(game.coverUrl)} alt="" className="h-10 w-8 rounded object-cover" />
                      <span className="min-w-0 flex-1 truncate text-[10.5px] text-white/70">{game.title}</span>
                      {selected && <Check size={11} className="shrink-0 text-accent-soft" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-white/[0.06] p-4 text-[10px] text-white/25">
                {t("Add games to your library first.")}
              </p>
            )}
          </div>
        )}

        {kind === "achievements" && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="label mb-0">{t("Pick unlocked achievements")}</div>
              <div className="flex h-7 w-52 items-center gap-1.5 rounded-lg border border-white/[0.07] bg-black/25 px-2">
                <Search size={11} className="text-white/25" />
                <input
                  value={achievementSearch}
                  onChange={(event) => setAchievementSearch(event.target.value)}
                  placeholder={t("Filter achievements…")}
                  className="w-full bg-transparent text-[10px] text-white/70 outline-none placeholder:text-white/20"
                />
              </div>
            </div>
            <div className="grid max-h-[260px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {unlocked.map((achievement) => {
                const selected = (config.achievementIds ?? []).includes(achievement.id);
                return (
                  <button
                    key={achievement.id}
                    onClick={() => toggleAchievement(achievement.id)}
                    className={cx(
                      "flex items-center gap-2 rounded-lg border p-2 text-left transition",
                      selected ? "border-accent/40 bg-accent/10" : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.13]",
                    )}
                  >
                    <AchievementIcon achievement={achievement} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10.5px] text-white/75">{achievement.title}</span>
                      <span className="block truncate text-[8.5px] text-white/25">{achievement.gameTitle}</span>
                    </span>
                    {selected && <Check size={11} className="shrink-0 text-accent-soft" />}
                  </button>
                );
              })}
              {!unlocked.length && (
                <p className="col-span-2 rounded-lg border border-white/[0.06] p-4 text-[10px] text-white/25">
                  {t("No unlocked achievements yet. Scan your emulator folders to add trophies.")}
                </p>
              )}
            </div>
          </div>
        )}

        {kind === "gallery" && (
          <div>
            <div className="label">{t("Images")}</div>
            <div className="space-y-1.5">
              {(config.images ?? []).map((image: any, index: number) => (
                <div key={image.id ?? index} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                  <img src={assetUrl(image.url)} alt="" className="h-9 w-14 rounded object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10.5px] text-white/65">{image.caption || t("Untitled")}</div>
                    <div className="truncate font-mono text-[8.5px] text-white/25">{image.url}</div>
                  </div>
                  <button onClick={() => moveImage(index, -1)} className="text-white/25 hover:text-white"><ChevronUp size={12} /></button>
                  <button onClick={() => moveImage(index, 1)} className="text-white/25 hover:text-white"><ChevronDown size={12} /></button>
                  <button
                    onClick={() => setConfig((current) => ({ ...current, images: current.images.filter((_: any, i: number) => i !== index) }))}
                    className="text-white/25 hover:text-rose-300"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {(config.images ?? []).length === 0 && (
                <p className="rounded-lg border border-dashed border-white/10 p-4 text-center text-[10px] text-white/25">{t("No images yet.")}</p>
              )}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px_auto]">
              <input value={newImageUrl} onChange={(event) => setNewImageUrl(event.target.value)} placeholder={t("https://… or local file path")} className="input-base font-mono text-[10px]" />
              <input value={newImageCaption} onChange={(event) => setNewImageCaption(event.target.value)} placeholder={t("Caption")} className="input-base text-[11px]" />
              <div className="flex gap-1.5">
                <Button variant="secondary" icon={<Plus size={12} />} onClick={addImage}>
                  {t("Add")}
                </Button>
                <Button variant="secondary" icon={<Upload size={12} />} onClick={() => void uploadImage()}>
                  {t("Upload")}
                </Button>
              </div>
            </div>
          </div>
        )}

        {kind === "markdown" && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <div className="label mb-0">{t("Markdown content")}</div>
              <button onClick={() => setPreview((value) => !value)} className="text-[9.5px] text-accent-soft hover:underline">
                {preview ? t("Edit") : t("Preview")}
              </button>
            </div>
            {preview ? (
              <div className="md-body min-h-[200px] rounded-xl border border-white/[0.06] bg-black/20 p-4">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{config.content ?? ""}</ReactMarkdown>
              </div>
            ) : (
              <textarea
                value={config.content ?? ""}
                onChange={(event) => setConfig((current) => ({ ...current, content: event.target.value }))}
                placeholder={"# My corner\n\nTell your story. **Markdown** and tables are supported."}
                className="min-h-[220px] w-full resize-y rounded-xl border border-white/[0.07] bg-black/30 p-4 font-mono text-[11px] leading-relaxed text-white/65 outline-none focus:border-accent/40"
              />
            )}
          </div>
        )}

        {kind === "stats" && (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-[11px] font-medium text-white/70">
              <BarChart3 size={14} className="text-accent-soft" /> {t("Stats are calculated live")}
            </div>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-white/35">
              {t(
                "This widget automatically uses your real totals: hours, games, achievements, perfect games, sessions and top genres. Nothing to configure — it updates as you play.",
              )}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function kindDefaults(kind: ShowcaseKind): Record<string, any> {
  if (kind === "favorites") return { gameIds: [] };
  if (kind === "achievements") return { achievementIds: [] };
  if (kind === "gallery") return { images: [] };
  if (kind === "markdown") return { content: "## Welcome\n\nThis is **your** corner of Aether." };
  if (kind === "stats") return { layout: "wide" };
  return {};
}
