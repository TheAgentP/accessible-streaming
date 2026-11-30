import type { ReactNode } from "react";
import "./FieldTip.css";

type Props = {
    /** Give the field aria-describedby={id} so screen readers link the two. */
    id: string;
    show: boolean;
    /**
     * Don't read it out when it appears. For "Listening…": a screen reader
     * speaking then would be picked up by the microphone.
     */
    quiet?: boolean;
    /** Adds an X to close the tip (it can cover what's underneath). */
    onClose?: () => void;
    children: ReactNode;
};

/*
 * Speech-bubble tip that points up at a form field, e.g. "Please type a movie
 * name" under an empty search box. Place it inside the field's
 * position: relative wrapper. Normally role="alert", so screen readers and
 * Narrator Mode read it out as soon as it appears.
 */
export default function FieldTip({ id, show, quiet = false, onClose, children }: Props) {
    if (!show) return null;
    return (
        <div className={`field-tip${onClose ? " field-tip--closable" : ""}`}>
            <div id={id} role={quiet ? undefined : "alert"} className="field-tip__text">
                {children}
            </div>
            {onClose && (
                <button type="button" className="field-tip__close" aria-label="Close tip" onClick={onClose}>
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4 4 L16 16 M16 4 L4 16" />
                    </svg>
                </button>
            )}
        </div>
    );
}
