import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MOVIES, type Movie } from "../constants";
import { PlayIcon, PauseIcon } from "../components/Icons";
import AccessibilityModal from "../components/AccessibilityModal";
import SubtitleSettingsModal, {
    type SubtitleSettingsState,
    DEFAULT_SUBTITLE_SETTINGS,
    SUBTITLE_COLOR_VALUES,
    SUBTITLE_FONT_VALUES,
    CC_BACKGROUND_VALUES,
    type Language,
} from "../components/SubtitleSettingsModal";
import "./WatchView.css";

/*
 * WatchView – the full-screen video player at /watch/:id.
 *
 * Implements the exact design from the mockup:
 *   • Top-left: BACK button
 *   • Top-right: NEXT EPISODE button
 *   • Center: Underlined subtitle sentence in a box + [A^] and [Aˇ] size buttons
 *   • Player row: Rounded pill Play/Pause button + custom scrubber with rectangular thumb
 *   • Bottom row: HELP (opens accessibility options), BACK 15 SECONDS, FORWARD 15 SECONDS, SUBTITLE SETTINGS
 */

const DURATION = 120;
const SKIP = 15;

const SUBTITLE_LINES: { start: number; end: number; text: Record<Language, string> }[] = [
    {
        start: 0,
        end: 12,
        text: {
            ENGLISH: "This a subtitle sentence",
            SPANISH: "Esta es una frase de subtítulo",
            FRENCH: "Ceci est une phrase de sous-titre",
            GERMAN: "Dies ist ein Untertitelsatz",
        },
    },
    {
        start: 12,
        end: 24,
        text: {
            ENGLISH: "Welcome to the accessible movie player",
            SPANISH: "Bienvenido al reproductor accesible",
            FRENCH: "Bienvenue sur le lecteur accessible",
            GERMAN: "Willkommen beim barrierefreien Player",
        },
    },
    {
        start: 24,
        end: 38,
        text: {
            ENGLISH: "Enjoy the show with fully adjustable controls",
            SPANISH: "Disfruta del espectáculo con controles ajustables",
            FRENCH: "Profitez du spectacle avec des commandes réglables",
            GERMAN: "Genießen Sie die Show mit anpassbaren Bedienelementen",
        },
    },
    {
        start: 38,
        end: 52,
        text: {
            ENGLISH: "You can increase or decrease subtitle size anytime",
            SPANISH: "Puedes cambiar el tamaño del subtítulo en cualquier momento",
            FRENCH: "Vous pouvez modifier la taille des sous-titres à tout moment",
            GERMAN: "Sie können die Untertitelgröße jederzeit anpassen",
        },
    },
    {
        start: 52,
        end: 68,
        text: {
            ENGLISH: "Use the skip buttons to jump fifteen seconds",
            SPANISH: "Usa los botones para saltar quince segundos",
            FRENCH: "Utilisez les boutons pour sauter quinze secondes",
            GERMAN: "Verwenden Sie die Tasten, um 15 Sekunden zu springen",
        },
    },
    {
        start: 68,
        end: 84,
        text: {
            ENGLISH: "Press HELP if you need assistance at any point",
            SPANISH: "Presiona AYUDA si necesitas asistencia",
            FRENCH: "Appuyez sur AIDE si vous avez besoin d'aide",
            GERMAN: "Drücken Sie HILFE, wenn Sie Unterstützung benötigen",
        },
    },
    {
        start: 84,
        end: 100,
        text: {
            ENGLISH: "Toggle subtitle options in settings",
            SPANISH: "Cambia las opciones de subtítulos en ajustes",
            FRENCH: "Modifiez les options de sous-titres dans les paramètres",
            GERMAN: "Untertiteloptionen in den Einstellungen anpassen",
        },
    },
    {
        start: 100,
        end: 120,
        text: {
            ENGLISH: "Thank you for watching",
            SPANISH: "Gracias por ver",
            FRENCH: "Merci d'avoir regardé",
            GERMAN: "Vielen Dank fürs Zuschauen",
        },
    },
];

export default function WatchView() {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();

    // Default to the first movie ("despicable-me") if not specified or matched.
    const movieIndex = MOVIES.findIndex((m) => m.id === id);
    const movie: Movie = movieIndex >= 0 ? MOVIES[movieIndex] : MOVIES[0];

    // --- Simulated playback state ---
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(42); // Default to a position mid-way like the mockup
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (playing) {
            intervalRef.current = setInterval(() => {
                setCurrentTime((t) => {
                    if (t >= DURATION) {
                        setPlaying(false);
                        return DURATION;
                    }
                    return t + 0.25;
                });
            }, 250);
        }
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [playing]);

    const togglePlay = () => setPlaying((p) => !p);

    const skip = useCallback((delta: number) => {
        setCurrentTime((t) => Math.max(0, Math.min(DURATION, t + delta)));
    }, []);

    const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
        setCurrentTime(Number(e.target.value));
    };

    // --- Subtitle state ---
    const [subtitleSize, setSubtitleSize] = useState(1);
    const [subtitleSettingsOpen, setSubtitleSettingsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);

    // Subtitle customization options matching the mockup
    const [subSettings, setSubSettings] = useState<SubtitleSettingsState>({
        closedCaptions: true,
        language: "ENGLISH",
        subtitleColor: "WHITE",
        subtitleFont: "ACTOR",
        ccBackground: "WHITE",
    });

    const growSubtitle = () => setSubtitleSize((s) => Math.min(2.2, +(s + 0.15).toFixed(2)));
    const shrinkSubtitle = () => setSubtitleSize((s) => Math.max(0.6, +(s - 0.15).toFixed(2)));

    const currentSub = SUBTITLE_LINES.find(
        (s) => currentTime >= s.start && currentTime < s.end,
    ) ?? SUBTITLE_LINES[0];

    // --- Next episode ---
    const nextIndex = (movieIndex + 1) % MOVIES.length;
    const handleNextEpisode = () => {
        setPlaying(false);
        setCurrentTime(0);
        navigate(`/watch/${MOVIES[nextIndex].id}`);
    };

    const progress = DURATION > 0 ? (currentTime / DURATION) * 100 : 0;

    // Calculate legible text styling based on user selections
    const textColor = SUBTITLE_COLOR_VALUES[subSettings.subtitleColor];
    const bgColor = CC_BACKGROUND_VALUES[subSettings.ccBackground];
    const isBothWhite = subSettings.subtitleColor === "WHITE" && subSettings.ccBackground === "WHITE";

    return (
        <div className="watch-view" role="region" aria-label={`Watching: ${movie.title}`}>
            {/* Background poster simulating video frame */}
            <img
                className="watch-view__bg"
                src={movie.image}
                alt=""
                aria-hidden="true"
            />

            {/* Overlay with UI controls matching the mockup */}
            <div className="watch-view__overlay">
                {/* Top Bar */}
                <header className="watch-view__top">
                    <button
                        type="button"
                        className="watch-view__btn watch-view__btn--back"
                        onClick={() => navigate(-1)}
                        aria-label="Back"
                    >
                        BACK
                    </button>
                    <button
                        type="button"
                        className="watch-view__btn watch-view__btn--next-ep"
                        onClick={handleNextEpisode}
                        aria-label="Next episode"
                    >
                        NEXT EPISODE
                    </button>
                </header>

                {/* Subtitle Display & Font Size Buttons */}
                {subSettings.closedCaptions && (
                    <div className="watch-view__subtitle-area">
                        <div
                            className="watch-view__subtitle-box"
                            style={{
                                backgroundColor: bgColor,
                            }}
                        >
                            <span
                                className="watch-view__subtitle-text"
                                style={{
                                    fontSize: `calc(3.2rem * ${subtitleSize})`,
                                    color: isBothWhite ? "var(--dark)" : textColor,
                                    fontFamily: SUBTITLE_FONT_VALUES[subSettings.subtitleFont],
                                    textDecorationColor: isBothWhite ? "var(--dark)" : textColor,
                                    textShadow:
                                        !isBothWhite && subSettings.ccBackground === "TRANSPARENT"
                                            ? "0 0.1rem 0.3rem rgba(0,0,0,0.9)"
                                            : "none",
                                }}
                                aria-live="polite"
                            >
                                {currentSub.text[subSettings.language]}
                            </span>
                        </div>
                        <button
                            type="button"
                            className="watch-view__font-btn"
                            aria-label="Increase subtitle size"
                            title="Increase subtitle size"
                            onClick={growSubtitle}
                        >
                            <span className="watch-view__font-glyph">
                                A<sup className="watch-view__font-sup">^</sup>
                            </span>
                        </button>
                        <button
                            type="button"
                            className="watch-view__font-btn"
                            aria-label="Decrease subtitle size"
                            title="Decrease subtitle size"
                            onClick={shrinkSubtitle}
                        >
                            <span className="watch-view__font-glyph">
                                A<sup className="watch-view__font-sup">ˇ</sup>
                            </span>
                        </button>
                    </div>
                )}

                {/* Bottom Player Section */}
                <div className="watch-view__bottom-section">
                    {/* Scrubber & Play Bar */}
                    <div className="watch-view__playbar">
                        <button
                            type="button"
                            className="watch-view__play-btn"
                            aria-label={playing ? "Pause" : "Play"}
                            onClick={togglePlay}
                        >
                            {playing ? (
                                <PauseIcon className="watch-view__play-icon" />
                            ) : (
                                <PlayIcon className="watch-view__play-icon" />
                            )}
                        </button>

                        <div className="watch-view__scrubber-container">
                            <input
                                type="range"
                                className="watch-view__scrubber"
                                min={0}
                                max={DURATION}
                                step={0.25}
                                value={currentTime}
                                onChange={handleScrub}
                                aria-label="Seek video position"
                                aria-valuetext={`${Math.floor(currentTime)} seconds of ${DURATION}`}
                                style={
                                    {
                                        "--progress": `${progress}%`,
                                    } as React.CSSProperties
                                }
                            />
                        </div>
                    </div>

                    {/* Bottom Action Buttons */}
                    <div className="watch-view__bottom-row">
                        <button
                            type="button"
                            className="watch-view__btn watch-view__btn--help"
                            aria-haspopup="dialog"
                            onClick={() => setHelpOpen(true)}
                            aria-label="Help and Accessibility Settings"
                        >
                            HELP
                        </button>
                        <div className="watch-view__bottom-actions">
                            <button
                                type="button"
                                className="watch-view__btn watch-view__btn--action"
                                onClick={() => skip(-SKIP)}
                                aria-label="Back 15 seconds"
                            >
                                <span>BACK 15</span>
                                <span>SECONDS</span>
                            </button>
                            <button
                                type="button"
                                className="watch-view__btn watch-view__btn--action"
                                onClick={() => skip(SKIP)}
                                aria-label="Forward 15 seconds"
                            >
                                <span>FORWARD 15</span>
                                <span>SECONDS</span>
                            </button>
                            <button
                                type="button"
                                className="watch-view__btn watch-view__btn--action"
                                aria-haspopup="dialog"
                                onClick={() => setSubtitleSettingsOpen(true)}
                                aria-label="Subtitle settings"
                            >
                                <span>SUBTITLE</span>
                                <span>SETTINGS</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Subtitle Settings Dialog */}
                <SubtitleSettingsModal
                    open={subtitleSettingsOpen}
                    onClose={() => setSubtitleSettingsOpen(false)}
                    settings={subSettings}
                    onChange={(key, val) => setSubSettings((s) => ({ ...s, [key]: val }))}
                    onReset={() => {
                        setSubSettings(DEFAULT_SUBTITLE_SETTINGS);
                        setSubtitleSize(1);
                    }}
                />

                {/* Accessibility Settings Modal triggered by HELP */}
                <AccessibilityModal open={helpOpen} onClose={() => setHelpOpen(false)} />
            </div>
        </div>
    );
}
