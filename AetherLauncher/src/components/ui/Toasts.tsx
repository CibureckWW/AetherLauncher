import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { cx } from "../../lib/format";
import { assetUrl } from "../../lib/api";

const kindIcon = {
  info: Info,
  success: CheckCircle2,
  error: AlertTriangle,
};

export function Toasts() {
  const toasts = useAppStore((state) => state.toasts);
  const dismiss = useAppStore((state) => state.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[120] flex w-[360px] flex-col items-end gap-2.5">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = kindIcon[toast.kind] ?? Info;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, x: 60, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className={cx(
                "pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-[#0d0d18]/95 p-3.5 shadow-glass backdrop-blur-2xl",
                toast.kind === "error"
                  ? "border-rose-500/25"
                  : toast.kind === "success"
                    ? "border-emerald-400/20"
                    : "border-white/[0.08]",
              )}
            >
              <div
                className={cx(
                  "mt-0.5 grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg",
                  toast.icon
                    ? "bg-black/40"
                    : toast.kind === "error"
                      ? "bg-rose-500/15 text-rose-300"
                      : toast.kind === "success"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-white/[0.06] text-white/60",
                )}
              >
                {toast.icon ? (
                  <img src={assetUrl(toast.icon)} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Icon size={14} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium text-white/90">{toast.title}</div>
                {toast.message && <div className="mt-0.5 text-[11px] leading-relaxed text-white/45">{toast.message}</div>}
                {toast.action && (
                  <button
                    onClick={() => {
                      toast.action?.onClick();
                      dismiss(toast.id);
                    }}
                    className="mt-1.5 text-[11px] font-medium accent-text hover:underline"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
              <button
                onClick={() => dismiss(toast.id)}
                className="rounded-md p-0.5 text-white/20 transition hover:text-white/60"
              >
                <X size={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
