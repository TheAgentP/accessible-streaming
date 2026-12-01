import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ToastContext, type Toast, type ToastApi, type ToastKind } from "./toast";
import "./Toast.css";

/**
 * How long each kind stays up. Errors: long enough to read twice at a
 * comfortable pace. Success: shorter, it's only a quick confirmation.
 */
const SHOW_FOR_MS: Record<ToastKind, number> = { error: 7000, success: 2500 };

/**
 * Where the toast goes: inside the open pop-up (modal <dialog>) if there is
 * one, otherwise the page. Everything outside an open pop-up can't be clicked
 * or read by screen readers, so a toast left on the page would be stuck
 * behind it.
 */
function currentHost(): HTMLElement {
    try {
        const modals = Array.from(document.querySelectorAll("dialog")).filter((d) => d.matches(":modal"));
        // innermost one (the adjust screen opens inside the accessibility pop-up)
        const top = modals.find((d) => !modals.some((o) => o !== d && d.contains(o)));
        if (top) return top;
    } catch {
        // :modal not supported
    }
    return document.body;
}

/*
 * App-wide toast messages (the mockup's "TOAST MESSAGE" box, bottom right):
 * red for errors, green for success. One at a time: a new toast replaces the
 * current one.
 *
 *   • It closes by itself after SHOW_FOR_MS (shorter for success). A bar along the bottom empties
 *     to show the time left. Pointing at the toast (or tabbing to its X)
 *     pauses both, so there's time to read.
 *   • The X closes it straight away.
 *   • Read out by screen readers / Narrator Mode, and it never takes focus,
 *     so it can't trap a remote-control user.
 *   • Shown above any open pop-up: it's placed inside the pop-up and drawn in
 *     the browser's top layer (popover), and moves if a pop-up opens or
 *     closes while it's up, carrying on where it was.
 *
 * The countdown is a JS timer (the bar is only the picture of it), so the
 * toast still closes on browsers / settings that turn animations off.
 */
export default function ToastProvider({ children }: { children: ReactNode }) {
    const [toast, setToast] = useState<Toast | null>(null);
    const [paused, setPaused] = useState(false);
    const [host, setHost] = useState<HTMLElement>(currentHost);
    // Set when the toast on screen moves to / from a pop-up: which toast, and
    // how far through its time it was
    const [moved, setMoved] = useState<{ id: number; elapsed: number } | null>(null);
    const nextId = useRef(1);
    const total = useRef(SHOW_FOR_MS.error); // full time of the toast on screen
    const remaining = useRef(SHOW_FOR_MS.error);
    const runningSince = useRef(0); // when the countdown last started / resumed; 0 = stopped
    const regionRef = useRef<HTMLDivElement>(null);
    const hostRef = useRef(host);
    const shownId = useRef<number | undefined>(undefined);

    // Stable: pages can keep `toast` in effect dependencies safely
    const show = useCallback((kind: ToastKind, title: string, message: string) => {
        total.current = SHOW_FOR_MS[kind];
        remaining.current = SHOW_FOR_MS[kind];
        setPaused(false);
        setToast({ id: nextId.current++, kind, title, message });
    }, []);
    const error = useCallback((title: string, message: string) => show("error", title, message), [show]);
    const success = useCallback((title: string, message: string) => show("success", title, message), [show]);

    const close = useCallback(() => setToast(null), []);

    // Count down while shown and not paused; keep the time left when paused
    const toastId = toast?.id;
    useEffect(() => {
        if (toastId === undefined || paused) return;
        runningSince.current = performance.now();
        const timer = window.setTimeout(() => setToast(null), remaining.current);
        return () => {
            window.clearTimeout(timer);
            remaining.current = Math.max(0, remaining.current - (performance.now() - runningSince.current));
            runningSince.current = 0;
        };
    }, [toastId, paused]);

    useEffect(() => {
        shownId.current = toastId;
    }, [toastId]);

    // Follow pop-ups opening and closing, so the (empty) toast area is already
    // in the right place when a message arrives, and a toast on screen moves.
    // Moving rebuilds the toast: remember how far through its time it was, so
    // its bar carries on from there (no slide-in, and not read out again).
    useEffect(() => {
        const observer = new MutationObserver(() => {
            const next = currentHost();
            if (next === hostRef.current) return;
            hostRef.current = next;
            const id = shownId.current;
            if (id !== undefined) {
                const left = runningSince.current
                    ? remaining.current - (performance.now() - runningSince.current)
                    : remaining.current;
                setMoved({ id, elapsed: total.current - Math.max(0, left) });
            }
            setHost(next);
        });
        observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
        return () => observer.disconnect();
    }, []);
    const movedHere = toast !== null && moved?.id === toast.id;

    // (Re)built in a new place: put it in the top layer, above the pop-up
    useLayoutEffect(() => {
        try {
            const region = regionRef.current;
            if (region && !region.matches(":popover-open")) region.showPopover?.();
        } catch {
            // popovers not supported: stays a normal fixed box
        }
    }, [host]);

    const api = useMemo<ToastApi>(() => ({ error, success }), [error, success]);

    return (
        <ToastContext.Provider value={api}>
            {children}
            {createPortal(
                // Always present (as an empty, see-through popover) so screen
                // readers pick up each new message. Not re-announced on a move.
                <div
                    ref={regionRef}
                    className="toast-region"
                    popover="manual"
                    aria-live={movedHere ? "off" : toast?.kind === "success" ? "polite" : "assertive"}
                >
                    {toast && (
                        // keyed: a repeated toast starts fresh (full bar again)
                        <div
                            key={toast.id}
                            role={movedHere ? undefined : toast.kind === "success" ? "status" : "alert"}
                            className={`toast toast--${toast.kind}${paused ? " toast--paused" : ""}${movedHere ? " toast--moved" : ""}`}
                            style={{ "--toast-ms": `${SHOW_FOR_MS[toast.kind]}ms` } as CSSProperties}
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
                            <div
                                className="toast__timer"
                                aria-hidden="true"
                                style={movedHere ? { animationDelay: `${-moved.elapsed}ms` } : undefined}
                            />
                        </div>
                    )}
                </div>,
                host,
            )}
        </ToastContext.Provider>
    );
}
