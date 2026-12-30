import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { cx } from "../../lib/format";
import { assetUrl, cacheRemoteIcon, cachedIconFile, forgetCachedIcon } from "../../lib/api";
import type { Achievement } from "../../lib/types";

const sizes = {
  sm: "h-8 w-8 text-base rounded-lg",
  md: "h-11 w-11 text-xl rounded-xl",
  lg: "h-16 w-16 text-3xl rounded-2xl",
};

function httpsUrl(value?: string | null): string | null {
  const url = value?.trim();
  return url && /^https:\/\//i.test(url) ? url : null;
}

export function AchievementIcon({
  achievement,
  size = "md",
  className,
}: {
  achievement: Pick<
    Achievement,
    "icon" | "iconUrl" | "iconRemoteUrl" | "title" | "unlocked" | "rarity"
  >;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const rare = achievement.rarity > 0 && achievement.rarity < 10;
  const legendary = achievement.rarity > 0 && achievement.rarity < 5;
  const iconUrlIsRemote = Boolean(httpsUrl(achievement.iconUrl));
  // Local rows already have a fast disk cache in `iconUrl`; remote profiles
  // carry the public CDN URL in `iconUrl` and are cached on this machine.
  const localSource =
    achievement.iconUrl && !iconUrlIsRemote ? assetUrl(achievement.iconUrl) : "";
  const remoteSource = httpsUrl(achievement.iconRemoteUrl) ?? httpsUrl(achievement.iconUrl);
  const [cachedPath, setCachedPath] = useState<string | null>(() =>
    cachedIconFile(remoteSource),
  );
  const [localFailed, setLocalFailed] = useState(false);
  const [remoteFailed, setRemoteFailed] = useState(false);

  useEffect(() => {
    setLocalFailed(false);
    setRemoteFailed(false);
    setCachedPath(cachedIconFile(remoteSource));
    // A local path is already a disk cache. Remote-only icons download once
    // and then render from the local file, keeping the direct URL as fallback.
    if (!remoteSource || localSource) return;
    let cancelled = false;
    void cacheRemoteIcon(remoteSource).then((path) => {
      if (!cancelled && path) setCachedPath(path);
    });
    return () => {
      cancelled = true;
    };
  }, [remoteSource, localSource]);

  const cachedSource = cachedPath ? assetUrl(cachedPath) : "";
  let src = "";
  if (localSource) {
    if (!localFailed) src = localSource;
    else if (remoteSource && !remoteFailed) src = remoteSource;
  } else if (remoteSource) {
    if (cachedSource && !localFailed) src = cachedSource;
    else if (!remoteFailed) src = remoteSource;
  }

  const handleError = () => {
    if (localSource && src === localSource) {
      setLocalFailed(true);
      return;
    }
    if (cachedSource && src === cachedSource) {
      forgetCachedIcon(remoteSource);
      setCachedPath(null);
      setLocalFailed(true);
      return;
    }
    if (remoteSource && src === remoteSource) {
      setRemoteFailed(true);
    }
  };

  const hasImageSource = Boolean(localSource || remoteSource);
  const trophySize = size === "lg" ? 26 : size === "md" ? 17 : 13;

  return (
    <div
      className={cx(
        "relative grid shrink-0 place-items-center overflow-hidden border",
        sizes[size],
        legendary
          ? "border-pink-400/40 bg-gradient-to-br from-pink-500/25 via-fuchsia-500/10 to-transparent shadow-[0_0_22px_-6px_rgba(244,114,182,.5)]"
          : rare
            ? "border-amber-300/35 bg-gradient-to-br from-amber-300/20 via-amber-500/10 to-transparent shadow-[0_0_22px_-6px_rgba(251,191,36,.45)]"
            : "border-white/10 bg-gradient-to-br from-white/[0.1] via-white/[0.04] to-transparent",
        !achievement.unlocked && "opacity-50 grayscale",
        className,
      )}
      title={achievement.title}
    >
      {src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
          onError={handleError}
        />
      ) : hasImageSource || !achievement.icon ? (
        // Real icon failed to load: trophy is the final onError fallback.
        <Trophy size={trophySize} className="text-white/60" />
      ) : (
        <span>{achievement.icon}</span>
      )}
      {achievement.unlocked && (
        <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent opacity-70" />
      )}
    </div>
  );
}
