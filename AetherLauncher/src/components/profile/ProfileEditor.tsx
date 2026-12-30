import { useEffect, useRef, useState } from "react";
import {
  Check,
  Code2,
  Crop,
  Image as ImageIcon,
  Music2,
  Palette,
  Pause,
  Play,
  Sparkles,
  Upload,
  UserRound,
} from "lucide-react";
import { api, assetUrl, pickFile } from "../../lib/api";
import { applyMusicPrefs, getMusicPrefs } from "../../lib/musicPrefs";
import { useAppStore } from "../../store/useAppStore";
import { useI18n } from "../../i18n/useI18n";
import { cx, hexToRgbTriplet } from "../../lib/format";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { AvatarFrame } from "./AvatarFrame";
import { CoverImage } from "./CoverImage";
import { ImageCropper } from "./ImageCropper";
import type { ImageCrop } from "../../lib/crop";
import type { Profile } from "../../lib/types";

const tabs = [
  { id: "identity", label: "Identity", icon: UserRound },
  { id: "appearance", label: "Theme", icon: Palette },
  { id: "frame", label: "Avatar frame", icon: Sparkles },
  { id: "music", label: "Music", icon: Music2 },
  { id: "css", label: "Custom CSS", icon: Code2 },
] as const;

type Tab = (typeof tabs)[number]["id"];

const accents = ["#8b5cf6", "#22d3ee", "#f472b6", "#34d399", "#fb923c", "#60a5fa", "#facc15"];
const frames = [
  { id: "aurora", label: "Aurora", hint: "Animated conic gradient" },
  { id: "neon", label: "Neon", hint: "Soft colored glow" },
  { id: "dual", label: "Dual", hint: "Double border ring" },
  { id: "none", label: "Minimal", hint: "Clean border" },
];

export function ProfileEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profile = useAppStore((state) => state.profile);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const pushToast = useAppStore((state) => state.pushToast);
  const { t } = useI18n();
  const [draft, setDraft] = useState<Profile | null>(profile);
  const [tab, setTab] = useState<Tab>("identity");
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [cropTarget, setCropTarget] = useState<{ field: "avatarUrl" | "bannerUrl"; src: string } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (open && profile) {
      // Older builds stored a background URL while leaving the kind at the
      // removed "gradient" value. Normalise the draft from the file extension
      // so old profiles keep rendering their artwork.
      const backgroundKind = !profile.backgroundUrl.trim()
        ? "image"
        : /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(profile.backgroundUrl)
          ? "video"
          : "image";
      setDraft({ ...profile, backgroundKind });
      setTab("identity");
      setPlaying(false);
      setCropTarget(null);
    }
  }, [open, profile]);

  if (!profile || !draft) return null;

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  }

  async function uploadImage(field: "avatarUrl" | "bannerUrl" | "backgroundUrl", kind: "image" | "video" = "image") {
    const path = await pickFile(
      kind === "video"
        ? [
            { name: t("Video"), extensions: ["mp4", "webm", "mov"] },
            { name: t("All files"), extensions: ["*"] },
          ]
        : [
            { name: t("Images"), extensions: ["png", "jpg", "jpeg", "webp", "gif", "avif", "svg"] },
            { name: t("All files"), extensions: ["*"] },
          ],
      t("Choose a file"),
    );
    if (!path) return;
    update(field, path);
    // Picking a background file must also select the matching background
    // kind, otherwise a video can stay marked as an image (or vice versa).
    if (field === "backgroundUrl") {
      update("backgroundKind", kind);
    } else {
      // New artwork starts from the full image, then the framing dialog opens
      // so the visible part is picked on purpose instead of by accident.
      update(field === "avatarUrl" ? "avatarCrop" : "bannerCrop", { x: 0, y: 0, zoom: 1 });
      setCropTarget({ field, src: path });
    }
  }

  async function save() {
    setSaving(true);
    try {
      const updated = await api.updateProfile(draft!);
      await refreshAll();
      document.documentElement.style.setProperty("--accent", hexToRgbTriplet(updated.accent));
      pushToast({ kind: "success", title: t("Profile updated"), message: t("Every change is live. Nothing is locked behind a paywall.") });
      onClose();
    } catch (error) {
      pushToast({ kind: "error", title: t("Could not save profile"), message: String(error) });
    } finally {
      setSaving(false);
    }
  }

  function toggleMusic() {
    if (!draft?.musicUrl) return;
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
      audioRef.current.onended = () => setPlaying(false);
      applyMusicPrefs(audioRef.current, getMusicPrefs());
    }
    applyMusicPrefs(audioRef.current, getMusicPrefs());
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      const src = assetUrl(draft.musicUrl);
      if (audioRef.current.dataset.track !== src) {
        audioRef.current.dataset.track = src;
        audioRef.current.src = src;
      }
      void audioRef.current.play().then(() => setPlaying(true)).catch(() => {
        pushToast({ kind: "error", title: t("Could not play track"), message: t("Check the URL or try a local MP3 file.") });
      });
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        // While the framing dialog is open, Escape must close only that dialog.
        if (!cropTarget) onClose();
      }}
      title={t("Customize your profile")}
      subtitle={t("Everything is free: animated avatars, video backgrounds, custom frames, music and raw CSS.")}
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button variant="primary" loading={saving} icon={<Check size={14} />} onClick={() => void save()}>
            {t("Save profile")}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[190px_1fr]">
        <div className="space-y-1">
          {tabs.map((entry) => {
            const Icon = entry.icon;
            return (
              <button
                key={entry.id}
                onClick={() => setTab(entry.id)}
                className={cx(
                  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[11.5px] transition",
                  tab === entry.id ? "bg-accent/15 text-white" : "text-white/40 hover:bg-white/[0.04] hover:text-white/75",
                )}
              >
                <Icon size={14} className={tab === entry.id ? "text-accent-soft" : ""} />
                {t(entry.label)}
              </button>
            );
          })}
          <div className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">{t("Preview")}</div>
            <div className="relative mt-2 overflow-hidden rounded-lg border border-white/[0.07]">
              {draft.bannerUrl ? (
                <div className="h-16 w-full">
                  <CoverImage src={draft.bannerUrl} crop={draft.bannerCrop} />
                </div>
              ) : (
                <div className="h-16 w-full bg-aurora" />
              )}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-t from-black/70 to-transparent" />
              {/* Mini profile row: the avatar sits inside the card instead of
                  being clipped by the preview border. */}
              <div className="relative h-11 bg-[#0a0a12]">
                <div className="absolute -top-5 left-2">
                  <AvatarFrame profile={draft} size={42} />
                </div>
              </div>
            </div>
            <div className="mt-1 truncate text-[11px] font-semibold text-white/80">{draft.displayName || t("Player")}</div>
            <div className="truncate text-[9px] text-white/30">{draft.title}</div>
          </div>
        </div>

        <div className="min-h-[420px]">
          {tab === "identity" && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("Display name")}>
                  <input value={draft.displayName} onChange={(event) => update("displayName", event.target.value)} className="input-base" />
                </Field>
                <Field label={t("Profile title / badge")}>
                  <input value={draft.title} onChange={(event) => update("title", event.target.value)} className="input-base" placeholder={t("Night City Legend")} />
                </Field>
              </div>
              <Field label={t("Status")}>
                <input value={draft.status} onChange={(event) => update("status", event.target.value)} className="input-base" placeholder={t("Building the perfect showcase ✦")} />
              </Field>
              <Field label={t("Bio")}>
                <textarea
                  value={draft.bio}
                  onChange={(event) => update("bio", event.target.value)}
                  className="min-h-[90px] w-full resize-y rounded-xl border border-white/[0.07] bg-black/30 p-3 text-[12px] leading-relaxed text-white/65 outline-none focus:border-accent/40"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <MediaField
                  label={t("Avatar (static or GIF)")}
                  value={draft.avatarUrl}
                  crop={draft.avatarCrop}
                  onAdjust={() => draft.avatarUrl.trim() && setCropTarget({ field: "avatarUrl", src: draft.avatarUrl })}
                  onUrl={(value) => update("avatarUrl", value)}
                  onUpload={() => void uploadImage("avatarUrl")}
                />
                <MediaField
                  label={t("Banner")}
                  value={draft.bannerUrl}
                  crop={draft.bannerCrop}
                  onAdjust={() => draft.bannerUrl.trim() && setCropTarget({ field: "bannerUrl", src: draft.bannerUrl })}
                  onUrl={(value) => update("bannerUrl", value)}
                  onUpload={() => void uploadImage("bannerUrl")}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
                <MediaField
                  label={t("Profile background")}
                  value={draft.backgroundUrl}
                  onUrl={(value) => {
                    update("backgroundUrl", value);
                    if (value.trim()) {
                      update("backgroundKind", /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(value) ? "video" : "image");
                    }
                  }}
                  onUpload={() => void uploadImage("backgroundUrl", draft.backgroundKind === "video" ? "video" : "image")}
                />
                <Field label={t("Background type")}>
                  <select
                    value={draft.backgroundKind}
                    onChange={(event) => update("backgroundKind", event.target.value)}
                    className="input-base"
                  >
                    <option value="image" className="bg-[#0c0c16]">{t("Image")}</option>
                    <option value="video" className="bg-[#0c0c16]">{t("Video")}</option>
                  </select>
                </Field>
              </div>
            </div>
          )}

          {tab === "appearance" && (
            <div className="space-y-5">
              <Field label={t("Accent color")}>
                <div className="flex flex-wrap items-center gap-2">
                  {accents.map((color) => (
                    <button
                      key={color}
                      onClick={() => update("accent", color)}
                      className={cx(
                        "grid h-8 w-8 place-items-center rounded-lg border-2 transition",
                        draft.accent === color ? "border-white" : "border-transparent hover:scale-110",
                      )}
                      style={{ backgroundColor: color }}
                    >
                      {draft.accent === color && <Check size={13} className="text-white drop-shadow" />}
                    </button>
                  ))}
                  <input type="color" value={draft.accent} onChange={(event) => update("accent", event.target.value)} className="h-8 w-10 rounded-lg" />
                  <span className="font-mono text-[10px] text-white/30">{draft.accent}</span>
                </div>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex justify-between text-[10px]">
                    <span className="label mb-0">{t("Glass opacity")}</span>
                    <span className="text-white/40">{Math.round(draft.glassOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={95}
                    value={Math.round(draft.glassOpacity * 100)}
                    onChange={(event) => update("glassOpacity", Number(event.target.value) / 100)}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex justify-between text-[10px]">
                    <span className="label mb-0">{t("Backdrop blur")}</span>
                    <span className="text-white/40">{draft.glassBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={draft.glassBlur}
                    onChange={(event) => update("glassBlur", Number(event.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-[10px]">
                  <span className="label mb-0">{t("Banner dim")}</span>
                  <span className="text-white/40">{Math.round((draft.bannerDim ?? 0) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={Math.round((draft.bannerDim ?? 0) * 100)}
                  onChange={(event) => update("bannerDim", Number(event.target.value) / 100)}
                  className="w-full"
                />
                <div className="mt-1.5 text-[9.5px] text-white/25">{t("Only the banner artwork is dimmed. Status and bio always stay clear.")}</div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="text-[11px] font-medium text-white/65">{t("Live theme preview")}</div>
                <div
                  className="mt-3 rounded-xl border border-white/10 p-4"
                  style={{
                    backgroundColor: `rgba(12,12,22,${draft.glassOpacity})`,
                    backdropFilter: `blur(${draft.glassBlur}px)`,
                  }}
                >
                  <div className="font-display text-[18px] font-semibold" style={{ color: draft.accent }}>
                    {draft.displayName}
                  </div>
                  <div className="text-[10px] text-white/40">{draft.status}</div>
                </div>
              </div>
            </div>
          )}

          {tab === "frame" && (
            <div className="space-y-5">
              <div className="flex items-center gap-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                <AvatarFrame profile={draft} size={92} />
                <div>
                  <div className="font-display text-lg font-semibold text-white">{draft.displayName}</div>
                  <div className="text-[10px] text-white/35">{draft.title}</div>
                  <div className="mt-1 text-[9px] text-white/25">{t("Live frame preview · pulse ×{n}", { n: draft.pulseSpeed.toFixed(1) })}</div>
                </div>
              </div>
              <div>
                <div className="label">{t("Frame style")}</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {frames.map((frame) => (
                    <button
                      key={frame.id}
                      onClick={() => update("frameStyle", frame.id)}
                      className={cx(
                        "rounded-xl border p-3 text-left transition",
                        draft.frameStyle === frame.id
                          ? "border-accent/40 bg-accent/[0.08]"
                          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.13]",
                      )}
                    >
                      <div className="text-[11px] font-medium text-white/75">{t(frame.label)}</div>
                      <div className="mt-0.5 text-[9px] text-white/25">{t(frame.hint)}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("Glow color")}>
                  <div className="flex items-center gap-2">
                    <input type="color" value={draft.frameColor} onChange={(event) => update("frameColor", event.target.value)} className="h-9 w-12 rounded-lg" />
                    <span className="font-mono text-[10px] text-white/30">{draft.frameColor}</span>
                  </div>
                </Field>
                <div>
                  <div className="mb-1.5 flex justify-between text-[10px]">
                    <span className="label mb-0">{t("Pulse speed")}</span>
                    <span className="text-white/40">×{draft.pulseSpeed.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={3}
                    step={0.1}
                    value={draft.pulseSpeed}
                    onChange={(event) => update("pulseSpeed", Number(event.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5 text-[10px] leading-relaxed text-white/30">
                {t("The frame style controls the avatar motion: Aurora spins a gradient halo, Neon pulses a soft glow, Dual counter-rotates two rings and Minimal stays perfectly still.")}
              </div>
            </div>
          )}

          {tab === "music" && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="grid h-12 w-12 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-accent-soft">
                  <Music2 size={20} className={playing ? "animate-pulse" : ""} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-white/80">{draft.musicTitle || t("No track attached")}</div>
                  <div className="truncate text-[9.5px] text-white/30">{draft.musicUrl || t("Add an MP3 URL or pick a local file.")}</div>
                </div>
                <button
                  onClick={toggleMusic}
                  disabled={!draft.musicUrl}
                  className="grid h-9 w-9 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent-soft transition hover:bg-accent/20 disabled:opacity-30"
                >
                  {playing ? <Pause size={13} /> : <Play size={13} fill="currentColor" className="ml-0.5" />}
                </button>
              </div>
              <Field label={t("Track title")}>
                <input value={draft.musicTitle} onChange={(event) => update("musicTitle", event.target.value)} className="input-base" placeholder="Neon Drift — Aether Sessions" />
              </Field>
              <Field label={t("Audio URL")}>
                <div className="flex gap-2">
                  <input value={draft.musicUrl} onChange={(event) => update("musicUrl", event.target.value)} className="input-base flex-1 font-mono text-[10px]" placeholder="https://…/track.mp3" />
                  <Button
                    variant="secondary"
                    icon={<Upload size={13} />}
                    onClick={async () => {
                      const path = await pickFile(
                        [{ name: t("Audio"), extensions: ["mp3", "wav", "ogg", "m4a", "flac"] }],
                        t("Choose a track"),
                      );
                      if (path) update("musicUrl", path);
                    }}
                  >
                    {t("File")}
                  </Button>
                </div>
              </Field>
              <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5 text-[10px] leading-relaxed text-white/30">
                {t("Browsers may block autoplay until you interact with the page. The profile shows a play control; your track starts at the click of a button and keeps playing while you browse your showcase.")}
              </div>
            </div>
          )}

          {tab === "css" && (
            <div className="space-y-4">
              <Field label={t("Pro custom CSS (applies to your profile page)")}>
                <textarea
                  value={draft.customCss}
                  onChange={(event) => update("customCss", event.target.value)}
                  className="min-h-[300px] w-full resize-y rounded-xl border border-white/[0.07] bg-black/40 p-4 font-mono text-[10.5px] leading-relaxed text-emerald-200/70 outline-none focus:border-accent/40"
                  placeholder={`/* Example */\n.profile-name {\n  letter-spacing: -0.04em;\n  text-shadow: 0 0 30px rgba(139,92,246,.55);\n}`}
                />
              </Field>
              <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-3.5 text-[10px] leading-relaxed text-white/35">
                {t("Custom CSS runs only on your local profile page. Aether does not inject it into the launcher UI or other pages. You can break your profile layout — that is part of the freedom. Clear the field to reset.")}
              </div>
            </div>
          )}
        </div>
      </div>

      {cropTarget && (
        <ImageCropper
          open
          src={cropTarget.src}
          kind={cropTarget.field === "avatarUrl" ? "avatar" : "banner"}
          crop={cropTarget.field === "avatarUrl" ? draft.avatarCrop : draft.bannerCrop}
          onCancel={() => setCropTarget(null)}
          onApply={(value) => {
            update(cropTarget.field === "avatarUrl" ? "avatarCrop" : "bannerCrop", value);
            setCropTarget(null);
          }}
        />
      )}
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label">{label}</div>
      {children}
    </div>
  );
}

function MediaField({
  label,
  value,
  crop,
  onUrl,
  onUpload,
  onAdjust,
}: {
  label: string;
  value: string;
  crop?: Partial<ImageCrop> | null;
  onUrl: (value: string) => void;
  onUpload: () => void;
  onAdjust?: () => void;
}) {
  const { t } = useI18n();
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.03]">
          {value ? (
            <CoverImage src={value} crop={crop} />
          ) : (
            <ImageIcon size={14} className="text-white/25" />
          )}
        </div>
        <input value={value} onChange={(event) => onUrl(event.target.value)} className="input-base min-w-0 flex-1 font-mono text-[9.5px]" placeholder={t("https://… or local file path")} />
        <Button
          variant="secondary"
          size="icon"
          onClick={onAdjust}
          disabled={!value.trim() || !onAdjust}
          title={t("Adjust crop")}
          aria-label={t("Adjust crop")}
        >
          <Crop size={13} />
        </Button>
        <Button variant="secondary" size="sm" icon={<Upload size={12} />} onClick={onUpload}>
          {t("Upload")}
        </Button>
      </div>
    </Field>
  );
}


