import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import Scrollbar from "./Scrollbar";
import OptionsDropdown from "./OptionsDropdown";
import "./SubtitleSettingsModal.css";

export const LANGUAGES = ["ENGLISH", "SPANISH", "FRENCH", "GERMAN"] as const;
export type Language = (typeof LANGUAGES)[number];

export const SUBTITLE_COLORS = ["WHITE", "YELLOW", "BLACK", "CYAN", "GREEN"] as const;
export type SubtitleColor = (typeof SUBTITLE_COLORS)[number];

/*
 * Subtitle fonts: every option is chosen for low vision and older viewers.
 *   ATKINSON       Atkinson Hyperlegible Next: made by the Braille Institute
 *                  for low-vision readers; look-alike letters (I l 1, O 0) differ
 *   ATKINSON BOLD  the same, with heavier strokes for very low vision
 *   LEXEND         wide letter spacing, made to reduce visual stress
 *   ANDIKA         SIL: simple, unambiguous letter shapes
 *   INCLUSIVE      Inclusive Sans: open shapes, clearly distinct characters
 * Loaded from Google Fonts in index.html.
 */
export const SUBTITLE_FONTS = ["ATKINSON", "ATKINSON BOLD", "LEXEND", "ANDIKA", "INCLUSIVE"] as const;
export type SubtitleFont = (typeof SUBTITLE_FONTS)[number];

export const CC_BACKGROUNDS = ["WHITE", "BLACK", "DARK BLUE", "TRANSPARENT"] as const;
export type CCBackground = (typeof CC_BACKGROUNDS)[number];

export const SUBTITLE_COLOR_VALUES: Record<SubtitleColor, string> = {
    WHITE: "#ffffff",
    YELLOW: "#ffeb3b",
    BLACK: "#071f35",
    CYAN: "#00e5ff",
    GREEN: "#76ff03",
};

export const CC_BACKGROUND_VALUES: Record<CCBackground, string> = {
    WHITE: "rgba(255, 255, 255, 0.9)",
    BLACK: "rgba(0, 0, 0, 0.85)",
    "DARK BLUE": "rgba(7, 31, 53, 0.92)",
    TRANSPARENT: "transparent",
};

const FONT_FALLBACK = "Verdana, Tahoma, system-ui, sans-serif";

/** Font family + weight for each option (medium weight reads better than regular). */
export const SUBTITLE_FONT_STYLES: Record<SubtitleFont, CSSProperties> = {
    ATKINSON: { fontFamily: `"Atkinson Hyperlegible Next", ${FONT_FALLBACK}`, fontWeight: 500 },
    "ATKINSON BOLD": { fontFamily: `"Atkinson Hyperlegible Next", ${FONT_FALLBACK}`, fontWeight: 700 },
    LEXEND: { fontFamily: `"Lexend", ${FONT_FALLBACK}`, fontWeight: 500 },
    ANDIKA: { fontFamily: `"Andika", ${FONT_FALLBACK}`, fontWeight: 400 },
    INCLUSIVE: { fontFamily: `"Inclusive Sans", ${FONT_FALLBACK}`, fontWeight: 500 },
};

export type SubtitleSettingsState = {
    closedCaptions: boolean;
    language: Language;
    subtitleColor: SubtitleColor;
    subtitleFont: SubtitleFont;
    ccBackground: CCBackground;
};

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettingsState = {
    closedCaptions: true,
    language: "ENGLISH",
    subtitleColor: "WHITE",
    subtitleFont: "ATKINSON",
    ccBackground: "WHITE",
};

type Props = {
    open: boolean;
    onClose: () => void;
    settings: SubtitleSettingsState;
    onChange: <K extends keyof SubtitleSettingsState>(
        key: K,
        val: SubtitleSettingsState[K],
    ) => void;
    onReset?: () => void;
};

export default function SubtitleSettingsModal({ open, onClose, settings, onChange, onReset }: Props) {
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

    const handleClose = () => {
        setConfirmReset(false);
        onClose();
    };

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

    // Helpers to cycle through the CHANGE lists (LANGUAGE and FONT use dropdowns)
    const nextColor = () => {
        const idx = SUBTITLE_COLORS.indexOf(settings.subtitleColor);
        onChange("subtitleColor", SUBTITLE_COLORS[(idx + 1) % SUBTITLE_COLORS.length]);
    };

    const nextCCBackground = () => {
        const idx = CC_BACKGROUNDS.indexOf(settings.ccBackground);
        onChange("ccBackground", CC_BACKGROUNDS[(idx + 1) % CC_BACKGROUNDS.length]);
    };

    const handleConfirmReset = () => {
        if (onReset) {
            onReset();
        } else {
            (Object.keys(DEFAULT_SUBTITLE_SETTINGS) as (keyof SubtitleSettingsState)[]).forEach((k) => {
                onChange(k, DEFAULT_SUBTITLE_SETTINGS[k]);
            });
        }
        setConfirmReset(false);
    };

    return createPortal(
        <dialog
            ref={dialogRef}
            className="sub-modal"
            aria-labelledby="sub-modal-title"
            onClose={handleClose}
        >
            <div className="sub-modal__header">
                <h2 id="sub-modal-title" className="visually-hidden">
                    Subtitle Settings
                </h2>
                <button type="button" className="sub-modal__close" onClick={handleClose}>
                    CLOSE
                </button>
            </div>

            <div className="sub-modal__content">
                {confirmReset ? (
                    <div className="sub-confirm" role="alertdialog" aria-labelledby="sub-confirm-msg">
                        <p id="sub-confirm-msg" className="sub-confirm__text">
                            Are you sure you want to reset your subtitle settings back to default values? This
                            action is <strong>IRREVERSIBLE.</strong>
                        </p>
                        <div className="sub-confirm__actions">
                            <button
                                type="button"
                                className="sub-confirm__btn sub-confirm__btn--back"
                                autoFocus
                                onClick={backFromConfirm}
                            >
                                BACK
                            </button>
                            <button
                                type="button"
                                className="sub-confirm__btn sub-confirm__btn--reset"
                                onClick={handleConfirmReset}
                            >
                                RESET
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div
                            ref={bodyRef}
                            className="sub-modal__body hide-native-scrollbar"
                            role="region"
                            aria-label="Subtitle Options"
                            tabIndex={0}
                        >
                            {/* Row 1: CLOSED CAPTIONS */}
                            <div className="sub-modal__row sub-modal__row--cc">
                                {/* Label spells out the state, like NARRATOR MODE in the
                                    accessibility pop-up. The ": ON/OFF" part is hidden from
                                    screen readers, which hear it from the switch itself. */}
                                <span className="sub-modal__label">
                                    <span id="sub-cc-label">CLOSED CAPTIONS</span>
                                    <span aria-hidden="true">: {settings.closedCaptions ? "ON" : "OFF"}</span>
                                </span>
                                <button
                                    type="button"
                                    role="switch"
                                    className="sub-modal__switch"
                                    aria-labelledby="sub-cc-label"
                                    aria-checked={settings.closedCaptions}
                                    onClick={() => onChange("closedCaptions", !settings.closedCaptions)}
                                >
                                    <span className="sub-modal__switch-knob" aria-hidden="true">
                                        {settings.closedCaptions ? "TURN OFF" : "TURN ON"}
                                    </span>
                                </button>
                            </div>

                            {/* Row 2: LANGUAGE */}
                            <div className="sub-modal__row">
                                <span className="sub-modal__label">LANGUAGE</span>
                                <OptionsDropdown
                                    label="Language"
                                    value={settings.language}
                                    options={LANGUAGES}
                                    onChange={(v) => onChange("language", v)}
                                />
                            </div>

                            {/* Row 3: SUBTITLE COLOR */}
                            <div className="sub-modal__row">
                                <span className="sub-modal__label">SUBTITLE COLOR</span>
                                <button
                                    type="button"
                                    className="sub-modal__split-btn"
                                    onClick={nextColor}
                                    aria-label={`Subtitle color: ${settings.subtitleColor}. Click to change.`}
                                >
                                    <span className="sub-modal__split-display">
                                        <span>{settings.subtitleColor}</span>
                                        <span
                                            className="sub-modal__swatch"
                                            style={{
                                                backgroundColor:
                                                    SUBTITLE_COLOR_VALUES[settings.subtitleColor],
                                            }}
                                        />
                                    </span>
                                    <span className="sub-modal__split-action">CHANGE</span>
                                </button>
                            </div>

                            {/* Row 4: SUBTITLE FONT */}
                            <div className="sub-modal__row">
                                <span className="sub-modal__label">SUBTITLE FONT</span>
                                <OptionsDropdown
                                    label="Subtitle font"
                                    value={settings.subtitleFont}
                                    options={SUBTITLE_FONTS}
                                    onChange={(v) => onChange("subtitleFont", v)}
                                    optionStyle={(font) => SUBTITLE_FONT_STYLES[font]}
                                />
                            </div>

                            {/* Row 5: CC BACKGROUND */}
                            <div className="sub-modal__row">
                                <span className="sub-modal__label">CC BACKGROUND</span>
                                <button
                                    type="button"
                                    className="sub-modal__split-btn"
                                    onClick={nextCCBackground}
                                    aria-label={`Caption background: ${settings.ccBackground}. Click to change.`}
                                >
                                    <span className="sub-modal__split-display">
                                        <span>{settings.ccBackground}</span>
                                        <span
                                            className="sub-modal__swatch"
                                            style={{
                                                backgroundColor:
                                                    CC_BACKGROUND_VALUES[settings.ccBackground],
                                            }}
                                        />
                                    </span>
                                    <span className="sub-modal__split-action">CHANGE</span>
                                </button>
                            </div>

                            {/* Row 6: RESET TO DEFAULT */}
                            <div className="sub-modal__row">
                                <span id="sub-reset-label" className="sub-modal__label">
                                    RESET TO DEFAULT
                                </span>
                                <button
                                    type="button"
                                    className="sub-modal__reset-btn"
                                    aria-labelledby="sub-reset-label"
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
        </dialog>,
        document.body,
    );
}
