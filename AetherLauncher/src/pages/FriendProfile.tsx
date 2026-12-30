import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Crown,
  Gamepad2,
  LayoutGrid,
  Loader2,
  RefreshCw,
  Sparkles,
  Star,
  Trophy,
  UserMinus,
  UserPlus,
  WifiOff,
} from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/PageHeader";
import { ProgressRing } from "../components/ui/ProgressBar";
import { ShowcaseView, type ShowcaseContext } from "../components/profile/ShowcaseView";
import { AvatarFrame } from "../components/profile/AvatarFrame";
import { CoverImage } from "../components/profile/CoverImage";
import { ProfileMusic } from "../components/profile/ProfileMusic";
import { AchievementIcon } from "../components/ui/AchievementIcon";
import { cx, formatDate, formatHours, hexToRgbTriplet, timeAgo } from "../lib/format";
import type { RemoteUserBundle, Showcase, Stats } from "../lib/types";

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
  gallery: LayoutGrid,
  markdown: Sparkles,
  stats: LayoutGrid,
};

/**
 * Read-only friend profile. Mirrors the owner profile layout (banner,
 * background artwork, glassmorphism, theme/CSS, animated avatar frame, level,
 * XP, showcases and live status) but never exposes editing controls.
 */
export function FriendProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const auth = useAppStore((state) => state.auth);
  const pushToast = useAppStore((state) => state.pushToast);

  const [bundle, setBundle] = useState<RemoteUserBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!userId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const next = await api.getRemoteUser(userId);
        setBundle(next);
        setError(null);
      } catch (loadError) {
        if (!silent) {
          setBundle(null);
          setError(String(loadError).replace(/^Error:\s*/, ""));
        }
      } finally {
        if (silent) setRefreshing(false);
        else setLoading(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Keep online / last-seen and freshly synced showcases live while open.
  useEffect(() => {
    const timer = window.setInterval(() => void load(true), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const context = useMemo<ShowcaseContext | undefined>(() => {
    if (!bundle) return undefined;
    const games = bundle.games.map((game) => ({
      id: game.gameId,
      gameId: game.gameId,
      title: game.title,
      coverUrl: game.coverUrl,
      totalPlaySeconds: game.totalPlaySeconds,
      achievementTotal: game.achievementTotal,
      achievementUnlocked: game.achievementUnlocked,
      favorite: game.favorite,
    }));
    const achievements = bundle.achievements.map((achievement) => ({
      id: achievement.achievementId,
      achievementId: achievement.achievementId,
      gameId: achievement.gameId,
      title: achievement.title,
      description: achievement.description,
      gameTitle: achievement.gameTitle,
      icon: achievement.icon,
      iconUrl: achievement.iconUrl,
      rarity: achievement.rarity,
      unlocked: true,
      unlockedAt: achievement.unlockedAt,
    }));
    const stats: Stats = {
      gamesCount: bundle.games.length,
      installedCount: 0,
      totalPlaySeconds: bundle.totalPlaySeconds,
      achievementsUnlocked: bundle.achievementUnlocked,
      achievementsTotal: bundle.achievementTotal || bundle.achievementUnlocked,
      perfectGames: 0,
      sessionsCount: 0,
      favoritesCount: bundle.games.filter((game) => game.favorite).length,
      topGenres: [],
      totalXp: bundle.totalXp,
      level: bundle.level,
      levelProgressPercent: Math.max(0, bundle.totalXp % 100),
    };
    return { games, achievements, stats };
  }, [bundle]);

  async function toggleFriend() {
    if (!bundle || friendBusy) return;
    setFriendBusy(true);
    try {
      const username = bundle.user.username;
      if (bundle.user.friend) {
        await api.removeFriend(username);
        setBundle({ ...bundle, user: { ...bundle.user, friend: false } });
        pushToast({ kind: "info", title: t("Удалено из друзей"), message: `@${username}` });
      } else {
        await api.addFriend(username);
        setBundle({ ...bundle, user: { ...bundle.user, friend: true } });
        pushToast({ kind: "success", title: t("Друг добавлен"), message: t("@{username} теперь в вашем списке.", { username }) });
      }
    } catch (toggleError) {
      pushToast({
        kind: "error",
        title: t("Ошибка"),
        message: String(toggleError).replace(/^Error:\s*/, ""),
      });
    } finally {
      setFriendBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="grid h-[60vh] place-items-center text-white/30">
        <Loader2 size={24} className="animate-spin" />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="space-y-5">
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => navigate("/friends")}>
          {t("Назад к друзьям")}
        </Button>
        <EmptyState
          icon={<WifiOff size={22} />}
          title={t("Профиль недоступен")}
          description={error || t("Не удалось загрузить профиль игрока.")}
          action={
            <Button variant="primary" icon={<RefreshCw size={13} />} onClick={() => void load()}>
              {t("Повторить")}
            </Button>
          }
        />
      </div>
    );
  }

  const profile = bundle.profile;
  const user = bundle.user;
  const showcases = bundle.showcases as unknown as Showcase[];
  const isSelf = Boolean(auth?.account?.id && auth.account.id === user.id);
  const level = bundle.level;
  const levelProgress = Math.max(0, bundle.totalXp % 100);
  const levelTooltip = t("Level {n} • {p}/100 XP", { n: level, p: levelProgress });
  const hasBackground = Boolean(profile.backgroundUrl);
  const backgroundKind = profile.backgroundKind === "video" ? "video" : "image";
  const online = user.online ?? false;
  const completion = bundle.achievementTotal
    ? Math.round((bundle.achievementUnlocked / bundle.achievementTotal) * 100)
    : 0;

  return (
    <div
      className="profile-surface relative space-y-6"
      style={
        {
          "--glass-opacity": profile.glassOpacity,
          "--glass-blur": `${profile.glassBlur}px`,
          "--accent": hexToRgbTriplet(profile.accent || "#8b5cf6"),
        } as React.CSSProperties
      }
    >
      {profile.customCss && <style>{profile.customCss}</style>}

      {hasBackground && (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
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
          <div className="absolute inset-0 bg-gradient-to-b from-[#05050a]/55 via-[#05050a]/72 to-[#05050a]/92" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => navigate("/friends")}>
          {t("Назад к друзьям")}
        </Button>
        <div className="flex items-center gap-2">
          {refreshing && <Loader2 size={13} className="animate-spin text-white/30" />}
          <Button variant="secondary" size="sm" icon={<RefreshCw size={13} />} onClick={() => void load()}>
            {t("Обновить")}
          </Button>
          {isSelf ? (
            <Button variant="primary" size="sm" icon={<Star size={13} />} onClick={() => navigate("/profile")}>
              {t("Мой профиль")}
            </Button>
          ) : (
            <Button
              variant={user.friend ? "secondary" : "primary"}
              size="sm"
              loading={friendBusy}
              icon={user.friend ? <UserMinus size={13} /> : <UserPlus size={13} />}
              onClick={() => void toggleFriend()}
            >
              {user.friend ? t("Убрать из друзей") : t("Добавить в друзья")}
            </Button>
          )}
        </div>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08]">
        <div className="relative h-[240px]">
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
              {online ? (
                <span className="chip border-emerald-400/25 bg-black/35 text-emerald-300/90 backdrop-blur">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> {t("В сети")}
                </span>
              ) : (
                <span className="chip border-white/10 bg-black/35 text-white/45 backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                  {user.lastSeen ? t("Был(а) {when}", { when: timeAgo(user.lastSeen).toLowerCase() }) : t("Не в сети")}
                </span>
              )}
              <span
                className="chip border-white/10 bg-black/30 text-white/50 backdrop-blur"
                title={levelTooltip}
              >
                <Sparkles size={10} /> {t("Level {n}", { n: level })} · {levelProgress}/100 XP
              </span>
              <span className="chip border-white/10 bg-black/30 text-white/50 backdrop-blur">
                <Star size={10} /> {user.friend ? t("В друзьях") : t("Игрок сервера")}
              </span>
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
                  {profile.displayName || user.username}
                </h1>
                <span className="rounded-full border border-accent/30 bg-accent/15 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-accent-soft">
                  {profile.title || t("Aether member")}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-white/40">@{user.username}</p>
              <p className="mt-2 text-[11.5px] text-white/75 [text-shadow:0_1px_10px_rgba(0,0,0,0.55)]">
                {profile.status || t("No status set.")}
              </p>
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

          {profile.bio && (
            <p className="mt-4 max-w-3xl whitespace-pre-line text-[12.5px] leading-relaxed text-white/65 [text-shadow:0_1px_10px_rgba(0,0,0,0.5)]">
              {profile.bio}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-white/30">
            <span className="flex items-center gap-1.5">
              <CalendarDays size={11} />{" "}
              {user.createdAt ? t("Member since {date}", { date: formatDate(user.createdAt) }) : t("Aether member")}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock3 size={11} /> {t("{hours} played", { hours: formatHours(bundle.totalPlaySeconds) })}
            </span>
            <span className="flex items-center gap-1.5">
              <Trophy size={11} /> {t("{n} achievements", { n: bundle.achievementUnlocked })}
            </span>
            <span className="flex items-center gap-1.5">
              <Sparkles size={11} /> {t("Total XP: {n}", { n: bundle.totalXp })}
            </span>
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
          { label: "Games", value: String(bundle.games.length), icon: Gamepad2 },
          { label: "Hours", value: formatHours(bundle.totalPlaySeconds), icon: Clock3 },
          { label: "Achievements", value: String(bundle.achievementUnlocked), icon: Trophy },
          { label: "Completion", value: `${completion}%`, icon: Sparkles },
          { label: "Level", value: String(level), icon: Crown },
          { label: "XP", value: String(bundle.totalXp), icon: LayoutGrid },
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
              {t("Read-only view of the showcases shared by this player.")}
            </p>
          </div>
        </div>

        {showcases.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid size={23} />}
            title={t("Пока нет витрин")}
            description={t("Игрок ещё не добавил витрины в свой профиль.")}
          />
        ) : (
          <div className="space-y-4">
            {showcases.map((showcase, index) => {
              const KindIcon = kindIcons[showcase.kind] ?? LayoutGrid;
              return (
                <motion.div
                  key={showcase.id || index}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass relative rounded-2xl p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-accent-soft">
                        <KindIcon size={13} />
                      </div>
                      <div>
                        <h3 className="font-display text-[15px] font-semibold tracking-tight text-white">
                          {showcase.title}
                        </h3>
                        <div className="text-[8.5px] uppercase tracking-[0.14em] text-white/25">
                          {t(kindLabels[showcase.kind] ?? showcase.kind)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <ShowcaseView showcase={showcase} context={context} />
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {bundle.achievements.length > 0 && (
        <section>
          <div className="mb-3.5">
            <h2 className="section-title">{t("Последние достижения")}</h2>
            <p className="mt-0.5 text-[11.5px] text-white/35">{t("Недавние открытия игрока")}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {bundle.achievements.slice(0, 12).map((achievement) => (
              <div
                key={`${achievement.gameId}:${achievement.achievementId}`}
                className="glass flex items-start gap-3 rounded-xl p-3"
              >
                <AchievementIcon
                  achievement={{
                    title: achievement.title,
                    icon: achievement.icon ?? "",
                    iconUrl: achievement.iconUrl ?? "",
                    unlocked: true,
                    rarity: achievement.rarity,
                  }}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-medium text-white/85">{achievement.title}</div>
                  <div className="truncate text-[9.5px] text-white/35">{achievement.gameTitle}</div>
                  {achievement.description && (
                    <p className="mt-1 line-clamp-2 text-[9.5px] leading-relaxed text-white/30">
                      {achievement.description}
                    </p>
                  )}
                  <div className="mt-1 flex items-center justify-between text-[8.5px] text-white/25">
                    <span>
                      {achievement.rarity > 0
                        ? t("{n}% rarity", { n: achievement.rarity.toFixed(1) })
                        : t("Achievement")}
                    </span>
                    <span className={cx(Boolean(achievement.unlockedAt) && "text-white/25")}>
                      {achievement.unlockedAt ? timeAgo(achievement.unlockedAt) : ""}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {bundle.games.length > 0 && (
        <section>
          <div className="mb-3.5">
            <h2 className="section-title">{t("Игры")}</h2>
            <p className="mt-0.5 text-[11.5px] text-white/35">{t("Игровая библиотека игрока")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {bundle.games.slice(0, 24).map((game) => (
              <div
                key={game.gameId}
                className="glass flex items-center gap-2 rounded-xl px-3 py-2"
              >
                <Gamepad2 size={12} className="text-accent-soft" />
                <span className="max-w-[180px] truncate text-[10.5px] text-white/70">{game.title || game.gameId}</span>
                <span className="text-[9px] text-white/30">{formatHours(game.totalPlaySeconds)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
