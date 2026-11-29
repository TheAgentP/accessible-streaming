import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Scrollbar from "./Scrollbar";
import "./SubtitleSettingsModal.css";

export const LANGUAGES = ["ENGLISH", "SPANISH", "FRENCH", "GERMAN"] as const;
export type Language = (typeof LANGUAGES)[number];

export const SUBTITLE_COLORS = ["WHITE", "YELLOW", "BLACK", "CYAN", "GREEN"] as const;
export type SubtitleColor = (typeof SUBTITLE_COLORS)[number];

export const SUBTITLE_FONTS = ["ACTOR", "BIORHYME", "SERIF", "SANS-SERIF", "MONOSPACE"] as const;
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

export const SUBTITLE_FONT_VALUES: Record<SubtitleFont, string> = {
    ACTOR: "'Actor', 'Segoe UI', system-ui, sans-serif",
    BIORHYME: "var(--display)",
    SERIF: "Georgia, serif",
    "SANS-SERIF": "system-ui, -apple-system, sans-serif",
    MONOSPACE: "'Courier New', Courier, monospace",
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
    subtitleFont: "ACTOR",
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

    // Helpers to cycle through the options lists
    const nextLanguage = () => {
        const idx = LANGUAGES.indexOf(settings.language);
        onChange("language", LANGUAGES[(idx + 1) % LANGUAGES.length]);
    };

    const nextColor = () => {
        const idx = SUBTITLE_COLORS.indexOf(settings.subtitleColor);
        onChange("subtitleColor", SUBTITLE_COLORS[(idx + 1) % SUBTITLE_COLORS.length]);
    };

    const nextFont = () => {
        const idx = SUBTITLE_FONTS.indexOf(settings.subtitleFont);
        onChange("subtitleFont", SUBTITLE_FONTS[(idx + 1) % SUBTITLE_FONTS.length]);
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
                            Are you sure you want to reset your settings back to default values? this action is{" "}
                            <strong>IRREVERSIBLE.</strong>
                        </p>
                        <div className="sub-confirm__actions">
                            <button
                                type="button"
                                className="sub-confirm__btn sub-confirm__btn--back"
                                onClick={() => setConfirmReset(false)}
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
                            <div className="sub-modal__row">
                                <span className="sub-modal__label">CLOSED CAPTIONS</span>
                                <button
                                    type="button"
                                    role="switch"
                                    className="sub-modal__switch"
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
                                <button
                                    type="button"
                                    className="sub-modal__split-btn"
                                    onClick={nextLanguage}
                                    aria-label={`Language: ${settings.language}. Click to change.`}
                                >
                                    <span className="sub-modal__split-display">{settings.language}</span>
                                    <span className="sub-modal__split-action">
                                        OPTIONS <span className="sub-modal__caret">∨</span>
                                    </span>
                                </button>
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
                                <button
                                    type="button"
                                    className="sub-modal__split-btn"
                                    onClick={nextFont}
                                    aria-label={`Subtitle font: ${settings.subtitleFont}. Click to change.`}
                                >
                                    <span
                                        className="sub-modal__split-display"
                                        style={{
                                            fontFamily: SUBTITLE_FONT_VALUES[settings.subtitleFont],
                                        }}
                                    >
                                        {settings.subtitleFont}
                                    </span>
                                    <span className="sub-modal__split-action">
                                        OPTIONS <span className="sub-modal__caret">∨</span>
                                    </span>
                                </button>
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
