import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MOVIES, type Movie } from "../constants";
import { PlayIcon, PauseIcon } from "../components/Icons";
import "./WatchView.css";

/*
 * WatchView – the full-screen video player at /watch/:id.
 *
 * Implements the exact design from the mockup:
 *   • Top-left: BACK button
 *   • Top-right: NEXT EPISODE button
 *   • Center: Underlined subtitle sentence in a light box + [A^] and [Aˇ] size buttons
 *   • Player row: Rounded pill Play/Pause button + custom scrubber with rectangular thumb
 *   • Bottom row: HELP (under play button), BACK 15 SECONDS, FORWARD 15 SECONDS, SUBTITLE SETTINGS
 */

const DURATION = 120;
const SKIP = 15;

const SUBTITLE_LINES: { start: number; end: number; text: string }[] = [
    { start: 0, end: 12, text: "This a subtitle sentence" },
    { start: 12, end: 24, text: "Welcome to the accessible movie player" },
    { start: 24, end: 38, text: "Enjoy the show with fully adjustable controls" },
    { start: 38, end: 52, text: "You can increase or decrease subtitle size anytime" },
    { start: 52, end: 68, text: "Use the skip buttons to jump fifteen seconds" },
    { start: 68, end: 84, text: "Press HELP if you need assistance at any point" },
    { start: 84, end: 100, text: "Toggle subtitle visibility in settings" },
    { start: 100, end: 120, text: "Thank you for watching" },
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
    const [subtitlesVisible, setSubtitlesVisible] = useState(true);
    const [subtitleSettingsOpen, setSubtitleSettingsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);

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
                {subtitlesVisible && (
                    <div className="watch-view__subtitle-area">
                        <div className="watch-view__subtitle-box">
                            <span
                                className="watch-view__subtitle-text"
                                style={{ fontSize: `calc(3.2rem * ${subtitleSize})` }}
                                aria-live="polite"
                            >
                                {currentSub.text}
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
                            onClick={() => setHelpOpen((h) => !h)}
                            aria-label="Help"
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
                                onClick={() => setSubtitleSettingsOpen((o) => !o)}
                                aria-label="Subtitle settings"
                            >
                                <span>SUBTITLE</span>
                                <span>SETTINGS</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Subtitle Settings Dialog */}
                {subtitleSettingsOpen && (
                    <div className="watch-view__modal" role="dialog" aria-label="Subtitle Settings">
                        <h2 className="watch-view__modal-title">SUBTITLE SETTINGS</h2>
                        <label className="watch-view__modal-row">
                            <span>Show Subtitles</span>
                            <input
                                type="checkbox"
                                checked={subtitlesVisible}
                                onChange={(e) => setSubtitlesVisible(e.target.checked)}
                            />
                        </label>
                        <div className="watch-view__modal-row">
                            <span>Size Scale ({Math.round(subtitleSize * 100)}%)</span>
                            <input
                                type="range"
                                min={0.6}
                                max={2.2}
                                step={0.05}
                                value={subtitleSize}
                                onChange={(e) => setSubtitleSize(Number(e.target.value))}
                                aria-label="Subtitle font size"
                            />
                        </div>
                        <button
                            type="button"
                            className="watch-view__btn watch-view__modal-close"
                            onClick={() => setSubtitleSettingsOpen(false)}
                        >
                            CLOSE
                        </button>
                    </div>
                )}

                {/* Help Dialog */}
                {helpOpen && (
                    <div className="watch-view__modal" role="dialog" aria-label="Help">
                        <h2 className="watch-view__modal-title">HELP</h2>
                        <p className="watch-view__modal-text">
                            • Click <strong>Play / Pause</strong> or the progress bar to control playback.
                        </p>
                        <p className="watch-view__modal-text">
                            • Use <strong>BACK 15 SECONDS</strong> or <strong>FORWARD 15 SECONDS</strong> to jump in the video.
                        </p>
                        <p className="watch-view__modal-text">
                            • Use the <strong>A^</strong> and <strong>Aˇ</strong> buttons to adjust subtitle text size.
                        </p>
                        <button
                            type="button"
                            className="watch-view__btn watch-view__modal-close"
                            onClick={() => setHelpOpen(false)}
                        >
                            CLOSE
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
