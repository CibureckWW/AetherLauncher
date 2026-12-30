import { useEffect } from "react";
import { HashRouter, Route, Routes, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { AppShell } from "./components/layout/AppShell";
import { AetherLogo } from "./components/ui/AetherLogo";
import { DiscoverPage } from "./pages/Discover";
import { SearchPage } from "./pages/Search";
import { LibraryPage } from "./pages/Library";
import { GameDetailPage } from "./pages/GameDetail";
import { DownloadsPage } from "./pages/Downloads";
import { SourcesPage } from "./pages/Sources";
import { AchievementsPage } from "./pages/Achievements";
import { ProfilePage } from "./pages/Profile";
import { SettingsPage } from "./pages/Settings";
import { FriendsPage } from "./pages/Friends";
import { FriendProfilePage } from "./pages/FriendProfile";
import { AuthPage } from "./pages/Auth";
import { useAppStore } from "./store/useAppStore";
import { useI18n } from "./i18n/useI18n";
import { primeAudio } from "./lib/sound";
import { Button } from "./components/ui/Button";

export default function App() {
  const { t } = useI18n();
  const loaded = useAppStore((state) => state.loaded);
  const booting = useAppStore((state) => state.booting);
  const error = useAppStore((state) => state.error);
  const auth = useAppStore((state) => state.auth);
  const bootstrap = useAppStore((state) => state.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Unlock WebAudio on the first real click so notification chimes can play
  // long after the click that started a download.
  useEffect(() => {
    const unlock = () => primeAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  if (!loaded && (booting || !auth)) {
    return <Splash />;
  }

  if (error && !loaded) {
    return (
      <div className="grid h-full place-items-center bg-[#05050a] p-8">
        <div className="glass max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl border border-rose-400/20 bg-rose-500/10 text-rose-300">
            <AlertTriangle size={20} />
          </div>
          <h1 className="font-display text-xl font-semibold text-white">{t("Aether could not start")}</h1>
          <p className="mt-2 text-[12px] leading-relaxed text-white/40">{error}</p>
          <Button variant="primary" className="mt-5" onClick={() => window.location.reload()}>
            {t("Try again")}
          </Button>
        </div>
      </div>
    );
  }

  if (auth && !auth.authenticated && !auth.offlineGuest) {
    return <AuthPage />;
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DiscoverPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/game/:id" element={<GameDetailPage />} />
          <Route path="/downloads" element={<DownloadsPage />} />
          <Route path="/sources" element={<SourcesPage />} />
          <Route path="/achievements" element={<AchievementsPage />} />
          <Route path="/friends" element={<FriendsPage />} />
        <Route path="/friends/:userId" element={<FriendProfilePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

function Splash() {
  const { t } = useI18n();
  return (
    <div className="relative grid h-full place-items-center overflow-hidden bg-[#05050a]">
      <div className="aether-bg">
        <div className="orb left-[20%] top-[20%] h-[400px] w-[400px] bg-violet-600/30 animate-float" />
        <div className="orb bottom-[10%] right-[20%] h-[300px] w-[300px] bg-cyan-500/20" />
      </div>
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 text-center"
      >
        <div className="flex justify-center">
          <AetherLogo className="h-16 w-16" />
        </div>
        <div className="mt-5 font-display text-[26px] font-bold tracking-[0.35em] text-white">AETHER</div>
        <div className="mt-1 text-[9px] uppercase tracking-[0.4em] text-white/25">{t("Launching your worlds")}</div>
        <div className="mx-auto mt-6 h-[2px] w-40 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full w-1/2 rounded-full accent-gradient"
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      </motion.div>
    </div>
  );
}

function NotFound() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="grid h-[60vh] place-items-center text-center">
      <div>
        <div className="font-display text-6xl font-bold text-white/10">404</div>
        <p className="mt-2 text-[12px] text-white/35">{t("This corner of Aether does not exist.")}</p>
        <Button variant="secondary" className="mt-4" onClick={() => navigate("/")}>
          {t("Back to Discover")}
        </Button>
      </div>
    </div>
  );
}
