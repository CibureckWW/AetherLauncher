import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Clock3,
  Globe2,
  Loader2,
  Search,
  Sparkles,
  Star,
  Trophy,
  UserMinus,
  UserPlus,
  UsersRound,
  WifiOff,
} from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { PageHeader, EmptyState } from "../components/ui/PageHeader";
import { Button } from "../components/ui/Button";
import { cx, formatHours, initials, timeAgo } from "../lib/format";
import { useI18n } from "../i18n/useI18n";
import type { FriendSummary } from "../lib/types";

type Tab = "friends" | "community";

export function FriendsPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const auth = useAppStore((state) => state.auth);
  const sync = useAppStore((state) => state.sync);
  const pushToast = useAppStore((state) => state.pushToast);
  const applyAuthState = useAppStore((state) => state.applyAuthState);

  const [tab, setTab] = useState<Tab>("friends");
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [community, setCommunity] = useState<FriendSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FriendSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [addName, setAddName] = useState("");
  const [adding, setAdding] = useState(false);

  const authenticated = Boolean(auth?.authenticated);

  const load = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [nextFriends, nextCommunity] = await Promise.all([
        api.getFriends(),
        api.getCommunity(),
      ]);
      setFriends(nextFriends);
      setCommunity(nextCommunity);
    } catch (loadError) {
      setError(String(loadError).replace(/^Error:\s*/, ""));
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    void (async () => {
      const { on } = await import("../lib/api");
      dispose = await on<null>("community:updated", () => void load());
    })();
    return () => dispose?.();
  }, [load]);

  // Server-side search across every registered account (username and display
  // name), not just the already-loaded friends/community pages.
  useEffect(() => {
    const needle = query.trim();
    if (!needle) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void api
        .searchFriends(needle)
        .then((results) => {
          if (!cancelled) {
            setSearchResults(results);
            setError(null);
          }
        })
        .catch((searchError) => {
          if (!cancelled) setError(String(searchError).replace(/^Error:\s*/, ""));
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const rows = query.trim() ? searchResults : tab === "friends" ? friends : community;
  const filtered = useMemo(() => {
    return [...rows].sort(
      (a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username),
    );
  }, [rows]);

  async function refreshSearch() {
    const needle = query.trim();
    if (!needle) return;
    try {
      setSearchResults(await api.searchFriends(needle));
    } catch {
      /* keep the previous results; the next keystroke retries */
    }
  }

  async function addFriend(name: string) {
    const username = name.trim();
    if (!username || adding) return;
    setAdding(true);
    try {
      const next = await api.addFriend(username);
      setFriends(next);
      setAddName("");
      pushToast({
        kind: "success",
        title: t("Друг добавлен"),
        message: t("@{username} теперь в вашем списке.", { username }),
      });
      void load();
      void refreshSearch();
    } catch (addError) {
      pushToast({
        kind: "error",
        title: t("Не удалось добавить друга"),
        message: String(addError).replace(/^Error:\s*/, ""),
      });
    } finally {
      setAdding(false);
    }
  }

  async function removeFriend(username: string) {
    try {
      const next = await api.removeFriend(username);
      setFriends(next);
      pushToast({ kind: "info", title: t("Удалено из друзей"), message: `@${username}` });
      void load();
      void refreshSearch();
    } catch (removeError) {
      pushToast({ kind: "error", title: t("Ошибка"), message: String(removeError) });
    }
  }

  async function signIn() {
    try {
      const next = await api.leaveOffline();
      await applyAuthState(next);
    } catch (signInError) {
      pushToast({ kind: "error", title: t("Ошибка"), message: String(signInError) });
    }
  }

  if (!authenticated) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={t("Community")}
          title={t("Друзья")}
          description={t(
            "Общий сервер хоста объединяет игроков: друзья, профили, достижения и витрины синхронизируются автоматически.",
          )}
        />
        <EmptyState
          icon={<UsersRound size={22} />}
          title={auth?.offlineGuest ? t("Вы в офлайн-режиме") : t("Войдите в аккаунт")}
          description={
            auth?.offlineGuest
              ? t("Офлайн-режим позволяет играть и редактировать профиль, но друзья и общий сервер требуют входа.")
              : t("Войдите, чтобы видеть друзей и общий список игроков сервера.")
          }
          action={
            <Button variant="primary" onClick={() => void signIn()} icon={<Sparkles size={14} />}>
              {t("Войти в аккаунт")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("Community")}
        title={t("Друзья")}
        description={
          sync?.online
            ? t("Сервер хоста онлайн. Списки и профили обновляются в реальном времени.")
            : t("Сервер хоста сейчас выключен — показаны последние известные данные.")
        }
        actions={
          <div className="flex items-center gap-2">
            {!sync?.online && (
              <span className="flex items-center gap-1.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.07] px-2.5 py-1.5 text-[10.5px] text-amber-200/90">
                <WifiOff size={12} /> {t("Офлайн")}
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={() => void load()}
              icon={<Globe2 size={14} />}
            >
              {t("Обновить")}
            </Button>
          </div>
        }
      />

      <div className="glass rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/[0.07] bg-black/25 p-1">
            {([
              ["friends", t("Друзья {n}", { n: friends.length })],
              ["community", t("Сообщество {n}", { n: community.length })],
            ] as [Tab, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cx(
                  "rounded-lg px-3 py-1.5 text-[11.5px] font-medium transition",
                  tab === key ? "bg-white/[0.09] text-white" : "text-white/40 hover:text-white/70",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-white/[0.07] bg-black/25 px-3 md:max-w-[260px]">
            {searching ? (
              <Loader2 size={13} className="animate-spin text-white/25" />
            ) : (
              <Search size={13} className="text-white/25" />
            )}
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Найти игрока…")}
              className="min-w-0 flex-1 bg-transparent text-[12px] text-white/80 outline-none placeholder:text-white/20"
            />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void addFriend(addName);
            }}
            className="flex flex-1 items-center gap-2 md:max-w-[320px]"
          >
            <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/[0.07] bg-black/25 px-3">
              <UserPlus size={13} className="text-white/25" />
              <input
                value={addName}
                onChange={(event) => setAddName(event.target.value)}
                placeholder={t("Добавить по логину")}
                className="min-w-0 flex-1 bg-transparent text-[12px] text-white/80 outline-none placeholder:text-white/20"
              />
            </div>
            <Button type="submit" size="sm" variant="primary" loading={adding} disabled={!addName.trim()}>
              {t("Добавить")}
            </Button>
          </form>
        </div>
        {query.trim() && (
          <div className="mt-2 px-1 text-[10px] text-white/30">
            {searching
              ? t("Поиск по всем аккаунтам…")
              : t("Найдено игроков по всем аккаунтам: {n}", { n: searchResults.length })}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-3 text-[11.5px] text-amber-200/85">
          {error}
        </div>
      )}

      {(loading && !rows.length) || (searching && !filtered.length) ? (
        <div className="grid place-items-center py-16 text-white/30">
          <Loader2 size={22} className="animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<UsersRound size={22} />}
          title={
            query.trim()
              ? t("Игроки не найдены")
              : tab === "friends"
                ? t("Пока нет друзей")
                : t("Сообщество пусто")
          }
          description={
            query.trim()
              ? t("Проверьте логин или отображаемое имя — поиск идёт по всем зарегистрированным аккаунтам.")
              : tab === "friends"
                ? t("Добавьте друга по логину — вы увидите его профиль, витрины и достижения.")
                : t("На этом сервере ещё нет других игроков.")
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((friend) => (
            <motion.div
              key={friend.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass group rounded-2xl p-4 transition hover:border-white/[0.12]"
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  {friend.avatarUrl ? (
                    <img
                      src={assetUrl(friend.avatarUrl)}
                      alt=""
                      className="h-12 w-12 rounded-xl border border-white/10 object-cover"
                    />
                  ) : (
                    <div className="grid h-12 w-12 place-items-center rounded-xl border border-white/10 bg-accent/15 text-sm font-semibold text-accent-soft">
                      {initials(friend.displayName || friend.username)}
                    </div>
                  )}
                  <span
                    className={cx(
                      "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0a0a12]",
                      friend.online ? "bg-emerald-400" : "bg-white/25",
                    )}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold text-white/90">
                      {friend.displayName || friend.username}
                    </span>
                    {friend.friend && <Star size={11} className="shrink-0 text-amber-300" />}
                    <span
                      className="shrink-0 rounded border border-accent/25 bg-accent/10 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-[0.06em] text-accent-soft"
                      title={t("Level {n} • {p}/100 XP", {
                        n: friend.level,
                        p: friend.totalXp % 100,
                      })}
                    >
                      {t("Lv {n}", { n: friend.level })}
                    </span>
                  </div>
                  <div className="truncate text-[10.5px] text-white/35">@{friend.username}</div>
                  <div className="mt-1 truncate text-[10px] text-white/30">
                    {friend.title || t("Aether member")} · {friend.status || "—"}
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat
                  icon={<Clock3 size={11} />}
                  value={formatHours(friend.totalPlaySeconds)}
                  label={t("в играх")}
                />
                <Stat
                  icon={<Trophy size={11} />}
                  value={String(friend.achievementsUnlocked)}
                  label={t("достижений")}
                />
                <Stat
                  icon={<Sparkles size={11} />}
                  value={`${friend.totalXp}`}
                  label={t("XP")}
                />
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => navigate(`/friends/${friend.id}`)}
                >
                  {t("Профиль")}
                </Button>
                {friend.friend ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void removeFriend(friend.username)}
                    icon={<UserMinus size={13} />}
                  >
                    {t("Убрать")}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void addFriend(friend.username)}
                    icon={<UserPlus size={13} />}
                  >
                    {t("Добавить")}
                  </Button>
                )}
              </div>
              <div className="mt-2 text-right text-[9px] text-white/20">
                {friend.online
                  ? t("в сети")
                  : t("был(а) {when}", { when: timeAgo(friend.lastSeen).toLowerCase() })}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-2">
      <div className="flex items-center gap-1 text-accent-soft">{icon}</div>
      <div className="mt-1 font-display text-[15px] font-semibold leading-none text-white">{value}</div>
      <div className="mt-0.5 text-[8.5px] uppercase tracking-[0.1em] text-white/25">{label}</div>
    </div>
  );
}
