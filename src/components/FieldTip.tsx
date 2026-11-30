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
    children: ReactNode;
};

/*
 * Speech-bubble tip that points up at a form field, e.g. "Please type a movie
 * name" under an empty search box. Place it inside the field's
 * position: relative wrapper. Normally role="alert", so screen readers and
 * Narrator Mode read it out as soon as it appears.
 */
export default function FieldTip({ id, show, quiet = false, children }: Props) {
    if (!show) return null;
    return (
        <div id={id} role={quiet ? undefined : "alert"} className="field-tip">
            {children}
        </div>
    );
}
