import { useEffect, useState } from "react";
import type { Language } from "./SubtitleSettingsModal";

/*
 * Subtitle files for real videos, in public/subtitles/:
 *
 *     <movie id>.<language code>.vtt   (or .srt)
 *     e.g. despicable-me.en.vtt, despicable-me.es.vtt
 *
 * WebVTT and SRT both work (same timing lines). If the chosen language has no
 * file, English is used instead, then a file with no language code
 * (<movie id>.srt / .vtt); if there's no file at all, the video plays
 * without subtitles.
 */

export type Cue = { start: number; end: number; text: string };

export const LANGUAGE_CODES: Record<Language, string> = {
    ENGLISH: "en",
    SPANISH: "es",
    FRENCH: "fr",
    GERMAN: "de",
};

// "01:02:03.456", "02:03.456" or SRT's "01:02:03,456" → seconds
function toSeconds(stamp: string): number {
    const parts = stamp.trim().replace(",", ".").split(":").map(Number);
    return parts.reduce((total, part) => total * 60 + part, 0);
}

const TIMING = /^\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/;

/** Reads a WebVTT or SRT file into cues. Formatting tags (<i>, {\an8}…) are dropped. */
export function parseSubtitles(source: string): Cue[] {
    const cues: Cue[] = [];
    const blocks = source.replace(/\r/g, "").split(/\n{2,}/);
    for (const block of blocks) {
        const lines = block.split("\n");
        const timingAt = lines.findIndex((line) => TIMING.test(line));
        if (timingAt < 0) continue; // header, NOTE, STYLE…
        const [, start, end] = lines[timingAt].match(TIMING)!;
        const text = lines
            .slice(timingAt + 1)
            .join("\n")
            .replace(/<[^>]+>/g, "")
            .replace(/\{\\[^}]+\}/g, "")
            .trim();
        if (text) cues.push({ start: toSeconds(start), end: toSeconds(end), text });
    }
    return cues.sort((a, b) => a.start - b.start);
}

/** The cue showing at `time`, if any. */
export function cueAt(cues: Cue[], time: number): Cue | undefined {
    return cues.find((cue) => time >= cue.start && time < cue.end);
}

// Fetches one file; null if it's missing. (Missing files come back as the
// app's index.html with status 200, both from Vite and from Vercel's rewrite.)
async function fetchCues(url: string, signal: AbortSignal): Promise<Cue[] | null> {
    try {
        const response = await fetch(url, { signal });
        if (!response.ok || (response.headers.get("content-type") ?? "").includes("text/html")) return null;
        const cues = parseSubtitles(await response.text());
        return cues.length ? cues : null;
    } catch {
        return null;
    }
}

/**
 * Loads the subtitles for a movie's video in the chosen language (falling
 * back to English). `cues` is empty while loading or when there's no file.
 */
export function useSubtitleFile(movieId: string, language: Language, enabled: boolean) {
    const [loaded, setLoaded] = useState<{ key: string; cues: Cue[]; language: Language | null }>({
        key: "",
        cues: [],
        language: null,
    });
    const key = `${movieId}:${language}`;

    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        (async () => {
            const tryLanguage = async (lang: Language) => {
                const base = `/subtitles/${movieId}.${LANGUAGE_CODES[lang]}`;
                return (
                    (await fetchCues(`${base}.vtt`, controller.signal)) ??
                    (await fetchCues(`${base}.srt`, controller.signal))
                );
            };
            let cues = await tryLanguage(language);
            let from: Language | null = cues ? language : null;
            if (!cues && language !== "ENGLISH") {
                cues = await tryLanguage("ENGLISH");
                if (cues) from = "ENGLISH";
            }
            // A file without a language code (e.g. despicable-me.srt) is the
            // default for any language that has no file of its own
            if (!cues) {
                const base = `/subtitles/${movieId}`;
                cues =
                    (await fetchCues(`${base}.vtt`, controller.signal)) ??
                    (await fetchCues(`${base}.srt`, controller.signal));
            }
            if (!controller.signal.aborted) setLoaded({ key, cues: cues ?? [], language: from });
        })();
        return () => controller.abort();
    }, [movieId, language, enabled, key]);

    // Ignore results for a different movie / language still in state
    const current = enabled && loaded.key === key;
    return { cues: current ? loaded.cues : [], language: current ? loaded.language : null };
}
