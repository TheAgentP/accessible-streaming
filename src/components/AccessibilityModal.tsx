import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BRIGHTNESS, CONTRAST, SENSITIVITY, useAccessibility } from "../accessibility/settings";
import { MinusIcon, PlusIcon } from "./Icons";
import Scrollbar from "./Scrollbar";
import AdjustSizeScreen, { type AdjustableSetting } from "./AdjustSizeScreen";
import { useToast } from "./toast";
import { isShortcutPress, openPopups } from "./shortcuts";
import "./AccessibilityModal.css";

/** Shown (green toast) once the settings are back to their defaults. */
const RESET_DONE = {
    title: "Settings reset",
    message: "Your accessibility settings are back to their default values.",
};

type Props = {
    open: boolean;
    /** Open it (the ` shortcut; the page's own button does this too). */
    onOpen: () => void;
    onClose: () => void;
};

// Settings live in AccessibilityProvider so they apply app-wide and persist.
// Currently applied: FONT SIZE (page text + these labels), CONTRAST, BUTTON SIZE,
// BRIGHTNESS and NARRATOR MODE. The rest are stored but not yet applied.
// FONT SIZE and BUTTON SIZE are changed on the AdjustSizeScreen (ADJUST).
export default function AccessibilityModal({ open, onOpen, onClose }: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const [confirmReset, setConfirmReset] = useState(false);

    /*
     * Reset confirmation focus: it opens with focus on BACK (the safe choice,
     * not CLOSE), and BACK returns focus to the RESET button it came from, so
     * keyboard / remote users don't lose their place.
     */
    const resetButtonRef = useRef<HTMLButtonElement>(null);
    const returnToReset = useRef(false);
    const backFromConfirm = () => {
        returnToReset.current = true;
        setConfirmReset(false);
    };
    useEffect(() => {
        if (!confirmReset && returnToReset.current) {
            returnToReset.current = false;
            resetButtonRef.current?.focus();
        }
    }, [confirmReset]);

    const { settings, update, reset } = useAccessibility();
    const toast = useToast();
    const { fontSize, buttonSize, contrast, brightness, narrator, sensitivity } = settings;

    /*
     * FONT SIZE / BUTTON SIZE are changed on their own full-screen adjust
     * screen (ADJUST button), so the whole page can be previewed live. While
     * it's up, this pop-up stays open but hidden; afterwards focus goes back
     * to the ADJUST button that opened it.
     */
    const [adjusting, setAdjusting] = useState<AdjustableSetting | null>(null);
    const adjustButtons = useRef<Partial<Record<AdjustableSetting, HTMLButtonElement | null>>>({});
    const lastAdjusted = useRef<AdjustableSetting | null>(null);
    const startAdjusting = (setting: AdjustableSetting) => {
        lastAdjusted.current = setting;
        setAdjusting(setting);
    };
    useEffect(() => {
        if (adjusting === null && lastAdjusted.current) {
            adjustButtons.current[lastAdjusted.current]?.focus();
            lastAdjusted.current = null;
        }
    }, [adjusting]);

    const changeSensitivity = (delta: number) =>
        update("sensitivity", Math.min(SENSITIVITY.max, Math.max(SENSITIVITY.min, sensitivity + delta)));

    /*
     * LESS / MORE at the end of their range. Not the `disabled` attribute: a
     * disabled button drops keyboard focus, so a remote / keyboard user who
     * presses MORE up to the limit would be thrown out of the pop-up.
     * aria-disabled keeps focus where it is; screen readers and Narrator Mode
     * still say "unavailable", and pressing it just does nothing.
     */
    const limit = (atLimit: boolean, onPress: () => void) => ({
        "aria-disabled": atLimit,
        onClick: () => {
            if (!atLimit) onPress();
        },
    });

    const handleClose = () => {
        setConfirmReset(false);
        setAdjusting(null);
        onClose();
    };

    /*
     * ` (backtick) shortcut: opens this pop-up from anywhere on the page, and closes it
     * again. Left alone while another pop-up (e.g. subtitle settings) is up.
     * Focus goes back where it was on close, as with CLOSE.
     */
    const shortcut = useRef({ open, onOpen, handleClose });
    useEffect(() => {
        shortcut.current = { open, onOpen, handleClose };
    });
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "`" || !isShortcutPress(e)) return;
            const dialog = dialogRef.current;
            const others = openPopups().filter((d) => d !== dialog && !dialog?.contains(d));
            if (others.length > 0) return;
            e.preventDefault();
            const { open, onOpen, handleClose } = shortcut.current;
            if (open) handleClose();
            else onOpen();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Native <dialog> + showModal() gives us focus trapping, Esc-to-close
    // and an inert background for free.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) {
            setConfirmReset(false);
            dialog.showModal();
        }
        if (!open && dialog.open) {
            setConfirmReset(false);
            dialog.close();
        }
    }, [open]);

    // Rendered straight into <body> (a portal) so the pop-up is identical on
    // every page: inside the sidebar it was picking up the sidebar's Button
    // Size zoom, which made it bigger (and taller than the screen) on Landing.
    return createPortal(
        <dialog
            ref={dialogRef}
            className={`a11y-modal${adjusting ? " a11y-modal--hidden" : ""}`}
            aria-labelledby="a11y-modal-title"
            // Only this dialog's own close: the adjust screen is a dialog too, and
            // React passes its close event up to here through the component tree.
            onClose={(e) => {
                if (e.target === e.currentTarget) handleClose();
            }}
        >
            <div className="a11y-modal__header">
                <h2 id="a11y-modal-title" className="visually-hidden">
                    Accessibility settings
                </h2>
                <button type="button" className="a11y-modal__close" onClick={handleClose}>
                    CLOSE
                </button>
            </div>

            <div className="a11y-modal__content">
                {confirmReset ? (
                    <div className="a11y-confirm" role="alertdialog" aria-labelledby="a11y-confirm-msg">
                        <p id="a11y-confirm-msg" className="a11y-confirm__text">
                            Are you sure you want to reset your settings back to default values? This action is{" "}
                            <strong>IRREVERSIBLE.</strong>
                        </p>
                        <div className="a11y-confirm__actions">
                            <button
                                type="button"
                                className="a11y-confirm__btn a11y-confirm__btn--back"
                                autoFocus
                                onClick={backFromConfirm}
                            >
                                BACK
                            </button>
                            <button
                                type="button"
                                className="a11y-confirm__btn a11y-confirm__btn--reset"
                                onClick={() => {
                                    reset();
                                    toast.success(RESET_DONE.title, RESET_DONE.message);
                                    // back on the settings, focus returns to RESET as with BACK
                                    returnToReset.current = true;
                                    setConfirmReset(false);
                                }}
                            >
                                RESET
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div
                            ref={bodyRef}
                            className="a11y-modal__body hide-native-scrollbar"
                            role="region"
                            aria-label="Settings"
                            tabIndex={0}
                        >
                            <div className="a11y-row">
                                <span className="a11y-row__label a11y-row__label--start">
                                    FONT SIZE: {fontSize}
                                </span>
                                <button
                                    ref={(el) => {
                                        adjustButtons.current.fontSize = el;
                                    }}
                                    type="button"
                                    className="a11y-toggle"
                                    aria-label={`Adjust font size, currently ${fontSize}`}
                                    aria-haspopup="dialog"
                                    onClick={() => startAdjusting("fontSize")}
                                >
                                    ADJUST
                                </button>
                            </div>

                            <div className="a11y-row">
                                <span className="a11y-row__label">
                                    <label htmlFor="a11y-contrast">CONTRAST</label>
                                    {/* Current value. Hidden from screen readers, which already
                                        hear it from the slider itself. */}
                                    <span aria-hidden="true">
                                        : <span className="a11y-row__value">{contrast}</span>
                                    </span>
                                </span>
                                <input
                                    id="a11y-contrast"
                                    type="range"
                                    className="a11y-slider"
                                    min={CONTRAST.min}
                                    max={CONTRAST.max}
                                    value={contrast}
                                    onChange={(e) => update("contrast", Number(e.target.value))}
                                />
                            </div>

                            <div className="a11y-row">
                                <span className="a11y-row__label a11y-row__label--start">
                                    BUTTON SIZE: {buttonSize}
                                </span>
                                <button
                                    ref={(el) => {
                                        adjustButtons.current.buttonSize = el;
                                    }}
                                    type="button"
                                    className="a11y-toggle"
                                    aria-label={`Adjust button size, currently ${buttonSize}`}
                                    aria-haspopup="dialog"
                                    onClick={() => startAdjusting("buttonSize")}
                                >
                                    ADJUST
                                </button>
                            </div>

                            <div className="a11y-row">
                                <span className="a11y-row__label">
                                    <label htmlFor="a11y-brightness">BRIGHTNESS</label>
                                    {/* Current value. Hidden from screen readers, which already
                                        hear it from the slider itself. */}
                                    <span aria-hidden="true">
                                        : <span className="a11y-row__value">{brightness}</span>
                                    </span>
                                </span>
                                <input
                                    id="a11y-brightness"
                                    type="range"
                                    className="a11y-slider"
                                    min={BRIGHTNESS.min}
                                    max={BRIGHTNESS.max}
                                    value={brightness}
                                    onChange={(e) => update("brightness", Number(e.target.value))}
                                />
                            </div>

                            <div className="a11y-row">
                                <span className="a11y-row__label a11y-row__label--start">
                                    <span id="a11y-narrator-label">NARRATOR MODE</span>
                                    {/* Always shows the current state. Hidden from screen readers,
                                        which already hear it from the switch's on/off state. */}
                                    <span aria-hidden="true">: {narrator ? "ON" : "OFF"}</span>
                                </span>
                                {/* On/off switch: the knob slides along the track and says what
                                    pressing it will do. Screen readers hear "Narrator mode,
                                    switch, off/on". */}
                                <button
                                    type="button"
                                    role="switch"
                                    className="a11y-switch"
                                    aria-labelledby="a11y-narrator-label"
                                    aria-checked={narrator}
                                    onClick={() => update("narrator", !narrator)}
                                >
                                    <span className="a11y-switch__knob" aria-hidden="true">
                                        {narrator ? "TURN OFF" : "TURN ON"}
                                    </span>
                                </button>
                            </div>

                            <div className="a11y-row">
                                <button
                                    type="button"
                                    className="a11y-step"
                                    aria-label="Decrease sensitivity"
                                    {...limit(sensitivity <= SENSITIVITY.min, () => changeSensitivity(-SENSITIVITY.step))}
                                >
                                    LESS <MinusIcon className="a11y-step__icon" />
                                </button>
                                <span className="a11y-row__label" aria-live="polite">
                                    SENSITIVITY: {sensitivity}
                                </span>
                                <button
                                    type="button"
                                    className="a11y-step"
                                    aria-label="Increase sensitivity"
                                    {...limit(sensitivity >= SENSITIVITY.max, () => changeSensitivity(SENSITIVITY.step))}
                                >
                                    MORE <PlusIcon className="a11y-step__icon" />
                                </button>
                            </div>

                            <div className="a11y-row">
                                <span id="a11y-reset-label" className="a11y-row__label a11y-row__label--start">
                                    RESET TO DEFAULT
                                </span>
                                <button
                                    type="button"
                                    className="a11y-toggle a11y-reset"
                                    aria-labelledby="a11y-reset-label"
                                    ref={resetButtonRef}
                                    onClick={() => setConfirmReset(true)}
                                >
                                    RESET
                                </button>
                            </div>
                        </div>
                        <Scrollbar targetRef={bodyRef} />
                    </>
                )}
            </div>

            {adjusting && <AdjustSizeScreen setting={adjusting} onDone={() => setAdjusting(null)} />}
        </dialog>,
        document.body,
    );
}
