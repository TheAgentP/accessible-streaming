import { useLocation, useNavigate } from "react-router-dom";

/**
 * State kept in this page's browser history entry instead of the component,
 * so it survives leaving the page and coming back with Back (e.g. WATCH, then
 * BACK from the player returns to the same movie). A new visit to the page
 * (a new search, another filter) starts again from `initial`.
 *
 * Keep everything a page needs in one value: each change replaces the entry.
 */
export function useHistoryState<T>(name: string, initial: T): [T, (value: T) => void] {
    const location = useLocation();
    const navigate = useNavigate();
    const state = (location.state ?? {}) as Record<string, unknown>;
    const value = name in state ? (state[name] as T) : initial;

    const setValue = (next: T) =>
        navigate(
            { pathname: location.pathname, search: location.search, hash: location.hash },
            { replace: true, state: { ...state, [name]: next } },
        );

    return [value, setValue];
}
