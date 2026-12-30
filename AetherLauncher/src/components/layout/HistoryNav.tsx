import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useI18n } from "../../i18n/useI18n";
import { cx } from "../../lib/format";
import {
  canGoBack,
  canGoForward,
  createNavHistory,
  recordNavEntry,
  stepBack,
  stepForward,
  type NavHistoryState,
} from "../../lib/navHistory";

interface NavigationHistoryApi {
  canGoBack: boolean;
  canGoForward: boolean;
  goBack: () => void;
  goForward: () => void;
}

const HistoryContext = createContext<NavigationHistoryApi | null>(null);

/**
 * Browser-style navigation history for the in-app routes (Store/Catalog,
 * Library, Profile, Friends, Achievements, Settings, game cards and friend
 * profiles). Opening a new page after going back drops the forward branch.
 *
 * Shortcuts:
 * - header buttons (see `HistoryNavButtons`)
 * - mouse side buttons (Mouse 4 = back, Mouse 5 = forward)
 * - Alt + ArrowLeft / Alt + ArrowRight
 */
export function NavigationHistoryProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const current = `${location.pathname}${location.search}`;
  const [history, setHistory] = useState<NavHistoryState>(() => createNavHistory(current));
  const historyRef = useRef(history);
  historyRef.current = history;
  // Path we expect to land on after pressing back/forward; it must not be
  // recorded as a brand-new entry.
  const expectedRef = useRef<string | null>(null);

  useEffect(() => {
    const expected = expectedRef.current;
    expectedRef.current = null;
    setHistory((previous) => {
      const next = recordNavEntry(previous, current, expected);
      historyRef.current = next;
      return next;
    });
  }, [current]);

  const goBack = useCallback(() => {
    const result = stepBack(historyRef.current);
    if (!result.target) return;
    expectedRef.current = result.target;
    historyRef.current = result.state;
    setHistory(result.state);
    navigate(result.target);
  }, [navigate]);

  const goForward = useCallback(() => {
    const result = stepForward(historyRef.current);
    if (!result.target) return;
    expectedRef.current = result.target;
    historyRef.current = result.state;
    setHistory(result.state);
    navigate(result.target);
  }, [navigate]);

  // Keyboard (Alt+←/→) and mouse side buttons (4 = back, 5 = forward).
  useEffect(() => {
    const isSideButton = (event: MouseEvent) => event.button === 3 || event.button === 4;

    const handleMouseDown = (event: MouseEvent) => {
      if (isSideButton(event)) event.preventDefault();
    };
    const handleMouseUp = (event: MouseEvent) => {
      if (event.button === 3) {
        event.preventDefault();
        event.stopPropagation();
        goBack();
      } else if (event.button === 4) {
        event.preventDefault();
        event.stopPropagation();
        goForward();
      }
    };
    const handleAuxClick = (event: MouseEvent) => {
      if (isSideButton(event)) event.preventDefault();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goBack();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goForward();
      }
    };

    window.addEventListener("mousedown", handleMouseDown, true);
    window.addEventListener("mouseup", handleMouseUp, true);
    window.addEventListener("auxclick", handleAuxClick, true);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("mousedown", handleMouseDown, true);
      window.removeEventListener("mouseup", handleMouseUp, true);
      window.removeEventListener("auxclick", handleAuxClick, true);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [goBack, goForward]);

  const value = useMemo<NavigationHistoryApi>(
    () => ({
      canGoBack: canGoBack(history),
      canGoForward: canGoForward(history),
      goBack,
      goForward,
    }),
    [history, goBack, goForward],
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useNavigationHistory(): NavigationHistoryApi {
  return (
    useContext(HistoryContext) ?? {
      canGoBack: false,
      canGoForward: false,
      goBack: () => undefined,
      goForward: () => undefined,
    }
  );
}

/** Compact glass back/forward buttons rendered in the header. */
export function HistoryNavButtons() {
  const { t } = useI18n();
  const { canGoBack: backEnabled, canGoForward: forwardEnabled, goBack, goForward } = useNavigationHistory();
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <HistoryButton
        enabled={backEnabled}
        onClick={goBack}
        label={t("Go back")}
        tooltip={t("Back (Alt+← / mouse button 4)")}
        icon={<ArrowLeft size={15} />}
      />
      <HistoryButton
        enabled={forwardEnabled}
        onClick={goForward}
        label={t("Go forward")}
        tooltip={t("Forward (Alt+→ / mouse button 5)")}
        icon={<ArrowRight size={15} />}
      />
    </div>
  );
}

function HistoryButton({
  enabled,
  onClick,
  label,
  tooltip,
  icon,
}: {
  enabled: boolean;
  onClick: () => void;
  label: string;
  tooltip: string;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!enabled}
      aria-label={label}
      title={enabled ? tooltip : undefined}
      className={cx(
        "group relative grid h-8 w-8 place-items-center rounded-xl border outline-none transition-all duration-200",
        enabled
          ? "cursor-pointer border-white/[0.08] bg-white/[0.03] text-white/55 hover:border-accent/45 hover:bg-accent/15 hover:text-accent-soft hover:shadow-[0_0_18px_-4px_rgb(var(--accent))] active:scale-95"
          : "cursor-not-allowed border-white/[0.04] bg-white/[0.015] text-white/15 opacity-45",
      )}
    >
      {icon}
      {enabled && (
        <span className="pointer-events-none absolute left-1/2 top-full z-50 mt-1.5 -translate-x-1/2 translate-y-[-3px] whitespace-nowrap rounded-lg border border-accent/25 bg-[#0c0a1a]/95 px-2 py-1 text-[9px] font-medium text-white/75 opacity-0 shadow-[0_10px_24px_-8px_rgba(0,0,0,0.8)] backdrop-blur-md transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
          {tooltip}
        </span>
      )}
    </button>
  );
}
