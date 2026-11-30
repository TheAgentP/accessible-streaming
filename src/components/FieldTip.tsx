import type { ReactNode } from "react";
import "./FieldTip.css";

type Props = {
    /** Give the field aria-describedby={id} so screen readers link the two. */
    id: string;
    show: boolean;
    children: ReactNode;
};

/*
 * Speech-bubble tip that points up at a form field, e.g. "Please type a movie
 * name" under an empty search box. Place it inside the field's
 * position: relative wrapper. role="alert" so screen readers and Narrator
 * Mode read it out as soon as it appears.
 */
export default function FieldTip({ id, show, children }: Props) {
    if (!show) return null;
    return (
        <div id={id} role="alert" className="field-tip">
            {children}
        </div>
    );
}
