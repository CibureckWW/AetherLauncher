import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock3, Layers, Play, Star, Trophy } from "lucide-react";
import type { Game } from "../../lib/types";
import { assetUrl } from "../../lib/api";
import { cleanGenres, completionPercent, cx, formatHours } from "../../lib/format";
import { useI18n } from "../../i18n/useI18n";
import { ProgressRing } from "./ProgressBar";

export function GameCard({
  game,
  onPlay,
  className,
  index = 0,
  repackCount = 0,
  playable = true,
}: {
  game: Game;
  onPlay?: (game: Game) => void;
  className?: string;
  index?: number;
  repackCount?: number;
  playable?: boolean;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const percent = completionPercent(game);
  const cover = assetUrl(game.coverUrl);
  const genre = cleanGenres(game.genres)[0];
  const needsSetup = !game.exePath && game.status !== "downloading";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.035, 0.3), duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cx("group relative", className)}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/game/${game.id}`)}
        onKeyDown={(event) => event.key === "Enter" && navigate(`/game/${game.id}`)}
        className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-800 outline-none transition-all duration-500 hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-[0_30px_80px_-30px_rgba(0,0,0,.95),0_0_44px_-16px_rgb(var(--accent)/.55)] focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        {cover && !failed ? (
          <img
            src={cover}
            alt={game.title}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
          />
        ) : (
          <div className="cover-fallback flex h-full w-full items-center justify-center">
            <span className="font-display text-4xl font-bold text-white/20">{game.title.slice(0, 1)}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#05050a] via-[#05050a]/20 to-transparent opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-accent/15 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          {needsSetup && (
            <span className="rounded-md border border-amber-300/25 bg-black/55 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-amber-200/90 backdrop-blur">
              {t("Setup")}
            </span>
          )}
          {game.favorite && (
            <span className="grid h-5 w-5 place-items-center rounded-md bg-black/50 text-amber-300 backdrop-blur">
              <Star size={11} fill="currentColor" />
            </span>
          )}
          {repackCount > 0 && (
            <span
              className="flex items-center gap-1 rounded-md border border-cyan-300/25 bg-black/55 px-1.5 py-0.5 text-[9px] font-medium text-cyan-100/90 backdrop-blur"
              title={t("{n} repacks available", { n: repackCount })}
            >
              <Layers size={9} /> {repackCount}
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-black/50 px-1.5 py-1 backdrop-blur">
          <Trophy size={10} className="text-accent-soft" />
          <span className="text-[10px] font-semibold text-white/75">{game.achievementUnlocked}</span>
          <span className="text-[9px] text-white/35">/ {game.achievementTotal}</span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-[10px] font-medium text-white/45">
            <span className="flex items-center gap-1">
              <Clock3 size={10} /> {formatHours(game.totalPlaySeconds)}
            </span>
            <span className="h-0.5 w-0.5 rounded-full bg-white/30" />
            <span className="truncate">{genre ?? t("Game")}</span>
          </div>
          <h3 className="line-clamp-1 font-display text-[15px] font-semibold leading-tight text-white">{game.title}</h3>
          <div className="mt-2 flex items-center justify-between">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full accent-gradient" style={{ width: `${percent}%` }} />
            </div>
            <span className="ml-2 text-[9px] font-medium text-white/45">{percent}%</span>
          </div>
        </div>

        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100">
          {playable && (
            <button
              onClick={(event) => {
                event.stopPropagation();
                if (onPlay) onPlay(game);
                else navigate(`/game/${game.id}`);
              }}
              className="grid h-12 w-12 translate-y-2 place-items-center rounded-full border border-white/25 bg-white/10 text-white shadow-[0_0_30px_rgba(139,92,246,.5)] backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-accent group-hover:translate-y-0"
            >
              <Play size={17} fill="currentColor" className="ml-0.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between px-1">
        <button
          onClick={() => navigate(`/game/${game.id}`)}
          className="truncate text-left text-[11px] font-medium text-white/50 transition hover:text-white/85"
        >
          {game.title}
        </button>
        <ProgressRing value={percent} size={26} stroke={2.4} className="shrink-0">
          <span className="text-[7px]">{percent}%</span>
        </ProgressRing>
      </div>
    </motion.div>
  );
}
