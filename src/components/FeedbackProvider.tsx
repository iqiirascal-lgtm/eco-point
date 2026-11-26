"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import {
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  AlertTriangle,
  HelpCircle,
} from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface FeedbackContextValue {
  toast: (message: string, type?: ToastType) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used within FeedbackProvider");
  }
  return ctx;
}

export default function FeedbackProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = "info") => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setConfirmState(options);
    });
  }, []);

  const handleConfirmResult = (result: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setConfirmState(null);
    if (resolve) resolve(result);
  };

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 sm:left-auto sm:right-5 sm:translate-x-0 z-[95] w-[calc(100%-2rem)] max-w-sm space-y-2 pointer-events-none"
        >
          {toasts.map((item) => {
            const style =
              item.type === "success"
                ? {
                    border: "border-sage/30",
                    iconBg: "bg-sage/15 text-sage-dark",
                    icon: <CheckCircle2 size={16} />,
                  }
                : item.type === "error"
                  ? {
                      border: "border-coral/35",
                      iconBg: "bg-coral/15 text-coral",
                      icon: <AlertCircle size={16} />,
                    }
                  : {
                      border: "border-teal/30",
                      iconBg: "bg-teal/15 text-teal",
                      icon: <Info size={16} />,
                    };

            return (
              <div
                key={item.id}
                className={`pointer-events-auto bg-white rounded-2xl shadow-xl border px-4 py-3 flex items-start gap-3 ${style.border}`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.iconBg}`}
                >
                  {style.icon}
                </div>
                <p className="flex-1 text-xs sm:text-sm font-medium text-darkgray whitespace-pre-line leading-relaxed">
                  {item.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Tutup notifikasi"
                  className="p-1 rounded-lg text-darkgray-medium hover:bg-lightgray/50 shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[90] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => handleConfirmResult(false)}
          role="dialog"
          aria-modal="true"
          aria-label={confirmState.title}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4 border border-lightgray/60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmState.danger
                    ? "bg-coral/15 text-coral"
                    : "bg-sage/15 text-sage-dark"
                }`}
              >
                {confirmState.danger ? (
                  <AlertTriangle size={20} />
                ) : (
                  <HelpCircle size={20} />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
                  {confirmState.title}
                </h3>
                <p className="text-xs sm:text-sm text-darkgray-medium mt-1 leading-relaxed">
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleConfirmResult(false)}
                className="btn-secondary flex-1 py-2.5 text-xs sm:text-sm font-bold"
              >
                {confirmState.cancelLabel || "Batal"}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmResult(true)}
                className={`flex-1 py-2.5 px-4 rounded-xl text-white text-xs sm:text-sm font-bold transition-opacity ${
                  confirmState.danger
                    ? "bg-coral hover:opacity-90"
                    : "bg-sage hover:bg-sage-dark"
                }`}
              >
                {confirmState.confirmLabel || "Ya, Lanjutkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}
