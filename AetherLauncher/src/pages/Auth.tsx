import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AetherLogo } from "../components/ui/AetherLogo";
import { api } from "../lib/api";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/format";
import { useI18n } from "../i18n/useI18n";

type Mode = "register" | "login";

/**
 * Account gate shown before the launcher when there is no saved session.
 *
 * The card is intentionally calm and centered: username, email and password on
 * registration, username/email + password on sign-in. No IP field, no host
 * address — the client discovers the host through the public server.json.
 */
export function AuthPage() {
  const { t } = useI18n();
  const auth = useAppStore((state) => state.auth);
  const applyAuthState = useAppStore((state) => state.applyAuthState);
  const refreshAuth = useAppStore((state) => state.refreshAuth);
  const pushToast = useAppStore((state) => state.pushToast);

  const [mode, setMode] = useState<Mode>("register");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const server = auth?.server;
  const online = Boolean(server?.online);
  const checking = !server;

  useEffect(() => {
    if (!auth) void refreshAuth();
    // Refresh once when the gate mounts so the tunnel status is current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const cleanUser = username.trim();
    if (mode === "register") {
      if (cleanUser.length < 3) {
        setError(t("Логин должен содержать минимум 3 символа."));
        return;
      }
      if (!/^[A-Za-z0-9_.-]+$/.test(cleanUser)) {
        setError(t("Логин может содержать только латиницу, цифры, точки, дефисы и подчёркивания."));
        return;
      }
      if (!email.includes("@") || email.trim().length < 5) {
        setError(t("Введите корректный адрес почты."));
        return;
      }
      if (password.length < 8) {
        setError(t("Пароль должен содержать минимум 8 символов."));
        return;
      }
    } else if (!cleanUser || !password) {
      setError(t("Введите логин и пароль."));
      return;
    }

    setBusy(true);
    try {
      const next =
        mode === "register"
          ? await api.registerAccount({
              username: cleanUser,
              email: email.trim(),
              password,
              inviteCode: inviteCode.trim() || null,
            })
          : await api.loginAccount({ username: cleanUser, password });
      await applyAuthState(next);
      pushToast({
        kind: "success",
        title: mode === "register" ? t("Аккаунт создан") : t("С возвращением"),
        message: t("Вы вошли как {username}.", { username: next.account?.username ?? cleanUser }),
      });
    } catch (submitError) {
      setError(String(submitError).replace(/^Error:\s*/, ""));
    } finally {
      setBusy(false);
    }
  }

  async function continueOffline() {
    if (guestBusy) return;
    setGuestBusy(true);
    setError(null);
    try {
      const next = await api.continueOffline();
      await applyAuthState(next);
    } catch (offlineError) {
      setError(String(offlineError));
    } finally {
      setGuestBusy(false);
    }
  }

  return (
    <div className="relative grid h-full place-items-center overflow-y-auto bg-[#05050a] px-4 py-10">
      <div className="aether-bg">
        <div className="orb left-[12%] top-[8%] h-[460px] w-[460px] bg-violet-600/25 animate-float" />
        <div className="orb bottom-[-10%] right-[10%] h-[380px] w-[380px] bg-cyan-500/15" />
        <div className="orb left-[45%] top-[55%] h-[300px] w-[300px] bg-fuchsia-600/10" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative z-10 w-full max-w-[430px]"
      >
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="relative h-14 w-14">
            <AetherLogo className="h-full w-full" />
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#05050a] bg-cyan-300" />
          </div>
          <div className="mt-4 font-display text-[22px] font-bold tracking-[0.32em] text-white">AETHER</div>
          <div className="mt-1 text-[9px] uppercase tracking-[0.34em] text-white/25">{t("Launcher account")}</div>
        </div>

        <div className="glass-strong relative overflow-hidden rounded-[22px] border border-white/[0.07] p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <ServerBadge online={online} checking={checking} error={server?.error ?? null} />

          <div className="mt-5 flex rounded-xl border border-white/[0.07] bg-black/30 p-1">
            {(["register", "login"] as Mode[]).map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => {
                  setMode(entry);
                  setError(null);
                }}
                className={cx(
                  "flex-1 rounded-lg py-2 text-[12px] font-medium transition",
                  mode === entry
                    ? "bg-white/[0.09] text-white shadow-sm"
                    : "text-white/40 hover:text-white/70",
                )}
              >
                {entry === "register" ? t("Регистрация") : t("Вход")}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-4 space-y-3">
            <Field
              icon={<User size={14} />}
              label={t("Логин")}
              value={username}
              onChange={setUsername}
              placeholder={t("Ваш никнейм")}
              autoComplete="username"
            />

            {mode === "register" && (
              <Field
                icon={<Mail size={14} />}
                label={t("Почта")}
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
              />
            )}

            <Field
              icon={<Lock size={14} />}
              label={t("Пароль")}
              value={password}
              onChange={setPassword}
              placeholder={mode === "register" ? t("Минимум 8 символов") : t("Ваш пароль")}
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
            />

            {mode === "register" && (server?.inviteRequired || showInvite) && (
              <Field
                icon={<KeyRound size={14} />}
                label={t("Инвайт-код")}
                value={inviteCode}
                onChange={setInviteCode}
                placeholder={t("Необязательно, если хост открыт")}
              />
            )}

            {error && (
              <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5 text-[11.5px] leading-relaxed text-rose-200">
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={busy}
              className="mt-1 w-full"
              iconRight={!busy ? <ArrowRight size={15} /> : undefined}
            >
              {mode === "register" ? t("Создать аккаунт") : t("Войти")}
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                setMode(mode === "register" ? "login" : "register");
                setError(null);
              }}
              className="text-white/40 transition hover:text-white/75"
            >
              {mode === "register" ? t("Уже есть аккаунт? Войти") : t("Нет аккаунта? Зарегистрироваться")}
            </button>
            {mode === "register" && !server?.inviteRequired && (
              <button
                type="button"
                onClick={() => setShowInvite((value) => !value)}
                className="text-white/25 transition hover:text-white/55"
              >
                {showInvite ? t("Без кода") : t("Есть код?")}
              </button>
            )}
          </div>

          <div className="my-5 h-px bg-white/[0.06]" />

          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-white/45">
                <WifiOff size={13} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11.5px] font-medium text-white/70">{t("Хост недоступен?")}</div>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-white/35">
                  {t("Играйте и оформляйте профиль офлайн — всё сохранится и синхронизируется, когда сервер вернётся.")}
                </p>
                <button
                  type="button"
                  onClick={() => void continueOffline()}
                  disabled={guestBusy}
                  className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-accent-soft transition hover:text-white disabled:opacity-50"
                >
                  {guestBusy ? <Loader2 size={12} className="animate-spin" /> : <ArrowRight size={12} />}
                  {t("Продолжить офлайн")}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-white/20">
            <ShieldCheck size={11} /> {t("Argon2id · Bearer sessions · локальное хранилище")}
          </div>
        </div>

        <p className="mt-5 text-center text-[10px] leading-relaxed text-white/20">
          {t("Пароли хешируются, сессии отзываемы. Лаунчер не читает и не загружает файлы с вашего диска.")}
        </p>
      </motion.div>
    </div>
  );
}

function ServerBadge({
  online,
  checking,
  error,
}: {
  online: boolean;
  checking: boolean;
  error: string | null;
}) {
  const { t } = useI18n();
  return (
    <div
      title={error ?? undefined}
      className={cx(
        "flex items-center gap-2 rounded-xl border px-3 py-2 text-[10.5px] font-medium",
        checking
          ? "border-white/[0.07] bg-white/[0.02] text-white/35"
          : online
            ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-200/90"
            : "border-amber-400/20 bg-amber-400/[0.07] text-amber-200/90",
      )}
    >
      {checking ? (
        <Loader2 size={12} className="animate-spin" />
      ) : online ? (
        <Wifi size={12} />
      ) : (
        <WifiOff size={12} />
      )}
      <span className="min-w-0 flex-1 leading-snug">
        {checking
          ? t("Ищем сервер хоста…")
          : online
            ? t("🟢 Сервер хоста онлайн — вход и регистрация доступны")
            : t("🟡 Офлайн-режим (сервер хоста сейчас выключен)")}
      </span>
    </div>
  );
}

function Field({
  icon,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  autoComplete,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-white/30">
        {label}
      </span>
      <div className="flex h-11 items-center gap-2.5 rounded-xl border border-white/[0.08] bg-black/30 px-3 transition focus-within:border-accent/45 focus-within:bg-black/45 focus-within:ring-2 focus-within:ring-accent/10">
        <span className="text-white/25">{icon}</span>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          type={type}
          autoComplete={autoComplete}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-white/85 outline-none placeholder:text-white/20"
        />
      </div>
    </label>
  );
}
