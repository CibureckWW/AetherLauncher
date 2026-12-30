import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Clock3, Gamepad2, Sparkles, Trophy } from "lucide-react";
import { assetUrl } from "../../lib/api";
import { useAppStore } from "../../store/useAppStore";
import { useI18n } from "../../i18n/useI18n";
import { completionPercent, formatHours, timeAgo } from "../../lib/format";
import { xpForRarity } from "../../lib/xp";
import { AchievementIcon } from "../ui/AchievementIcon";
import { ProgressBar } from "../ui/ProgressBar";
import { Modal } from "../ui/Modal";
import type { Showcase, Stats } from "../../lib/types";

export interface ShowcaseContext {
  games: any[];
  achievements: any[];
  stats: Stats | null;
}

export function ShowcaseView({ showcase, context }: { showcase: Showcase; context?: ShowcaseContext }) {
  const { t } = useI18n();
  const storeGames = useAppStore((state) => state.games);
  const storeAchievements = useAppStore((state) => state.globalAchievements);
  const storeStats = useAppStore((state) => state.stats);
  const games = context?.games ?? storeGames;
  const globalAchievements = context?.achievements ?? storeAchievements;
  const stats = context?.stats ?? storeStats;
  const navigate = useNavigate();
  const [lightbox, setLightbox] = useState<{ url: string; caption?: string } | null>(null);

  if (showcase.kind === "favorites") {
    const selected = (showcase.config.gameIds ?? [])
      .map((id: string) => games.find((game) => (game.id ?? game.gameId) === id))
      .filter(Boolean);
    if (!selected.length) return <ShowcaseEmpty label={t("Pick a few favorites in the showcase editor.")} />;
    return (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {selected.map((game: any) => {
            const cardClass =
              "group relative overflow-hidden rounded-xl border border-white/[0.07] bg-ink-800 text-left transition hover:border-accent/30";
            const cardId = game.id ?? game.gameId;
            const content = (
              <>
                <img
                  src={assetUrl(game.coverUrl)}
                  alt={game.title}
                  className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-2.5">
                  <div className="truncate text-[11px] font-semibold text-white">{game.title}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-[8.5px] text-white/40">
                    <span className="flex items-center gap-0.5"><Clock3 size={8} /> {formatHours(game.totalPlaySeconds)}</span>
                    <span className="flex items-center gap-0.5"><Trophy size={8} /> {completionPercent(game)}%</span>
                  </div>
                </div>
              </>
            );
            return context ? (
              <div key={cardId} className={cardClass}>{content}</div>
            ) : (
              <button key={cardId} onClick={() => navigate(`/game/${cardId}`)} className={cardClass}>
                {content}
              </button>
            );
          })}
        </div>
      </>
    );
  }

  if (showcase.kind === "achievements") {
    const selected = (showcase.config.achievementIds ?? [])
      .map((id: string) =>
        globalAchievements.find((achievement) => achievement.id === id || achievement.achievementId === id),
      )
      .filter(Boolean);
    if (!selected.length) return <ShowcaseEmpty label={t("Choose unlocked achievements to show off.")} />;
    return (
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {selected.map((achievement: any) => (
          <div key={achievement.id ?? achievement.achievementId} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex items-start gap-2.5">
              <AchievementIcon achievement={achievement} size="md" />
              <div className="min-w-0">
                <div className="truncate text-[11.5px] font-semibold text-white/85">{achievement.title}</div>
                <div className="truncate text-[9px] text-white/30">{achievement.gameTitle}</div>
              </div>
            </div>
            <p className="mt-2 line-clamp-2 text-[9.5px] leading-relaxed text-white/30">{achievement.description}</p>
            <div className="mt-2 flex items-center justify-between text-[8.5px]">
              <span className={achievement.rarity < 5 ? "text-pink-300" : achievement.rarity < 10 ? "text-amber-300" : "text-white/35"}>
                {t("{n}% rarity", { n: achievement.rarity.toFixed(1) })}
              </span>
              <span className="flex items-center gap-0.5 font-semibold text-accent-soft">
                <Sparkles size={8} /> +{xpForRarity(achievement.rarity)} XP
              </span>
              <span className="text-white/20">{achievement.unlockedAt ? timeAgo(achievement.unlockedAt) : t("Locked")}</span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (showcase.kind === "gallery") {
    const images = ((showcase.config.images ?? []) as { id: string; url: string; caption?: string }[]).filter(
      (image) => Boolean(image.url),
    );
    if (!images.length) return <ShowcaseEmpty label={t("Add screenshots, GIFs or artwork in the showcase editor.")} />;
    return (
      <>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image, index) => (
            <button
              key={image.id ?? index}
              onClick={() => setLightbox({ url: image.url, caption: image.caption })}
              className="group relative overflow-hidden rounded-xl border border-white/[0.06] bg-ink-800"
            >
              <img
                src={assetUrl(image.url)}
                alt={image.caption ?? ""}
                className="h-36 w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-70 transition group-hover:opacity-100" />
              {image.caption && (
                <div className="absolute inset-x-0 bottom-0 truncate p-2.5 text-left text-[9.5px] text-white/70">{image.caption}</div>
              )}
            </button>
          ))}
        </div>
        <Modal open={Boolean(lightbox)} onClose={() => setLightbox(null)} title={lightbox?.caption ?? t("Artwork")} size="xl">
          {lightbox && <img src={assetUrl(lightbox.url)} alt="" className="max-h-[70vh] w-full rounded-xl object-contain" />}
        </Modal>
      </>
    );
  }

  if (showcase.kind === "markdown") {
    const content = showcase.config.content ?? "";
    if (!content.trim()) return <ShowcaseEmpty label={t("Write something in the Markdown editor.")} />;
    return (
      <div className="md-body max-w-none">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>
    );
  }

  if (showcase.kind === "stats") {
    const totalHours = Math.round((stats?.totalPlaySeconds ?? 0) / 3600);
    const completion = stats?.achievementsTotal ? Math.round(((stats.achievementsUnlocked ?? 0) / stats.achievementsTotal) * 100) : 0;
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: t("Aether level"), value: `${stats?.level ?? 1}`, sub: `${stats?.levelProgressPercent ?? 0}/100 XP`, icon: Sparkles },
          { label: t("Hours played"), value: `${totalHours}`, sub: t("across every world"), icon: Clock3 },
          { label: t("Games"), value: `${stats?.gamesCount ?? 0}`, sub: t("{n} favorites", { n: stats?.favoritesCount ?? 0 }), icon: Gamepad2 },
          { label: t("Achievements"), value: `${stats?.achievementsUnlocked ?? 0}`, sub: t("{n}% completion", { n: completion }), icon: Trophy },
          { label: t("Perfect games"), value: `${stats?.perfectGames ?? 0}`, sub: t("{n} sessions", { n: stats?.sessionsCount ?? 0 }), icon: Trophy },
        ].map((entry) => (
          <div key={entry.label} className="rounded-xl border border-white/[0.06] bg-gradient-to-br from-white/[0.04] to-transparent p-4">
            <entry.icon size={14} className="text-accent-soft" />
            <div className="mt-3 font-display text-[26px] font-semibold leading-none text-white">{entry.value}</div>
            <div className="mt-1 text-[9.5px] uppercase tracking-[0.12em] text-white/35">{entry.label}</div>
            <div className="mt-0.5 text-[9px] text-white/20">{entry.sub}</div>
          </div>
        ))}
        {(stats?.topGenres?.length ?? 0) > 0 && (
          <div className="sm:col-span-2 lg:col-span-5">
            <div className="mb-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">{t("Top genres")}</div>
            <div className="space-y-2">
              {stats!.topGenres.slice(0, 5).map((genre) => (
                <div key={genre.genre} className="flex items-center gap-3">
                  <span title={genre.genre} className="w-36 shrink-0 truncate text-[10px] text-white/45">{genre.genre}</span>
                  <ProgressBar value={(genre.count / Math.max(...stats!.topGenres.map((entry) => entry.count))) * 100} height="h-1.5" className="flex-1" />
                  <span className="w-5 text-right text-[9px] text-white/25">{genre.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return <ShowcaseEmpty label={t("Unknown showcase type.")} />;
}

function ShowcaseEmpty({ label }: { label: string }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-white/10 py-10 text-center">
      <p className="text-[11px] text-white/25">{label}</p>
    </div>
  );
}
