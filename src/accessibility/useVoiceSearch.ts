import { useCallback, useEffect, useRef, useState } from "react";

// Web Speech API interface for speech recognition in browsers (Chrome, Edge, Safari)
type SpeechRecognitionType = {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onstart: (() => void) | null;
    onresult: ((event: any) => void) | null;
    onerror: ((event: any) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionType;

declare global {
    interface Window {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
    }
}

/**
 * Hook for speech-to-text voice search using the Web Speech API.
 */
export function useVoiceSearch({ onResult }: { onResult: (text: string) => void }) {
    const [listening, setListening] = useState(false);
    const [supported, setSupported] = useState(false);
    const recognitionRef = useRef<SpeechRecognitionType | null>(null);
    const onResultRef = useRef(onResult);

    // Keep the callback ref up-to-date without re-triggering effect cleanup
    useEffect(() => {
        onResultRef.current = onResult;
    }, [onResult]);

    useEffect(() => {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
            setSupported(false);
            return;
        }

        setSupported(true);

        try {
            const recognition = new SpeechRec();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = document.documentElement.lang || "en-US";

            recognition.onstart = () => {
                setListening(true);
            };

            recognition.onresult = (event: any) => {
                let transcript = "";
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const result = event.results[i];
                    if (result?.[0]?.transcript) {
                        transcript += result[0].transcript;
                    }
                }
                const clean = transcript.trim();
                if (clean) {
                    onResultRef.current(clean);
                }
            };

            recognition.onerror = (event: any) => {
                console.warn("Speech recognition error:", event?.error);
                setListening(false);
            };

            recognition.onend = () => {
                setListening(false);
            };

            recognitionRef.current = recognition;
        } catch (err) {
            console.error("Failed to initialize SpeechRecognition:", err);
        }

        return () => {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.abort();
                } catch {
                    // Ignore cleanup abort error
                }
            }
        };
    }, []); // Empty dependency array: does not recreate/abort on re-renders!

    const toggleListening = useCallback(() => {
        const rec = recognitionRef.current;
        if (!rec) {
            if (!supported) {
                alert("Voice search is not supported by your browser. Please use Google Chrome, Microsoft Edge, or Safari.");
            }
            return;
        }

        if (listening) {
            try {
                rec.stop();
            } catch (err) {
                console.warn("Error stopping speech recognition:", err);
            }
            setListening(false);
        } else {
            try {
                rec.start();
            } catch {
                try {
                    rec.abort();
                    rec.start();
                } catch (err) {
                    console.warn("Error starting speech recognition:", err);
                    setListening(false);
                }
            }
        }
    }, [listening, supported]);

    return {
        supported,
        listening,
        toggleListening,
    };
}
