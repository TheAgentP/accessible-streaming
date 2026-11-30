import { useCallback, useEffect, useRef, useState } from "react";

/*
 * Voice search with the browser's Web Speech API (Chrome, Edge, Safari and
 * most Chromium-based TV browsers).
 *
 *   • While you speak, the words appear in the search box as they're heard
 *     (onInterim); when you stop, the final words are searched (onResult).
 *   • Anything that goes wrong (mic blocked, no mic, nothing heard, offline,
 *     unsupported browser) comes back as `error`, for the page to explain in
 *     plain words (see voiceErrorMessage) instead of failing silently.
 *   • Starting to listen stops any reading aloud (text-to-speech / Narrator
 *     Mode) so the app doesn't hear itself.
 */

// Minimal types for the parts of the Web Speech API used here
type SpeechAlternative = { transcript: string };
type SpeechResult = { isFinal: boolean; length: number; [index: number]: SpeechAlternative };
type SpeechResultEvent = { resultIndex: number; results: { length: number; [index: number]: SpeechResult } };
type SpeechErrorEvent = { error: string };

type SpeechRecognitionInstance = {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onstart: (() => void) | null;
    onresult: ((event: SpeechResultEvent) => void) | null;
    onerror: ((event: SpeechErrorEvent) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
    interface Window {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
    }
}

export type VoiceError = "unsupported" | "blocked" | "no-microphone" | "no-speech" | "offline" | "other";

/** What to tell the viewer for each problem. */
export function voiceErrorMessage(error: VoiceError): string {
    switch (error) {
        case "unsupported":
            return "Voice search doesn't work in this browser. Please type the movie name instead.";
        case "blocked":
            return "The microphone is blocked. Allow microphone access for this app in your browser settings, then try again.";
        case "no-microphone":
            return "No microphone was found. Check that one is connected, or type the movie name instead.";
        case "no-speech":
            return "Sorry, I didn't hear anything. Press the microphone and say the movie name.";
        case "offline":
            return "Voice search needs an internet connection. Please type the movie name instead.";
        default:
            return "Voice search stopped working. Please try again, or type the movie name.";
    }
}

/** Shown while listening. */
export const VOICE_LISTENING_MESSAGE = "Listening… say the name of a movie. Press the microphone again to stop.";

function toVoiceError(code: string): VoiceError {
    if (code === "not-allowed" || code === "service-not-allowed") return "blocked";
    if (code === "audio-capture") return "no-microphone";
    if (code === "no-speech") return "no-speech";
    if (code === "network") return "offline";
    return "other";
}

const SpeechRecognitionImpl: SpeechRecognitionConstructor | undefined =
    typeof window === "undefined" ? undefined : window.SpeechRecognition || window.webkitSpeechRecognition;

type Options = {
    /** The final words, once the viewer stops talking. */
    onResult: (text: string) => void;
    /** The words so far, while the viewer is still talking. */
    onInterim?: (text: string) => void;
};

export function useVoiceSearch({ onResult, onInterim }: Options) {
    const supported = !!SpeechRecognitionImpl;
    const [listening, setListening] = useState(false);
    const [error, setError] = useState<VoiceError | null>(null);
    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

    // Latest callbacks, without recreating the recogniser on every render
    const callbacks = useRef({ onResult, onInterim });
    useEffect(() => {
        callbacks.current = { onResult, onInterim };
    }, [onResult, onInterim]);

    useEffect(() => {
        if (!SpeechRecognitionImpl) return;
        let recognition: SpeechRecognitionInstance;
        try {
            recognition = new SpeechRecognitionImpl();
        } catch {
            return;
        }
        recognition.continuous = false; // one phrase, then search
        recognition.interimResults = true; // show words as they're heard
        recognition.lang = navigator.language || "en-US";

        recognition.onstart = () => {
            setError(null);
            setListening(true);
        };

        recognition.onresult = (event) => {
            let finalText = "";
            let interimText = "";
            for (let i = 0; i < event.results.length; i++) {
                const result = event.results[i];
                const words = result[0]?.transcript ?? "";
                if (result.isFinal) finalText += words;
                else interimText += words;
            }
            if (finalText.trim()) {
                callbacks.current.onResult(finalText.trim());
            } else if (interimText.trim()) {
                callbacks.current.onInterim?.(interimText.trim());
            }
        };

        recognition.onerror = (event) => {
            // "aborted" = we stopped it on purpose (unmount / toggling off)
            if (event.error !== "aborted") setError(toVoiceError(event.error));
            setListening(false);
        };

        recognition.onend = () => setListening(false);

        recognitionRef.current = recognition;
        return () => {
            recognition.onend = null;
            recognition.onerror = null;
            try {
                recognition.abort();
            } catch {
                // already stopped
            }
            recognitionRef.current = null;
        };
    }, []);

    const toggleListening = useCallback(() => {
        const recognition = recognitionRef.current;
        if (!recognition) {
            setError("unsupported");
            return;
        }
        if (listening) {
            try {
                recognition.stop(); // whatever was heard so far is still searched
            } catch {
                setListening(false);
            }
            return;
        }
        setError(null);
        // Don't let the app hear itself reading aloud
        window.speechSynthesis?.cancel();
        try {
            recognition.start();
        } catch {
            // Still finishing the previous session: reset and try once more
            try {
                recognition.abort();
                recognition.start();
            } catch {
                setError("other");
            }
        }
    }, [listening]);

    const clearError = useCallback(() => setError(null), []);

    return { supported, listening, error, toggleListening, clearError };
}
