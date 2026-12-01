import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftIcon, MaskIcon } from "../components/Icons";
import AccessibilityModal from "../components/AccessibilityModal";
import "./NoResults.css";

type Props = {
    query: string;
    /** Spoken summary for screen readers / Narrator Mode */
    summary: string;
    /** The search bar, so the viewer can try again right here */
    searchBar: ReactNode;
};

/*
 * Shown at /search?q=… when nothing matches. A page of its own (no sidebar),
 * laid out like Genres / Discovery: BACK · SEARCH · ACCESSIBILITY header, the
 * search bar to try again, then what to try next and the two ways to browse.
 * Without the sidebar, GENRES and DISCOVERY appear only once, with a line
 * explaining each.
 */
export default function NoResults({ query, summary, searchBar }: Props) {
    const navigate = useNavigate();
    const [a11yOpen, setA11yOpen] = useState(false);

    return (
        <div className="no-results">
            <header className="no-results__header">
                <button
                    type="button"
                    className="btn btn--back no-results__back"
                    aria-label="Back to home"
                    onClick={() => navigate("/")}
                >
                    <ArrowLeftIcon className="btn--back__icon" />
                    BACK
                </button>
                <span className="no-results__header-title" aria-hidden="true">
                    SEARCH
                </span>
                <button
                    type="button"
                    className="btn btn--light no-results__a11y"
                    aria-haspopup="dialog"
                    aria-keyshortcuts="`"
                    onClick={() => setA11yOpen(true)}
                >
                    ACCESSIBILITY
                </button>
            </header>

            <div className="no-results__search">{searchBar}</div>

            {/* Announced on every search */}
            <p className="visually-hidden" role="status" aria-live="polite">
                {summary}
            </p>

            <main className="no-results__body" aria-labelledby="no-results-title">
                <h1 id="no-results-title" className="no-results__title">
                    No movies found for &ldquo;{query}&rdquo;
                </h1>
                <ul className="no-results__tips">
                    <li>Check the spelling, or try just part of the title (for example &ldquo;matrix&rdquo;).</li>
                    <li>Press the microphone and say the movie name.</li>
                    <li>Or, if you&rsquo;re not sure what to watch, browse instead:</li>
                </ul>

                <div className="no-results__browse">
                    <button
                        type="button"
                        className="btn btn--light no-results__browse-btn"
                        aria-describedby="browse-genres-info"
                        onClick={() => navigate("/genres")}
                    >
                        <span className="no-results__browse-label">
                            <MaskIcon className="no-results__browse-icon" />
                            GENRES
                        </span>
                        <span id="browse-genres-info" className="no-results__browse-info">
                            Pick a type of movie, like Comedy, Family or Science Fiction.
                        </span>
                    </button>
                    <button
                        type="button"
                        className="btn btn--light no-results__browse-btn"
                        aria-describedby="browse-discovery-info"
                        onClick={() => navigate("/discover")}
                    >
                        <span className="no-results__browse-label">DISCOVERY</span>
                        <span id="browse-discovery-info" className="no-results__browse-info">
                            See movies picked For You, Trending right now, and New ones.
                        </span>
                    </button>
                </div>
            </main>

            <AccessibilityModal open={a11yOpen} onOpen={() => setA11yOpen(true)} onClose={() => setA11yOpen(false)} />
        </div>
    );
}
