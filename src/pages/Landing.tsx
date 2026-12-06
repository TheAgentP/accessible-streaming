import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import FieldTip from "../components/FieldTip";
import { SEARCH_ERROR, useWatchMovie } from "../components/useWatchMovie";
import { useToast } from "../components/toast";
import { useHistoryState } from "../components/useHistoryState";
import { isErrorSearch } from "../search";
import { MicIcon, SpeakerIcon, StopIcon } from "../components/Icons";
import { useSpeech } from "../accessibility/useSpeech";
import { useVoiceSearch, voiceErrorMessage, VOICE_LISTENING_MESSAGE } from "../accessibility/useVoiceSearch";
import { MOVIES, movieHeading } from "../constants";
import "./Landing.css";

export default function Landing() {
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const searchInputRef = useRef<HTMLInputElement>(null);
    // Shown when SEARCH is pressed with an empty search box
    const [emptySearch, setEmptySearch] = useState(false);
    const descRef = useRef<HTMLDivElement>(null);
    const tts = useSpeech();

    // Which movie the featured card shows (NEXT / BACK step through MOVIES,
    // wrapping around at either end), and whether NEXT has been pressed: BACK
    // stays hidden until then (there's nothing to go back to on the first
    // movie shown). Kept in the page's history entry, so BACK from the player
    // returns to the same movie.
    const [browse, setBrowse] = useHistoryState("featured", { index: 0, hasGoneNext: false });
    const movieIndex = Math.min(browse.index, MOVIES.length - 1);
    const hasGoneNext = browse.hasGoneNext;
    const movie = MOVIES[movieIndex];
    const heading = movieHeading(movie);

    const showMovie = (step: number, wentNext = hasGoneNext) => {
        tts.stop(); // don't keep reading the previous movie's description
        setBrowse({ index: (movieIndex + step + MOVIES.length) % MOVIES.length, hasGoneNext: wentNext });
    };

    const handleBack = () => showMovie(-1);
    const handleNext = () => showMovie(1, true);

    // New movie: start its description from the top.
    useEffect(() => {
        descRef.current?.scrollTo({ top: 0 });
    }, [movieIndex]);

    // Reads the movie title and year, then each paragraph of the description.
    // Pressing the button again while it's reading stops it.
    const handleTextToSpeech = () => {
        if (tts.speaking) tts.stop();
        else tts.speak([heading, ...movie.description]);
    };

    // SEARCH opens the results page, best matches first (see search.ts).
    // Open the results page, or, for the test search "error", stay here and
    // show the search error toast.
    const toast = useToast();
    const runSearch = (text: string) => {
        if (isErrorSearch(text)) {
            toast.error(SEARCH_ERROR.title, SEARCH_ERROR.message);
            return;
        }
        navigate(`/search?q=${encodeURIComponent(text)}`);
    };

    // The search box is required: an empty search shows a tip under it instead.
    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        voice.clearError();
        if (!query.trim()) {
            setEmptySearch(true);
            searchInputRef.current?.focus();
            return;
        }
        runSearch(query.trim());
    };

    // Voice search: words appear in the box as they're heard, then the final
    // words are searched. Problems are explained in the tip under the box.
    const voice = useVoiceSearch({
        onInterim: (heard) => {
            setEmptySearch(false);
            setQuery(heard);
        },
        onResult: (spoken) => {
            setQuery(spoken);
            runSearch(spoken);
        },
    });
    const listening = voice.listening;

    // One tip under the box: listening, a voice problem, or "type a name"
    // The X hides the tip; the "Listening…" one stays hidden until the mic is
    // pressed again (the mic itself keeps listening)
    const [listeningTipHidden, setListeningTipHidden] = useState(false);
    const closeTip = () => {
        setEmptySearch(false);
        voice.clearError();
        if (listening) setListeningTipHidden(true);
        searchInputRef.current?.focus(); // the X disappears with the tip: keep focus in the box
    };

    const tip = listening
        ? listeningTipHidden
            ? null
            : VOICE_LISTENING_MESSAGE
        : voice.error
            ? voiceErrorMessage(voice.error)
            : emptySearch
                ? "Please type a movie name, or press the microphone and say it."
                : null;

    // Opens the player, or shows an error toast if the movie can't be played
    const watchMovie = useWatchMovie();
    const handleWatch = () => watchMovie(movie);

    return (
        <div className="layout">
            <Sidebar />

            <main className="landing">
                {/* noValidate: the app's own tip replaces the browser's small
                    "fill out this field" bubble, which is easy to miss on a TV */}
                <form className="search" role="search" noValidate onSubmit={handleSearch}>
                    <h1 className="search__title">
                        <label htmlFor="search-input">Search Movies</label>
                    </h1>
                    <div className="search__field">
                        <input
                            ref={searchInputRef}
                            id="search-input"
                            type="search"
                            required
                            aria-invalid={emptySearch || undefined}
                            aria-describedby={tip ? "search-required-tip" : undefined}
                            placeholder={listening ? "Listening..." : "Movie Name"}
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setEmptySearch(false);
                                voice.clearError();
                            }}
                        />
                        <button
                            type="button"
                            className={`search__mic ${listening ? "search__mic--listening" : ""}`}
                            aria-label={listening ? "Listening. Press to stop" : "Search by voice"}
                            aria-pressed={listening}
                            onClick={() => {
                                setEmptySearch(false);
                                setListeningTipHidden(false);
                                voice.toggleListening();
                            }}
                        >
                            <MicIcon className="search__mic-icon" />
                        </button>
                        <FieldTip id="search-required-tip" show={!!tip} quiet={voice.listening} onClose={closeTip}>
                            {tip}
                        </FieldTip>
                    </div>
                    <button type="submit" className="btn btn--outline search__submit">
                        SEARCH
                    </button>
                </form>

                <section className="featured" aria-labelledby="featured-title">
                    <div className="featured__poster">
                        <img
                            className="featured__poster-img"
                            src={movie.image}
                            alt={`${heading} movie image`}
                        />
                        {hasGoneNext && (
                            <button
                                type="button"
                                className="btn btn--light featured__back"
                                aria-label="Back to previous movie"
                                onClick={handleBack}
                            >
                                BACK
                            </button>
                        )}
                    </div>

                    <div className="featured__info">
                        <div className="featured__heading">
                            {/* aria-live: the new title is announced after NEXT / BACK
                                (by screen readers and Narrator Mode) */}
                            <h2 id="featured-title" className="featured__title" aria-live="polite">
                                {heading}
                            </h2>
                            <button
                                type="button"
                                className="btn btn--light featured__tts"
                                /* Names the action, so narrator / screen readers say
                                   "Read movie title, year, and description, button" or
                                   "Stop reading, button" */
                                aria-label={tts.speaking ? "Stop reading" : "Read movie title, year, and description"}
                                title={tts.supported ? undefined : "Text-to-speech isn't supported in this browser"}
                                disabled={!tts.supported}
                                onClick={handleTextToSpeech}
                            >
                                {tts.speaking ? (
                                    <StopIcon className="featured__tts-icon" />
                                ) : (
                                    <SpeakerIcon className="featured__tts-icon" />
                                )}
                            </button>
                        </div>

                        <div
                            ref={descRef}
                            className="featured__desc thin-scrollbar"
                            tabIndex={0}
                            role="region"
                            aria-label="Description"
                        >
                            {movie.description.map((p, i) => (
                                <p key={`${movie.id}-${i}`}>{p}</p>
                            ))}
                        </div>

                        <div className="featured__actions">
                            <button type="button" className="btn btn--light" onClick={handleWatch}>
                                WATCH
                            </button>
                            <button
                                type="button"
                                className="btn btn--light"
                                aria-label="Next movie"
                                onClick={handleNext}
                            >
                                NEXT
                            </button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
