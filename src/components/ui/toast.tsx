/**
 * Lightweight toast component — no Radix dependency.
 * Cross-island communication via the `show-toast` CustomEvent.
 *
 * Usage from any React island:
 *   import { showToast } from "@/components/ui/toast";
 *   showToast("Too many requests — please wait");
 *
 * The <Toaster /> root must be mounted once in the page (see Toaster.tsx).
 */

import { useState, useEffect, useCallback } from "react";
import { X } from "lucide-react";

// ─── Public helper — dispatches the event ────────────────────────────────────

export function showToast(message: string) {
  window.dispatchEvent(new CustomEvent("show-toast", { detail: { message } }));
}

// ─── Internal types ───────────────────────────────────────────────────────────

interface ToastItem {
  id: string;
  message: string;
}

// ─── Toaster component ────────────────────────────────────────────────────────

export function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const { message } = (e as CustomEvent<{ message: string }>).detail;
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, message }]);
      setTimeout(() => dismiss(id), 5000);
    };
    window.addEventListener("show-toast", handler);
    return () => window.removeEventListener("show-toast", handler);
  }, [dismiss]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 md:bottom-auto md:top-4 md:right-4 md:left-auto md:translate-x-0 w-[calc(100vw-2rem)] max-w-sm"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="flex items-center gap-3 rounded-lg bg-zinc-900 dark:bg-zinc-800 border border-white/10 px-4 py-3 text-sm text-white shadow-lg animate-in slide-in-from-bottom-4 md:slide-in-from-top-4 duration-300"
        >
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => dismiss(toast.id)}
            aria-label="Dismiss notification"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-60 hover:opacity-100 transition-opacity"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
