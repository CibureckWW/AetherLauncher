import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarDays,
  Clock3,
  Crown,
  Gamepad2,
  GripVertical,
  Headphones,
  Image as ImageIcon,
  LayoutGrid,
  Pencil,
  PencilRuler,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Wand2,
} from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { Button } from "../components/ui/Button";
import { EmptyState, PageHeader } from "../components/ui/PageHeader";
import { ProgressBar, ProgressRing } from "../components/ui/ProgressBar";
import { ShowcaseView } from "../components/profile/ShowcaseView";
import { ShowcaseBuilder } from "../components/profile/ShowcaseBuilder";
import { ProfileEditor } from "../components/profile/ProfileEditor";
import { ProfileMusic } from "../components/profile/ProfileMusic";
import { AvatarFrame } from "../components/profile/AvatarFrame";
import { CoverImage } from "../components/profile/CoverImage";
import { AchievementIcon } from "../components/ui/AchievementIcon";
import {
  completionPercent,
  cx,
  formatDate,
  formatHours,
  timeAgo,
} from "../lib/format";
import type { Profile, Showcase, ShowcaseKind } from "../lib/types";

const kindLabels: Record<string, string> = {
  favorites: "Favorite games",
  achievements: "Rare achievements",
  gallery: "Screenshots & art",
  markdown: "Markdown notes",
  stats: "Gamer stats",
};

const kindIcons: Record<string, any> = {
  favorites: Gamepad2,
  achievements: Trophy,
  gallery: ImageIcon,
  markdown: Pencil,
  stats: BarChart3,
};

export function ProfilePage() {
  const profile = useAppStore((state) => state.profile);
  const showcases = useAppStore((state) => state.showcases);
  const stats = useAppStore((state) => state.stats);
  const auth = useAppStore((state) => state.auth);
  const games = useAppStore((state) => state.games);
  const activeSession = useAppStore((state) => state.activeSession);
  const refreshShowcases = useAppStore((state) => state.refreshShowcases);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useNavigate();
  const { t } = useI18n();
  const [editMode, setEditMode] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingShowcase, setEditingShowcase] = useState<Showcase | null>(null);
  const [newKind, setNewKind] = useState<ShowcaseKind>("favorites");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  // XP is permanent and cumulative; deleting a game never reduces the level.
  const level = stats?.level ?? 1;
  const levelProgress = stats?.levelProgressPercent ?? 0;
  const levelTooltip = t("Level {n} • {p}/100 XP", { n: level, p: levelProgress });

  const completion = stats?.achievementsTotal
    ? Math.round(((stats.achievementsUnlocked ?? 0) / stats.achievementsTotal) * 100)
    : 0;

  useEffect(() => {
    if (!editMode) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditMode(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [editMode]);

  if (!profile) {
    return (
      <div className="grid h-[60vh] place-items-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  const hasBackground = Boolean(profile.backgroundUrl);
  const backgroundKind = profile.backgroundKind === "video" ? "video" : "image";

  async function copyProfile() {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ profile, showcases, stats }, null, 2));
      pushToast({ kind: "success", title: t("Profile JSON copied"), message: t("Share or back up your layout.") });
    } catch {
      pushToast({ kind: "error", title: t("Clipboard unavailable") });
    }
  }

  function openNewShowcase() {
    setEditingShowcase(null);
    setNewKind("favorites");
    setBuilderOpen(true);
  }

  function openEditShowcase(showcase: Showcase) {
    setEditingShowcase(showcase);
    setBuilderOpen(true);
  }

  async function removeShowcase(showcase: Showcase) {
    if (!window.confirm(t("Delete “{title}”?", { title: showcase.title }))) return;
    try {
      await api.deleteShowcase(showcase.id);
      await refreshShowcases();
      pushToast({ kind: "info", title: t("Showcase removed"), message: showcase.title });
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not delete showcase"), message: String(error) });
    }
  }

  async function moveShowcase(id: string, direction: -1 | 1) {
    const ordered = [...showcases].sort((a, b) => a.position - b.position);
    const index = ordered.findIndex((entry) => entry.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    try {
      await api.reorderShowcases(ordered.map((entry) => entry.id));
      await refreshShowcases();
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not reorder"), message: String(error) });
    }
  }

  async function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const ordered = [...showcases].sort((a, b) => a.position - b.position).filter((entry) => entry.id !== dragId);
    const targetIndex = ordered.findIndex((entry) => entry.id === targetId);
    const dragged = showcases.find((entry) => entry.id === dragId);
    if (!dragged || targetIndex < 0) return;
    ordered.splice(targetIndex, 0, dragged);
    try {
      await api.reorderShowcases(ordered.map((entry) => entry.id));
      await refreshShowcases();
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not reorder"), message: String(error) });
    } finally {
      setDragId(null);
      setOverId(null);
    }
  }

  return (
    <div
      className="profile-surface relative space-y-6"
      style={
        {
          "--glass-opacity": profile.glassOpacity,
          "--glass-blur": `${profile.glassBlur}px`,
        } as React.CSSProperties
      }
    >
      {profile.customCss && <style>{profile.customCss}</style>}

      {hasBackground && (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          {/* The "Backdrop blur" slider must actually blur the profile artwork
              itself; scaling the layer keeps the blur from exposing sharp edges. */}
          <div
            className="absolute inset-0"
            style={
              profile.glassBlur > 0
                ? {
                    filter: `blur(${profile.glassBlur}px)`,
                    transform: `scale(${1 + profile.glassBlur / 160})`,
                  }
                : undefined
            }
          >
            {backgroundKind === "video" ? (
              <video
                src={assetUrl(profile.backgroundUrl)}
                autoPlay
                muted
                loop
                playsInline
                className="h-full w-full object-cover opacity-45"
              />
            ) : (
              <img src={assetUrl(profile.backgroundUrl)} alt="" className="h-full w-full object-cover opacity-45" />
            )}
          </div>
          {/* Keep the artwork readable but let it actually show through; the old
              20% image under an 85% black gradient was effectively invisible. */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#05050a]/55 via-[#05050a]/72 to-[#05050a]/92" />
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08]">
        <div className="relative h-[240px]">
          {/* The artwork fades into the real profile background (a mask, not a
              dark overlay), so the transition stays soft without shading the
              page. The layer runs past the 240px strip and fades out around the
              lower edge of the avatar frame, so the avatar no longer hangs
              below the artwork. Only the banner itself is dimmed, using its
              own slider. */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[360px]"
            style={{
              maskImage: "linear-gradient(to bottom, #000 0%, #000 76%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 76%, transparent 100%)",
            }}
          >
            {profile.bannerUrl ? (
              <CoverImage src={profile.bannerUrl} crop={profile.bannerCrop} />
            ) : (
              <div className="h-full w-full bg-aurora" />
            )}
            <div
              className="absolute inset-0"
              style={{ backgroundColor: `rgba(4,4,10,${profile.bannerDim ?? 0.3})` }}
            />
          </div>

          <div className="absolute inset-x-0 top-0 flex items-start justify-between p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip border-emerald-400/25 bg-black/35 text-emerald-300/90 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {t("Online")}
              </span>
              {activeSession && (
                <span className="chip border-accent/30 bg-black/35 text-accent-soft backdrop-blur">
                  <Gamepad2 size={10} /> {t("Playing {title}", { title: activeSession.title })}
                </span>
              )}
              <span
                className="chip border-white/10 bg-black/30 text-white/50 backdrop-blur"
                title={levelTooltip}
              >
                <Sparkles size={10} /> {t("Level {n}", { n: level })} · {levelProgress}/100 XP
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="secondary" size="sm" icon={<Share2 size={13} />} onClick={() => void copyProfile()} className="border-white/10 bg-black/35 backdrop-blur hover:bg-black/55">
                {t("Share")}
              </Button>
              <Button variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => setEditorOpen(true)} className="border-white/10 bg-black/35 backdrop-blur hover:bg-black/55">
                {t("Edit profile")}
              </Button>
              <Button
                variant={editMode ? "primary" : "secondary"}
                size="sm"
                icon={<PencilRuler size={13} />}
                onClick={() => setEditMode((value) => !value)}
                className={cx(!editMode && "border-white/10 bg-black/35 backdrop-blur hover:bg-black/55")}
              >
                {editMode ? t("Done editing") : t("Customize layout")}
              </Button>
            </div>
          </div>

        </div>

        <div className="relative px-6 pb-6">
          <div className="flex flex-wrap items-end gap-5">
            <div className="-mt-14">
              <AvatarFrame profile={profile} size={124} showBadge />
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="profile-name font-display text-[34px] font-semibold leading-none tracking-[-0.03em] text-white">
                  {profile.displayName}
                </h1>
                <span className="rounded-full border border-accent/30 bg-accent/15 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-accent-soft">
                  {profile.title || t("Aether member")}
                </span>
              </div>
              <p className="mt-2 text-[11.5px] text-white/75 [text-shadow:0_1px_10px_rgba(0,0,0,0.55)]">{profile.status || t("No status set.")}</p>
            </div>
            {profile.musicUrl && (
              <div className="hidden shrink-0 pb-1 md:block">
                <ProfileMusic profile={profile} compact />
              </div>
            )}
            <div className="hidden shrink-0 items-center gap-3 pb-1 md:flex" title={levelTooltip}>
              <ProgressRing value={levelProgress} size={54} stroke={3.5}>
                <span className="text-[10px] font-bold text-white">{level}</span>
              </ProgressRing>
              <div className="text-[9px] uppercase tracking-[0.14em] text-white/25">
                {t("Aether level")}
                <div className="mt-0.5 text-[9px] normal-case tracking-normal text-white/15">
                  {levelProgress}/100 XP
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 max-w-3xl text-[12.5px] leading-relaxed text-white/65 [text-shadow:0_1px_10px_rgba(0,0,0,0.5)]">{profile.bio}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-white/30">
            <span className="flex items-center gap-1.5"><CalendarDays size={11} /> {auth?.account?.createdAt ? t("Member since {date}", { date: formatDate(auth.account.createdAt) }) : t("Local profile")}</span>
            <span className="flex items-center gap-1.5"><Clock3 size={11} /> {t("{hours} played", { hours: formatHours(stats?.totalPlaySeconds ?? 0) })}</span>
            <span className="flex items-center gap-1.5"><Trophy size={11} /> {t("{n} achievements", { n: stats?.achievementsUnlocked ?? 0 })}</span>
            <span className="flex items-center gap-1.5"><Crown size={11} /> {t("{n} perfect games", { n: stats?.perfectGames ?? 0 })}</span>
            <span className="hidden items-center gap-1.5 sm:flex"><Sparkles size={11} /> {t("All customization unlocked")}</span>
          </div>

          {profile.musicUrl && (
            <div className="mt-4 md:hidden">
              <ProfileMusic profile={profile} />
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Games", value: String(stats?.gamesCount ?? 0), icon: Gamepad2 },
          { label: "Hours", value: formatHours(stats?.totalPlaySeconds ?? 0), icon: Clock3 },
          { label: "Achievements", value: `${stats?.achievementsUnlocked ?? 0}`, icon: Trophy },
          { label: "Completion", value: `${completion}%`, icon: Sparkles },
          { label: "Perfect", value: String(stats?.perfectGames ?? 0), icon: Crown },
          { label: "Sessions", value: String(stats?.sessionsCount ?? 0), icon: LayoutGrid },
        ].map((entry) => (
          <div key={entry.label} className="glass flex items-center gap-3 rounded-xl p-3.5">
            <div className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-accent-soft">
              <entry.icon size={14} />
            </div>
            <div>
              <div className="font-display text-[16px] font-semibold text-white">{entry.value}</div>
              <div className="text-[8.5px] uppercase tracking-[0.12em] text-white/25">{t(entry.label)}</div>
            </div>
          </div>
        ))}
      </section>

      <section>
        <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="section-title">{t("Showcases")}</h2>
            <p className="mt-0.5 text-[11.5px] text-white/35">
              {editMode ? t("Drag widgets to reorder · add as many as you want") : t("Your profile, exactly how you want it. No limits.")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {editMode && (
              <Button variant="secondary" size="sm" icon={<Plus size={13} />} onClick={openNewShowcase}>
                {t("Add widget")}
              </Button>
            )}
            <Button variant={editMode ? "primary" : "secondary"} size="sm" icon={<PencilRuler size={13} />} onClick={() => setEditMode((value) => !value)}>
              {editMode ? t("Done") : t("Edit layout")}
            </Button>
          </div>
        </div>

        {showcases.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid size={23} />}
            title={t("Build your first showcase")}
            description={t("Start with favorite games or a trophy cabinet, then add screenshots, Markdown and live stats. Everything is free and unlimited.")}
            action={
              <Button variant="primary" icon={<Plus size={14} />} onClick={openNewShowcase}>
                {t("Add a showcase")}
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {showcases.map((showcase) => {
              const KindIcon = kindIcons[showcase.kind] ?? LayoutGrid;
              return (
                <motion.div
                  key={showcase.id}
                  layout
                  draggable={editMode}
                  onDragStart={() => setDragId(showcase.id)}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  onDragOver={(event) => {
                    if (!editMode) return;
                    event.preventDefault();
                    setOverId(showcase.id);
                  }}
                  onDragLeave={() => setOverId((current) => (current === showcase.id ? null : current))}
                  onDrop={(event) => {
                    event.preventDefault();
                    void handleDrop(showcase.id);
                  }}
                  className={cx(
                    "glass relative rounded-2xl p-5 transition-all",
                    editMode && "border-dashed border-accent/25",
                    dragId === showcase.id && "opacity-45",
                    overId === showcase.id && dragId !== showcase.id && "border-accent/60 shadow-glow-sm",
                  )}
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {editMode && <GripVertical size={15} className="cursor-grab text-white/30 active:cursor-grabbing" />}
                      <div className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-accent-soft">
                        <KindIcon size={13} />
                      </div>
                      <div>
                        <h3 className="font-display text-[15px] font-semibold tracking-tight text-white">{showcase.title}</h3>
                        <div className="text-[8.5px] uppercase tracking-[0.14em] text-white/25">{t(kindLabels[showcase.kind] ?? showcase.kind)}</div>
                      </div>
                    </div>
                    {editMode && (
                      <div className="flex items-center gap-1">
                        <button onClick={() => void moveShowcase(showcase.id, -1)} className="icon-btn h-7 w-7"><ArrowUp size={12} /></button>
                        <button onClick={() => void moveShowcase(showcase.id, 1)} className="icon-btn h-7 w-7"><ArrowDown size={12} /></button>
                        <button onClick={() => openEditShowcase(showcase)} className="icon-btn h-7 w-7"><Pencil size={12} /></button>
                        <button onClick={() => void removeShowcase(showcase)} className="icon-btn h-7 w-7 hover:border-rose-400/20 hover:bg-rose-500/10 hover:text-rose-300"><Trash2 size={12} /></button>
                      </div>
                    )}
                  </div>
                  <ShowcaseView showcase={showcase} />
                </motion.div>
              );
            })}

            {editMode && (
              <button
                onClick={openNewShowcase}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 py-8 text-[11px] text-white/30 transition hover:border-accent/40 hover:bg-accent/[0.04] hover:text-accent-soft"
              >
                <Plus size={16} /> {t("Add another showcase")}
              </button>
            )}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] text-white/25">
        <span className="flex items-center gap-2">
          <Headphones size={11} /> {t("Everything on this page is free forever. No profile boosts, no paid frames, no locked showcases.")}
        </span>
        <button onClick={() => navigate("/settings")} className="text-accent-soft hover:underline">{t("Profile & data settings")}</button>
      </div>

      <ProfileEditor open={editorOpen} onClose={() => setEditorOpen(false)} />
      <ShowcaseBuilder
        open={builderOpen}
        onClose={() => {
          setBuilderOpen(false);
          setEditingShowcase(null);
        }}
        showcase={editingShowcase}
        defaultKind={newKind}
      />
    </div>
  );
}
