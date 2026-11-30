import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { BUTTON_SIZE, FONT_SIZE, useAccessibility } from "../accessibility/settings";
import { MinusIcon, PlusIcon } from "./Icons";
import "./AdjustSizeScreen.css";

export type AdjustableSetting = "fontSize" | "buttonSize";

const SETTINGS: Record<AdjustableSetting, { title: string; range: { min: number; max: number; step: number } }> = {
    fontSize: { title: "FONT SIZE", range: FONT_SIZE },
    buttonSize: { title: "BUTTON SIZE", range: BUTTON_SIZE },
};

type Props = {
    setting: AdjustableSetting;
    /** Called after CANCEL (value restored) or ACCEPT (value kept). */
    onDone: () => void;
};

/*
 * Full-screen "adjust" mode for FONT SIZE / BUTTON SIZE, opened from the
 * accessibility pop-up's ADJUST buttons (per the mockup):
 *   • top band:    CANCEL, "FONT SIZE: 42" in large outlined text, ACCEPT
 *   • bottom band: SMALLER −, BIGGER +
 * The page stays visible underneath and changes live as you press SMALLER /
 * BIGGER, so you see the real result. CANCEL (or Esc) puts the old value
 * back; ACCEPT keeps the new one.
 *
 * It's a native modal <dialog> with a see-through backdrop: the page can be
 * seen but not used, and focus stays on these four buttons.
 */
export default function AdjustSizeScreen({ setting, onDone }: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const biggerRef = useRef<HTMLButtonElement>(null);
    const { settings, update } = useAccessibility();
    const { title, range } = SETTINGS[setting];
    const value = settings[setting];
    const [original] = useState(value);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        // Start on BIGGER (what most people came to do), not CANCEL, which
        // showModal() would pick as the first button.
        biggerRef.current?.focus();
        return () => {
            if (dialog?.open) dialog.close();
        };
    }, []);

    const change = (delta: number) =>
        update(setting, Math.min(range.max, Math.max(range.min, value + delta)));

    const cancel = () => {
        update(setting, original);
        onDone();
    };

    // Esc = CANCEL (instead of the dialog just closing)
    const onCancel = (e: SyntheticEvent) => {
        e.preventDefault();
        cancel();
    };

    /*
     * At the end of the range: aria-disabled rather than `disabled`, so focus
     * stays on the button (same as LESS / MORE in the accessibility pop-up).
     */
    const limit = (atLimit: boolean, onPress: () => void) => ({
        "aria-disabled": atLimit,
        onClick: () => {
            if (!atLimit) onPress();
        },
    });

    return createPortal(
        <dialog
            ref={dialogRef}
            className="adjust-screen"
            aria-labelledby="adjust-screen-title"
            onCancel={onCancel}
        >
            {/* Top band: CANCEL | "FONT SIZE: 42" | ACCEPT. Kept far from SMALLER /
                BIGGER at the bottom, so they're hard to press by mistake. */}
            <div className="adjust-screen__banner">
                <button type="button" className="adjust-screen__btn adjust-screen__btn--light" onClick={cancel}>
                    CANCEL
                </button>
                {/* Announced as the value changes */}
                <h2 id="adjust-screen-title" className="adjust-screen__title" aria-live="polite">
                    {title}: {value}
                </h2>
                <button type="button" className="adjust-screen__btn adjust-screen__btn--light" onClick={onDone}>
                    ACCEPT
                </button>
            </div>

            <div className="adjust-screen__bar">
                <button
                    type="button"
                    className="adjust-screen__btn adjust-screen__btn--dark"
                    {...limit(value <= range.min, () => change(-range.step))}
                >
                    SMALLER <MinusIcon className="adjust-screen__icon" />
                </button>
                <button
                    type="button"
                    ref={biggerRef}
                    className="adjust-screen__btn adjust-screen__btn--dark"
                    {...limit(value >= range.max, () => change(range.step))}
                >
                    BIGGER <PlusIcon className="adjust-screen__icon" />
                </button>
            </div>
        </dialog>,
        document.body,
    );
}
