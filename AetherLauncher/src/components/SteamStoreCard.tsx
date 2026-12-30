import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, Layers, Star } from "lucide-react";
import type { SteamStoreItem } from "../lib/types";
import { assetUrl } from "../lib/api";
import { useI18n } from "../i18n/useI18n";

export function SteamStoreCard({
  item,
  index = 0,
  repackCount = 0,
  installed = false,
  onOpen,
}: {
  item: SteamStoreItem;
  index?: number;
  repackCount?: number;
  installed?: boolean;
  onOpen: (item: SteamStoreItem) => void;
}) {
  const { t } = useI18n();
  // `bannerUrl` is the canonical `header.jpg`, but unreleased apps only ship a
  // search capsule, so header.jpg returns 404 for them. Walk the candidates and
  // fall back to the capsule instead of showing the letter placeholder.
  const candidates = useMemo(
    () =>
      Array.from(
        new Set(
          [item.bannerUrl, item.coverUrl].filter(
            (value): value is string => Boolean(value),
          ),
        ),
      ),
    [item.bannerUrl, item.coverUrl],
  );
  const [sourceIndex, setSourceIndex] = useState(0);
  useEffect(() => {
    setSourceIndex(0);
  }, [item.bannerUrl, item.coverUrl]);
  const image = sourceIndex < candidates.length ? assetUrl(candidates[sourceIndex]) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.025, 0.3), duration: 0.35 }}
      className="group"
    >
      <button
        onClick={() => onOpen(item)}
        className="relative block w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-800 text-left outline-none transition-all duration-500 hover:-translate-y-1 hover:border-accent/35 hover:shadow-[0_24px_60px_-28px_rgba(0,0,0,.9),0_0_36px_-18px_rgb(var(--accent)/.6)] focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <div className="aspect-[460/215] w-full overflow-hidden">
          {image ? (
            <img
              key={image}
              src={image}
              alt={item.title}
              loading="lazy"
              onError={() => setSourceIndex((index) => index + 1)}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="cover-fallback flex h-full w-full items-center justify-center">
              <span className="font-display text-3xl font-bold text-white/20">{item.title.slice(0, 1)}</span>
            </div>
          )}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#05050a]/95 via-transparent to-transparent" />

        <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
          {installed && (
            <span className="flex items-center gap-1 rounded-md border border-emerald-400/25 bg-black/55 px-1.5 py-0.5 text-[8.5px] font-medium text-emerald-300 backdrop-blur">
              <Check size={8} /> {t("In library")}
            </span>
          )}
          {repackCount > 0 && (
            <span className="flex items-center gap-1 rounded-md border border-cyan-300/25 bg-black/55 px-1.5 py-0.5 text-[8.5px] font-medium text-cyan-100/90 backdrop-blur">
              <Layers size={8} /> {repackCount}
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3">
          <h3 className="line-clamp-1 font-display text-[13px] font-semibold leading-tight text-white">{item.title}</h3>
          <div className="mt-1 flex items-center gap-2 text-[9px] text-white/40">
            {item.reviewLabel && (
              <span className="flex items-center gap-1">
                <Star size={8} className="text-accent-soft" fill="currentColor" /> {item.reviewLabel}
                {item.reviewPercent ? ` · ${item.reviewPercent}%` : ""}
              </span>
            )}
            {!item.reviewLabel && item.releaseDate && <span>{item.releaseDate}</span>}
            {item.platforms.length > 0 && (
              <>
                <span className="h-0.5 w-0.5 rounded-full bg-white/25" />
                <span>{item.platforms.join(" · ")}</span>
              </>
            )}
          </div>
        </div>
      </button>
    </motion.div>
  );
}
