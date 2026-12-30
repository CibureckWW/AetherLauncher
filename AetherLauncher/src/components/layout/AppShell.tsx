import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { NavigationHistoryProvider } from "./HistoryNav";
import { Toasts } from "../ui/Toasts";
import { useAppStore } from "../../store/useAppStore";
import { hexToRgbTriplet } from "../../lib/format";

export function AppShell() {
  const location = useLocation();
  const profile = useAppStore((state) => state.profile);
  const settings = useAppStore((state) => state.settings);
  const [musicOpen, setMusicOpen] = useState(false);

  useEffect(() => {
    const accent = location.pathname === "/profile" ? profile?.accent : settings.accent;
    if (accent) {
      document.documentElement.style.setProperty("--accent", hexToRgbTriplet(accent));
    }
  }, [profile?.accent, settings.accent, location.pathname]);

  useEffect(() => {
    const main = document.querySelector("main");
    if (main) main.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);

  return (
    <NavigationHistoryProvider>
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      <div className="aether-bg">
        <div className="orb left-[-10%] top-[-20%] h-[520px] w-[520px] bg-violet-600/25 animate-float" />
        <div className="orb right-[-8%] top-[8%] h-[380px] w-[380px] bg-cyan-500/15" style={{ animation: "float 12s ease-in-out infinite" }} />
        <div className="orb bottom-[-25%] left-[35%] h-[420px] w-[420px] bg-fuchsia-600/10" style={{ animation: "float 14s ease-in-out infinite reverse" }} />
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main className="relative flex-1 overflow-y-auto overflow-x-hidden">
              <div className="mx-auto w-full max-w-[1560px] px-7 py-6">
                <Outlet />
              </div>
            </main>
          </div>
        </div>
      </div>
      <Toasts />
      {musicOpen && <div onClick={() => setMusicOpen(false)} className="fixed inset-0 z-[200] bg-black/50" />}
    </div>
    </NavigationHistoryProvider>
  );
}
