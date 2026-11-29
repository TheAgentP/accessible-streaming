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

    useEffect(() => {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRec) {
            setSupported(true);
            const recognition = new SpeechRec();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = document.documentElement.lang || "en-US";

            recognition.onstart = () => {
                setListening(true);
            };

            recognition.onresult = (event: any) => {
                const transcript = event.results?.[0]?.[0]?.transcript;
                if (transcript) {
                    onResult(transcript);
                }
            };

            recognition.onerror = () => {
                setListening(false);
            };

            recognition.onend = () => {
                setListening(false);
            };

            recognitionRef.current = recognition;
        }

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.abort();
            }
        };
    }, [onResult]);

    const toggleListening = useCallback(() => {
        if (!recognitionRef.current) return;
        if (listening) {
            recognitionRef.current.stop();
        } else {
            try {
                recognitionRef.current.start();
            } catch {
                // If already active, restart
                recognitionRef.current.stop();
                recognitionRef.current.start();
            }
        }
    }, [listening]);

    return {
        supported,
        listening,
        toggleListening,
    };
}
