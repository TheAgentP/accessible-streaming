import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type KeyboardEvent,
    type SyntheticEvent,
} from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { MOVIES, movieHeading, type Movie } from "../constants";
import { PlayIcon, PauseIcon, FontUpIcon, FontDownIcon } from "../components/Icons";
import AccessibilityModal from "../components/AccessibilityModal";
import SubtitleSettingsModal, {
    type SubtitleSettingsState,
    DEFAULT_SUBTITLE_SETTINGS,
    SUBTITLE_COLOR_VALUES,
    SUBTITLE_FONT_STYLES,
    CC_BACKGROUND_VALUES,
    type Language,
    type SubtitleFont,
} from "../components/SubtitleSettingsModal";
import { useToast } from "../components/toast";
import { CANT_PLAY } from "../components/useWatchMovie";
import { isShortcutPress, openPopups } from "../components/shortcuts";
import { cueAt, useSubtitleFile } from "../components/subtitleFiles";
import "./WatchView.css";

/*
 * WatchView: the full-screen video player at /watch/:id, built to the 16:9
 * "Watch View" mockup (sizes in rem = 1% of window width, so it looks the same
 * at 1920x1080 and 3840x2160):
 *   • Top bar (dark band): BACK, the movie title, and A^ / Aˇ on the right (NEXT EPISODE
 *     left out: movies only for now)
 *   • Subtitle line (up to 90% of the screen wide); its [A^] [Aˇ] size
 *     buttons sit at the right of the top bar, above it
 *   • Play bar (dark band): pill play/pause button + scrubber
 *   • Bottom row: HELP, BACK 15 SECONDS, FORWARD 15 SECONDS, SUBTITLE SETTINGS
 *
 * Video: plays public/videos/<movie id>.mp4 with subtitles from
 * public/subtitles/<movie id>.<en|es|fr|de>.vtt (or .srt). If the movie has no
 * video file, it falls back to the movie image with simulated playback and
 * the placeholder subtitles below.
 *
 * Controls auto-hide: while the video plays, they fade out after the viewer
 * stops moving the mouse (or touching / pressing keys) for HIDE_AFTER_MS, and
 * come back on the next movement. The subtitle line itself always stays.
 */

/** Length of the simulated playback (no video file): a feature-length 1 h 35 min. */
const SIMULATED_DURATION = 95 * 60;

/** Where a movie's video lives (public/videos/). */
const videoUrl = (movieId: string) => `/videos/${movieId}.mp4`;
const SKIP = 15;
/** Arrow keys on the scrubber move this many seconds. */
const KEY_SEEK = 5;
/** Idle time before the controls fade out while playing. */
const HIDE_AFTER_MS = 3000;
/**
 * Clicks on the controls only count once they've been visible this long
 * (a little longer than their 0.3s fade-in). Until then a click just brings
 * them back, so you can't press a button you can't see yet.
 */
const REVEAL_GRACE_MS = 400;
/** Subtitle size (A^ / Aˇ), as a multiple of the normal 5.2rem. */
const SUBTITLE_SIZE = { min: 0.6, step: 0.1, default: 0.8 } as const;
/**
 * Largest subtitle size per font: the biggest size where every subtitle line
 * (all four languages, up to 90% of the screen wide) still fits on two lines,
 * and two lines still fit between the top bar and the play bar. Measured;
 * wider fonts get a lower limit.
 */
const SUBTITLE_MAX_BY_FONT: Record<SubtitleFont, number> = {
    ATKINSON: 1.1,
    "ATKINSON BOLD": 1.1,
    LEXEND: 1.0,
    ANDIKA: 1.1,
    INCLUSIVE: 1.0,
};

/** h:mm:ss (or m:ss under an hour), for screen readers. */
function formatTime(totalSeconds: number): string {
    const s = Math.floor(totalSeconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/**
 * On-screen clock for the time tracker: "00:00" for videos under an hour, or
 * "0:00:00" when the video is an hour or longer, so both sides line up.
 */
function formatClock(seconds: number, total: number): string {
    const s = Math.floor(seconds);
    const h = Math.floor(s / 3600);
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return total >= 3600 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * BioRhyme's digits have different widths, so a ticking clock would wobble.
 * Each digit gets its own fixed-width slot (see .watch-view__digit).
 */
function FixedDigits({ text }: { text: string }) {
    return (
        <>
            {text.split("").map((ch, i) =>
                /\d/.test(ch) ? (
                    <span key={i} className="watch-view__digit">
                        {ch}
                    </span>
                ) : (
                    ch
                ),
            )}
        </>
    );
}

/*
 * Sizes are in rem (1% of window width), which fits 16:9 and taller windows.
 * On windows wider than 16:9 (e.g. 21:9 ultrawide) that would be too tall,
 * so the controls are zoomed down to fit the height: 1 at 16:9 or taller.
 */
function subscribeResize(onChange: () => void) {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
}
const getFitScale = () => Math.min(1, (window.innerHeight * 16) / 9 / window.innerWidth);
const getFitScaleServer = () => 1;

/* Placeholder subtitles for the simulated playback (no video file): this
   2-minute script repeats for the whole length. */
const SUBTITLE_CYCLE = 120;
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

    // Default to the first movie if the id isn't found.
    const movieIndex = MOVIES.findIndex((m) => m.id === id);
    const movie: Movie = movieIndex >= 0 ? MOVIES[movieIndex] : MOVIES[0];

    // A movie that can't be played (e.g. opened by its address): go back to
    // the page the viewer came from, or Home if they arrived here first, and
    // explain with an error toast. (Never "back" out of the app entirely.)
    const toast = useToast();
    const cameFromApp = useLocation().key !== "default";
    const bounced = useRef(false); // once only (React dev mode runs effects twice)
    useEffect(() => {
        if (!movie.unplayable || bounced.current) return;
        bounced.current = true;
        toast.error(CANT_PLAY.title, CANT_PLAY.message);
        if (cameFromApp) navigate(-1);
        else navigate("/", { replace: true });
    }, [movie, navigate, toast, cameFromApp]);

    // --- Playback: the movie's video, or simulated if it has none ---
    const videoRef = useRef<HTMLVideoElement>(null);
    // The video is tried first; if it can't load (no file), this movie falls
    // back to the image + simulated playback.
    const [videoFailedFor, setVideoFailedFor] = useState<string | null>(null);
    const hasVideo = videoFailedFor !== movie.id;
    const [videoDuration, setVideoDuration] = useState(0);
    const duration = hasVideo ? videoDuration : SIMULATED_DURATION;

    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);

    // Simulated playback only (a real video reports its own time)
    useEffect(() => {
        if (hasVideo || !playing) return;
        const interval = setInterval(() => {
            setCurrentTime((t) => {
                if (t >= SIMULATED_DURATION) {
                    setPlaying(false);
                    return SIMULATED_DURATION;
                }
                return t + 0.25;
            });
        }, 250);
        return () => clearInterval(interval);
    }, [hasVideo, playing]);

    // Subtitles only appear once PLAY has been pressed for this movie
    const [startedFor, setStartedFor] = useState<string | null>(null);
    const hasStarted = startedFor === movie.id;

    const togglePlay = () => {
        setStartedFor(movie.id);
        const video = videoRef.current;
        if (!hasVideo || !video) {
            setPlaying((p) => !p);
            return;
        }
        // `playing` follows the video's own play / pause events
        if (video.paused) video.play().catch(() => setPlaying(false));
        else video.pause();
    };

    /** Jump to a time (scrubber). */
    const seekTo = (time: number) => {
        const t = Math.max(0, Math.min(duration, time));
        if (hasVideo && videoRef.current) videoRef.current.currentTime = t;
        setCurrentTime(t);
    };

    /** Jump by some seconds (BACK / FORWARD 15, arrow keys). */
    const skip = useCallback(
        (delta: number) => {
            const video = videoRef.current;
            if (hasVideo && video) {
                const t = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
                video.currentTime = t;
                setCurrentTime(t);
                return;
            }
            setCurrentTime((t) => Math.max(0, Math.min(SIMULATED_DURATION, t + delta)));
        },
        [hasVideo],
    );

    const handleScrubKey = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            skip(KEY_SEEK);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            skip(-KEY_SEEK);
        }
    };

    /*
     * Shortcuts (see components/shortcuts.ts), anywhere in Watch View:
     *   Space = play / pause, ← / → = back / forward 15 seconds (like the
     *   BACK 15 / FORWARD 15 buttons).
     * Not while a pop-up is open. Space on a focused button presses that
     * button instead (normal keyboard use); the focused scrubber keeps its
     * own finer 5-second arrow steps (it handles them first).
     */
    const keyActions = useRef({ togglePlay, skip });
    useEffect(() => {
        keyActions.current = { togglePlay, skip };
    });
    useEffect(() => {
        const onKey = (e: WindowEventMap["keydown"]) => {
            if (!isShortcutPress(e) || openPopups().length > 0) return;
            const target = e.target instanceof Element ? e.target : null;
            if (e.key === " ") {
                if (target?.closest("button, a[href], summary, [role='button'], [role='switch']")) return;
                e.preventDefault();
                keyActions.current.togglePlay();
            } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                keyActions.current.skip(e.key === "ArrowLeft" ? -SKIP : SKIP);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // --- Subtitles ---
    const [subtitleSize, setSubtitleSize] = useState<number>(SUBTITLE_SIZE.default);
    const [subtitleSettingsOpen, setSubtitleSettingsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);
    const [subSettings, setSubSettings] = useState<SubtitleSettingsState>(DEFAULT_SUBTITLE_SETTINGS);

    const subtitleMax = SUBTITLE_MAX_BY_FONT[subSettings.subtitleFont];
    const growSubtitle = () =>
        setSubtitleSize((s) => Math.min(subtitleMax, +(s + SUBTITLE_SIZE.step).toFixed(2)));
    const shrinkSubtitle = () =>
        setSubtitleSize((s) => Math.max(SUBTITLE_SIZE.min, +(s - SUBTITLE_SIZE.step).toFixed(2)));

    // Real video: the subtitle file's line for this moment (none between
    // lines, or if there's no file). Simulated: the repeating placeholders.
    const subtitleFile = useSubtitleFile(movie.id, subSettings.language, hasVideo);
    let subtitleText: string | null;
    if (hasVideo) {
        subtitleText = cueAt(subtitleFile.cues, currentTime)?.text ?? null;
    } else {
        const cycleTime = currentTime % SUBTITLE_CYCLE;
        const line =
            SUBTITLE_LINES.find((s) => cycleTime >= s.start && cycleTime < s.end) ?? SUBTITLE_LINES[0];
        subtitleText = line.text[subSettings.language];
    }

    const textColor = SUBTITLE_COLOR_VALUES[subSettings.subtitleColor];
    const bgColor = CC_BACKGROUND_VALUES[subSettings.ccBackground];
    // White text on the (default) white box would be invisible: use dark text.
    const isBothWhite = subSettings.subtitleColor === "WHITE" && subSettings.ccBackground === "WHITE";
    const subtitleTextColor = isBothWhite ? "var(--dark)" : textColor;

    // --- Auto-hiding controls ---
    const rootRef = useRef<HTMLDivElement>(null);
    const hideTimer = useRef<number | undefined>(undefined);
    const [recentlyActive, setRecentlyActive] = useState(true);

    useEffect(() => {
        const scheduleHide = () => {
            window.clearTimeout(hideTimer.current);
            // Hides even if the pointer is resting on a control (e.g. right
            // after clicking FORWARD 15 SECONDS); moving it brings them back.
            hideTimer.current = window.setTimeout(() => setRecentlyActive(false), HIDE_AFTER_MS);
        };
        const wake = () => {
            setRecentlyActive(true);
            scheduleHide();
        };

        scheduleHide();
        const events = ["mousemove", "pointerdown", "touchstart", "keydown", "wheel"] as const;
        events.forEach((type) => window.addEventListener(type, wake, { passive: true }));
        return () => {
            window.clearTimeout(hideTimer.current);
            events.forEach((type) => window.removeEventListener(type, wake));
        };
    }, []);

    // Controls stay up while paused or while a settings pop-up is open.
    const controlsVisible = recentlyActive || !playing || subtitleSettingsOpen || helpOpen;

    // When the controls last went from hidden to visible.
    const shownAt = useRef(0);
    const wasVisible = useRef(true);
    useLayoutEffect(() => {
        if (controlsVisible && !wasVisible.current) shownAt.current = performance.now();
        wasVisible.current = controlsVisible;
    }, [controlsVisible]);

    // Swallow mouse / touch presses on controls that are hidden or still fading
    // in. Keyboard presses (focus is visible) and pop-ups aren't affected.
    const guardHiddenPress = (e: SyntheticEvent) => {
        const fromKeyboard = e.type === "click" && (e.nativeEvent as MouseEvent).detail === 0;
        const justShown = performance.now() - shownAt.current < REVEAL_GRACE_MS;
        if (!fromKeyboard && (!controlsVisible || justShown)) {
            // Blocks the press itself (button click, scrubber drag)...
            e.preventDefault();
            // ...but lets pointerdown carry on to the window, where it wakes
            // the controls up.
            if (e.type === "click") e.stopPropagation();
        }
    };

    const fitScale = useSyncExternalStore(subscribeResize, getFitScale, getFitScaleServer);

    // Scrubber fill ends at the thumb's centre (0..1 position along the track)
    const scrubStyle = { "--p": duration > 0 ? currentTime / duration : 0 } as CSSProperties;

    return (
        <div
            ref={rootRef}
            className={`watch-view${controlsVisible ? "" : " watch-view--idle"}`}
            role="region"
            aria-label={`Watching: ${movie.title}`}
        >
            {hasVideo ? (
                // Keyed by movie: a new movie starts a fresh video element
                <video
                    key={movie.id}
                    ref={videoRef}
                    className="watch-view__bg watch-view__bg--video"
                    src={videoUrl(movie.id)}
                    poster={movie.image}
                    preload="metadata"
                    playsInline
                    aria-hidden="true"
                    onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration)}
                    onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                    onPlay={() => {
                        setStartedFor(movie.id);
                        setPlaying(true);
                    }}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                    onError={() => {
                        // No video for this movie: use the image + simulation
                        setVideoFailedFor(movie.id);
                        setPlaying(false);
                        setCurrentTime(0);
                    }}
                />
            ) : (
                // No video: the movie image stands in for the video frame
                <img className="watch-view__bg" src={movie.image} alt="" aria-hidden="true" />
            )}

            <div
                className="watch-view__overlay"
                style={{ zoom: fitScale }}
                onPointerDownCapture={guardHiddenPress}
                onClickCapture={guardHiddenPress}
            >
                <header className="watch-view__top" data-autohide>
                    <button
                        type="button"
                        className="watch-view__btn watch-view__btn--top"
                        onClick={() => navigate(-1)}
                    >
                        BACK
                    </button>
                    {/* NEXT EPISODE removed for now: the catalogue only has movies */}
                    {/* Movie title, between BACK and the subtitle size buttons */}
                    <h1 className="watch-view__title">{movieHeading(movie)}</h1>
                    {/* Subtitle size buttons sit up here, above the subtitles, so the
                        subtitle line can use up to 90% of the screen width */}
                    {subSettings.closedCaptions && (
                        <div className="watch-view__font-btns">
                            <button
                                type="button"
                                className="watch-view__btn watch-view__font-btn"
                                aria-label="Increase subtitle size"
                                disabled={subtitleSize >= subtitleMax}
                                onClick={growSubtitle}
                            >
                                <FontUpIcon className="watch-view__font-icon" />
                            </button>
                            <button
                                type="button"
                                className="watch-view__btn watch-view__font-btn"
                                aria-label="Decrease subtitle size"
                                disabled={subtitleSize <= SUBTITLE_SIZE.min}
                                onClick={shrinkSubtitle}
                            >
                                <FontDownIcon className="watch-view__font-icon" />
                            </button>
                        </div>
                    )}
                </header>

                <div className="watch-view__middle">
                    {subSettings.closedCaptions && hasStarted && subtitleText && (
                        <div className="watch-view__subtitle-area">
                            <div className="watch-view__subtitle-box" style={{ backgroundColor: bgColor }}>
                                <span
                                    className="watch-view__subtitle-text"
                                    style={{
                                        fontSize: `calc(5.2rem * ${subtitleSize})`,
                                        color: subtitleTextColor,
                                        textDecorationColor: subtitleTextColor,
                                        ...SUBTITLE_FONT_STYLES[subSettings.subtitleFont],
                                        textShadow:
                                            subSettings.ccBackground === "TRANSPARENT"
                                                ? "0 0.1rem 0.3rem rgba(0, 0, 0, 0.9)"
                                                : "none",
                                    }}
                                    aria-live="polite"
                                >
                                    {subtitleText}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Play bar + bottom row share one dark band down to the screen edge */}
                <div className="watch-view__controls" data-autohide>
                    <div className="watch-view__playbar">
                        <button
                            type="button"
                            className="watch-view__btn watch-view__play-btn"
                            aria-label={playing ? "Pause" : "Play"}
                            aria-keyshortcuts="Space"
                            onClick={togglePlay}
                        >
                            {playing ? (
                                <PauseIcon className="watch-view__play-icon" />
                            ) : (
                                <PlayIcon className="watch-view__play-icon" />
                            )}
                        </button>
                        <input
                            type="range"
                            className="watch-view__scrubber"
                            min={0}
                            max={duration}
                            step="any"
                            value={currentTime}
                            onChange={(e) => seekTo(Number(e.target.value))}
                            onKeyDown={handleScrubKey}
                            aria-label="Video position"
                            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
                            style={scrubStyle}
                        />
                        {/* Elapsed / total. Screen readers get the same from the
                            scrubber's value, so this copy is hidden from them. */}
                        <span className="watch-view__time" aria-hidden="true">
                            <FixedDigits text={formatClock(currentTime, duration)} />
                            <span className="watch-view__time-sep">/</span>
                            <FixedDigits text={formatClock(duration, duration)} />
                        </span>
                    </div>

                    <div className="watch-view__bottom-row">
                        <button
                            type="button"
                            className="watch-view__btn watch-view__btn--help"
                            aria-haspopup="dialog"
                            aria-keyshortcuts="`"
                            onClick={() => setHelpOpen(true)}
                        >
                            <span className="watch-view__fit-label">HELP</span>
                        </button>
                        <div className="watch-view__bottom-actions">
                            <button
                                type="button"
                                className="watch-view__btn watch-view__btn--action watch-view__btn--back15"
                                aria-keyshortcuts="ArrowLeft"
                                onClick={() => skip(-SKIP)}
                            >
                                <span className="watch-view__fit-label">BACK 15</span>
                                <span className="watch-view__fit-label">SECONDS</span>
                            </button>
                            <button
                                type="button"
                                className="watch-view__btn watch-view__btn--action watch-view__btn--fwd15"
                                aria-keyshortcuts="ArrowRight"
                                onClick={() => skip(SKIP)}
                            >
                                <span className="watch-view__fit-label">FORWARD 15</span>
                                <span className="watch-view__fit-label">SECONDS</span>
                            </button>
                            <button
                                type="button"
                                className="watch-view__btn watch-view__btn--action watch-view__btn--subs"
                                aria-haspopup="dialog"
                                onClick={() => setSubtitleSettingsOpen(true)}
                            >
                                <span className="watch-view__fit-label">SUBTITLE</span>
                                <span className="watch-view__fit-label">SETTINGS</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <SubtitleSettingsModal
                open={subtitleSettingsOpen}
                onClose={() => setSubtitleSettingsOpen(false)}
                settings={subSettings}
                onChange={(key, val) => {
                    setSubSettings((s) => ({ ...s, [key]: val }));
                    // A narrower-limit font: bring the size down to what fits.
                    if (key === "subtitleFont") {
                        const max = SUBTITLE_MAX_BY_FONT[val as SubtitleFont];
                        setSubtitleSize((size) => Math.min(size, max));
                    }
                }}
                onReset={() => {
                    setSubSettings(DEFAULT_SUBTITLE_SETTINGS);
                    setSubtitleSize(SUBTITLE_SIZE.default);
                }}
            />

            {/* HELP opens the accessibility settings */}
            <AccessibilityModal open={helpOpen} onOpen={() => setHelpOpen(true)} onClose={() => setHelpOpen(false)} />
        </div>
    );
}
