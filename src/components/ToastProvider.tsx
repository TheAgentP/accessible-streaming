import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ToastContext, type Toast, type ToastApi } from "./toast";
import "./Toast.css";

/** Long enough to read twice at a comfortable pace. */
const SHOW_FOR_MS = 7000;

/*
 * App-wide toast messages (the mockup's red "TOAST MESSAGE" box, bottom
 * right). One at a time: a new toast replaces the current one.
 *
 *   • It closes by itself after SHOW_FOR_MS. A bar along the bottom empties
 *     to show the time left. Pointing at the toast (or tabbing to its X)
 *     pauses both, so there's time to read.
 *   • The X closes it straight away.
 *   • Read out by screen readers / Narrator Mode, and it never takes focus,
 *     so it can't trap a remote-control user.
 *
 * The countdown is a JS timer (the bar is only the picture of it), so the
 * toast still closes on browsers / settings that turn animations off.
 */
export default function ToastProvider({ children }: { children: ReactNode }) {
    const [toast, setToast] = useState<Toast | null>(null);
    const [paused, setPaused] = useState(false);
    const nextId = useRef(1);
    const remaining = useRef(SHOW_FOR_MS);

    // Stable: pages can keep `toast` in effect dependencies safely
    const error = useCallback((title: string, message: string) => {
        remaining.current = SHOW_FOR_MS;
        setPaused(false);
        setToast({ id: nextId.current++, kind: "error", title, message });
    }, []);

    const close = useCallback(() => setToast(null), []);

    // Count down while shown and not paused; keep the time left when paused
    const toastId = toast?.id;
    useEffect(() => {
        if (toastId === undefined || paused) return;
        const startedAt = performance.now();
        const timer = window.setTimeout(() => setToast(null), remaining.current);
        return () => {
            window.clearTimeout(timer);
            remaining.current = Math.max(0, remaining.current - (performance.now() - startedAt));
        };
    }, [toastId, paused]);

    const api = useMemo<ToastApi>(() => ({ error }), [error]);

    return (
        <ToastContext.Provider value={api}>
            {children}
            {/* Always present so screen readers pick up each new message */}
            <div className="toast-region" aria-live="assertive">
                {toast && (
                    // keyed: a repeated toast starts fresh (full bar again)
                    <div
                        key={toast.id}
                        role="alert"
                        className={`toast toast--${toast.kind}${paused ? " toast--paused" : ""}`}
                        style={{ "--toast-ms": `${SHOW_FOR_MS}ms` } as CSSProperties}
                        onMouseEnter={() => setPaused(true)}
                        onMouseLeave={() => setPaused(false)}
                        onFocus={() => setPaused(true)}
                        onBlur={() => setPaused(false)}
                    >
                        <div className="toast__body">
                            <div className="toast__text">
                                <p className="toast__title">{toast.title}</p>
                                <p className="toast__message">{toast.message}</p>
                            </div>
                            <button
                                type="button"
                                className="toast__close"
                                aria-label="Close message"
                                onClick={close}
                            >
                                <svg viewBox="0 0 20 20" aria-hidden="true">
                                    <path d="M4 4 L16 16 M16 4 L4 16" />
                                </svg>
                            </button>
                        </div>
                        {/* Picture of the time left */}
                        <div className="toast__timer" aria-hidden="true" />
                    </div>
                )}
            </div>
        </ToastContext.Provider>
    );
}
