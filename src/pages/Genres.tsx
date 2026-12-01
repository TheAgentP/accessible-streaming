import { useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import AccessibilityModal from "../components/AccessibilityModal";
import Scrollbar from "../components/Scrollbar";
import { ArrowLeftIcon } from "../components/Icons";
import { GENRES, isUnavailableGenre } from "../constants";
import { useToast } from "../components/toast";
import { CANT_OPEN_GENRE } from "../components/useWatchMovie";
import { useAccessibility } from "../accessibility/settings";
import "./Genres.css";

/**
 * Columns of genre cards for each Button Size. The cards always fill the
 * width; Button Size makes them taller, and once they're tall enough the
 * grid drops to fewer, wider cards: 3 up to normal size (42), 2 for 44-48,
 * 1 at the maximum (50).
 */
function columnsFor(buttonSize: number): number {
    if (buttonSize <= 42) return 3;
    if (buttonSize <= 48) return 2;
    return 1;
}

/** Length of a genre's longest word, used to fit its label to the tile (see Genres.css). */
const longestWord = (name: string) => Math.max(...name.split(/\s+/).map((w) => w.length));

export default function Genres() {
    const navigate = useNavigate();
    const gridRef = useRef<HTMLUListElement>(null);
    const [a11yOpen, setA11yOpen] = useState(false);
    const columns = columnsFor(useAccessibility().settings.buttonSize);

    const toast = useToast();

    // BACK always returns to the landing page.
    const handleBack = () => navigate("/");

    return (
        <div className="genres">
            <header className="genres__header">
                <button
                    type="button"
                    className="btn btn--back genres__back"
                    aria-label="Back to home"
                    onClick={handleBack}
                >
                    <ArrowLeftIcon className="btn--back__icon" />
                    BACK
                </button>
                <h1 className="genres__title">GENRES</h1>
                <button
                    type="button"
                    className="btn btn--light genres__a11y"
                    aria-haspopup="dialog"
                    aria-keyshortcuts="`"
                    onClick={() => setA11yOpen(true)}
                >
                    ACCESSIBILITY
                </button>
            </header>

            <main className="genres__body">
                <ul
                    ref={gridRef}
                    className="genres__grid hide-native-scrollbar"
                    style={{ "--columns": columns } as CSSProperties}
                    aria-label="Genres"
                >
                    {GENRES.map((genre) => (
                        <li key={genre.id}>
                            <Link
                                to={`/discover?genre=${genre.id}`} /* Discovery, filtered to this genre */
                                className="genres__tile"
                                style={{ "--chars": longestWord(genre.name) } as CSSProperties}
                                onClick={(e) => {
                                    // A genre that can't be opened: stay here, explain why
                                    if (isUnavailableGenre(genre.id)) {
                                        e.preventDefault();
                                        toast.error(CANT_OPEN_GENRE.title, CANT_OPEN_GENRE.message);
                                    }
                                }}
                            >
                                <span className="genres__tile-label">{genre.name}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <Scrollbar targetRef={gridRef} />
            </main>

            <AccessibilityModal open={a11yOpen} onOpen={() => setA11yOpen(true)} onClose={() => setA11yOpen(false)} />
        </div>
    );
}
