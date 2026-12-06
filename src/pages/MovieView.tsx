import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import FieldTip from "../components/FieldTip";
import { MicIcon, SpeakerIcon, StopIcon } from "../components/Icons";
import { useSpeech } from "../accessibility/useSpeech";
import { useVoiceSearch, voiceErrorMessage, VOICE_LISTENING_MESSAGE } from "../accessibility/useVoiceSearch";
import { movieHeading, type Movie } from "../constants";
import { isErrorSearch, searchMovies } from "../search";
import NoResults from "./NoResults";
import { SEARCH_ERROR, useWatchMovie } from "../components/useWatchMovie";
import { useToast } from "../components/toast";
import { useHistoryState } from "../components/useHistoryState";
import "./MovieView.css";

/*
 * MovieView - search results ("HomePage Movie View" mockup), at /search?q=matrix
 * Movies whose title fuzzily matches the query, best match first, shown one
 * at a time with PREVIOUS / WATCH / NEXT.
 */
export default function MovieView() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const query = params.get("q") ?? "";
    const results = searchMovies(query);

    // Announced to screen readers / Narrator Mode on every search. One
    // permanent live region whose text changes: a freshly inserted one is
    // often not announced.
    const summary = !query.trim()
        ? "Type a movie name and press SEARCH."
        : results.length === 0
            ? `No movies found for "${query}". Check the spelling, or browse Genres or Discovery instead.`
            : `${results.length} ${results.length === 1 ? "movie matches" : "movies match"} "${query}", best match first.`;

    // New search from this page; the test search "error" shows the search
    // error toast instead (and stays on the current results).
    const toast = useToast();
    const runSearch = (text: string) => {
        if (isErrorSearch(text)) {
            toast.error(SEARCH_ERROR.title, SEARCH_ERROR.message);
            return;
        }
        navigate(`/search?q=${encodeURIComponent(text)}`);
    };

    // Opened at /search?q=error directly: back to where the viewer came from
    // (or Home), with the same toast.
    const cameFromApp = useLocation().key !== "default";
    const errorSearch = isErrorSearch(query);
    const bounced = useRef(false); // once only (React dev mode runs effects twice)
    useEffect(() => {
        if (!errorSearch || bounced.current) return;
        bounced.current = true;
        toast.error(SEARCH_ERROR.title, SEARCH_ERROR.message);
        if (cameFromApp) navigate(-1);
        else navigate("/", { replace: true });
    }, [errorSearch, cameFromApp, navigate, toast]);

    const searchBar = <SearchBar query={query} onSearch={runSearch} />;

    // Nothing matched: a separate page without the sidebar, so GENRES and
    // DISCOVERY aren't shown twice (see NoResults).
    if (query.trim() && results.length === 0) {
        return <NoResults query={query} summary={summary} searchBar={searchBar} />;
    }

    return (
        <div className="layout">
            <Sidebar showHome />

            <main className="movie-view">
                {/* Not keyed: it stays mounted across searches so keyboard focus
                    (e.g. on SEARCH) isn't lost; it updates its own text instead. */}
                {searchBar}

                <p className="visually-hidden" role="status" aria-live="polite">
                    {summary}
                </p>

                {/* Keyed by query: a new search starts at its best match with
                    PREVIOUS hidden again, and stops any reading-aloud. */}
                <ResultBrowser key={query} summary={summary} results={results} />
            </main>
        </div>
    );
}

function SearchBar({ query, onSearch }: { query: string; onSearch: (q: string) => void }) {
    const [text, setText] = useState(query);
    // When the search in the address changes (a new search, or Back / Forward),
    // show its text. Adjusting state during render, as React recommends for
    // syncing with a prop, rather than in an effect.
    const [shownQuery, setShownQuery] = useState(query);
    if (query !== shownQuery) {
        setShownQuery(query);
        setText(query);
    }

    const inputRef = useRef<HTMLInputElement>(null);
    // Shown when SEARCH is pressed with an empty search box
    const [emptySearch, setEmptySearch] = useState(false);

    // Voice search: words appear in the box as they're heard, then the final
    // words are searched. Problems are explained in the tip under the box.
    const voice = useVoiceSearch({
        onInterim: (heard) => {
            setEmptySearch(false);
            setText(heard);
        },
        onResult: (spoken) => {
            setText(spoken);
            onSearch(spoken);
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
        inputRef.current?.focus(); // the X disappears with the tip: keep focus in the box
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

    // The search box is required: an empty search shows a tip under it instead.
    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        voice.clearError();
        if (!text.trim()) {
            setEmptySearch(true);
            inputRef.current?.focus();
            return;
        }
        onSearch(text.trim());
    };

    return (
        // noValidate: the app's own tip replaces the browser's small
        // "fill out this field" bubble, which is easy to miss on a TV
        <form className="movie-view-search" role="search" noValidate onSubmit={handleSubmit}>
            <label htmlFor="movie-view-search-input" className="visually-hidden">
                Movie name
            </label>
            <div className="movie-view-search__field">
                <input
                    ref={inputRef}
                    id="movie-view-search-input"
                    type="search"
                    required
                    aria-invalid={emptySearch || undefined}
                    aria-describedby={tip ? "movie-view-search-required-tip" : undefined}
                    placeholder={listening ? "Listening..." : "Movie Name"}
                    value={text}
                    onChange={(e) => {
                        setText(e.target.value);
                        setEmptySearch(false);
                        voice.clearError();
                    }}
                />
                <button
                    type="button"
                    className={`movie-view-search__mic ${listening ? "movie-view-search__mic--listening" : ""}`}
                    aria-label={listening ? "Listening. Press to stop" : "Search by voice"}
                    aria-pressed={listening}
                    onClick={() => {
                        setEmptySearch(false);
                        setListeningTipHidden(false);
                        voice.toggleListening();
                    }}
                >
                    <MicIcon className="movie-view-search__mic-icon" />
                </button>
                <FieldTip id="movie-view-search-required-tip" show={!!tip} quiet={voice.listening} onClose={closeTip}>
                    {tip}
                </FieldTip>
            </div>
            <button type="submit" className="btn btn--outline movie-view-search__submit">
                SEARCH
            </button>
        </form>
    );
}

function ResultBrowser({ summary, results }: { summary: string; results: Movie[] }) {
    // Opens the player, or shows an error toast if the movie can't be played
    const watchMovie = useWatchMovie();
    const descRef = useRef<HTMLDivElement>(null);
    const tts = useSpeech();
    // Which result is shown, and whether NEXT has been pressed (PREVIOUS stays
    // hidden until then). Kept in the page's history entry, so BACK from the
    // player returns to the same movie.
    const [browse, setBrowse] = useHistoryState("results", { index: 0, hasGoneNext: false });
    const index = Math.min(browse.index, Math.max(0, results.length - 1));
    const hasGoneNext = browse.hasGoneNext;
    const movie = results[index];

    // Step through the results, wrapping around at either end.
    const step = (delta: number, wentNext = hasGoneNext) => {
        tts.stop();
        setBrowse({ index: (index + delta + results.length) % results.length, hasGoneNext: wentNext });
    };
    const handleNext = () => step(1, true);

    useEffect(() => {
        descRef.current?.scrollTo({ top: 0 });
    }, [index]);

    // No search yet (e.g. /search opened directly): just the prompt.
    if (!movie) {
        return (
            <section className="movie-view__card movie-view__card--empty" aria-label="Search results">
                <p>{summary}</p>
            </section>
        );
    }

    const heading = movieHeading(movie);
    const several = results.length > 1;

    const handleTextToSpeech = () => {
        if (tts.speaking) tts.stop();
        else tts.speak([heading, ...movie.description]);
    };

    return (
        <section className="movie-view__card" aria-label="Search results">
            <img className="movie-view__image" src={movie.image} alt={`${heading} movie image`} />

            <div className="movie-view__side">
                {/* aria-live: the new title is announced after PREVIOUS / NEXT */}
                <h1 className="movie-view__title" aria-live="polite">
                    {heading}
                </h1>
                <button
                    type="button"
                    className="btn btn--light movie-view__tts"
                    aria-label={tts.speaking ? "Stop reading" : "Read movie title, year, and description"}
                    title={tts.supported ? undefined : "Text-to-speech isn't supported in this browser"}
                    disabled={!tts.supported}
                    onClick={handleTextToSpeech}
                >
                    {tts.speaking ? (
                        <StopIcon className="movie-view__tts-icon" />
                    ) : (
                        <SpeakerIcon className="movie-view__tts-icon" />
                    )}
                </button>
            </div>

            <div
                ref={descRef}
                className="movie-view__desc thin-scrollbar"
                tabIndex={0}
                role="region"
                aria-label="Description"
            >
                {movie.description.map((p, i) => (
                    <p key={`${movie.id}-${i}`}>{p}</p>
                ))}
            </div>

            <div className="movie-view__actions">
                {several && hasGoneNext && (
                    <button type="button" className="btn btn--light" aria-label="Previous result" onClick={() => step(-1)}>
                        PREVIOUS
                    </button>
                )}
                <button type="button" className="btn btn--light" onClick={() => watchMovie(movie)}>
                    WATCH
                </button>
                {several && (
                    <button type="button" className="btn btn--light" aria-label="Next result" onClick={handleNext}>
                        NEXT
                    </button>
                )}
            </div>
        </section>
    );
}
