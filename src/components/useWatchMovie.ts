import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { Movie } from "../constants";
import { useToast } from "./toast";

/** The error shown when a movie can't be played. */
export const CANT_PLAY = {
    title: "Playback error",
    message: "An error occurred while loading this movie. Please try again later or select another title.",
};

/** The error shown when a search fails (the test search "error"). */
export const SEARCH_ERROR = {
    title: "Search error",
    message: "An error occurred while searching. Please try again later or search for another title.",
};

/** The error shown when a genre can't be opened. */
export const CANT_OPEN_GENRE = {
    title: "Genre error",
    message: "An error occurred while loading this genre. Please try again later or select another genre.",
};

/**
 * WATCH: opens the player, or, for a movie that can't be played (e.g. the
 * test "Bugged Movie"), stays put and shows an error toast instead.
 */
export function useWatchMovie() {
    const navigate = useNavigate();
    const toast = useToast();
    return useCallback(
        (movie: Movie) => {
            if (movie.unplayable) {
                toast.error(CANT_PLAY.title, CANT_PLAY.message);
                return;
            }
            navigate(`/watch/${movie.id}`);
        },
        [navigate, toast],
    );
}
