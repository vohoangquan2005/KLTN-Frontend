"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import type {
    SpeechRecognitionConstructor,
    SpeechRecognitionErrorEventLike,
    SpeechRecognitionEventLike,
    SpeechRecognitionInstance,
    VoiceStatus,
} from "@/src/types/voice";

interface UseSpeechRecognitionOptions {
    lang?: string;
    onFinalTranscript?: (transcript: string) => void;
    onError?: (message: string) => void;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
    if (typeof window === "undefined") return null;

    const win = window as Window & {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapSpeechError(errorCode: string): string {
    switch (errorCode) {
        case "not-allowed":
        case "service-not-allowed":
            return "Bạn chưa cấp quyền sử dụng micro. Vui lòng cho phép trình duyệt truy cập micro.";
        case "no-speech":
            return "Không phát hiện giọng nói. Vui lòng nhấn micro và nói lại.";
        case "audio-capture":
            return "Không tìm thấy thiết bị micro trên máy tính hoặc điện thoại của bạn.";
        case "network":
            return "Không thể kết nối dịch vụ nhận diện giọng nói của trình duyệt.";
        case "aborted":
            return "Đã dừng nhận diện giọng nói.";
        default:
            return "Không thể nhận diện giọng nói. Vui lòng thử lại.";
    }
}

export function useSpeechRecognition({
    lang = "vi-VN",
    onFinalTranscript,
    onError,
}: UseSpeechRecognitionOptions = {}) {
    const [isSupported, setIsSupported] = useState(true);
    const [status, setStatus] = useState<VoiceStatus>("idle");
    const [transcript, setTranscript] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
    const hasFinalResultRef = useRef(false);
    const manualStopRef = useRef(false);
    const callbacksRef = useRef({ onFinalTranscript, onError });
    callbacksRef.current = { onFinalTranscript, onError };

    useEffect(() => {
        setIsSupported(Boolean(getSpeechRecognitionConstructor()));
    }, []);

    const cleanupRecognition = useCallback(() => {
        const instance = recognitionRef.current;
        if (!instance) return;

        instance.onstart = null;
        instance.onresult = null;
        instance.onerror = null;
        instance.onend = null;

        try {
            instance.abort();
        } catch {
            // Bỏ qua lỗi khi abort phiên đã kết thúc
        }

        recognitionRef.current = null;
    }, []);

    const stopListening = useCallback(() => {
        const instance = recognitionRef.current;
        if (!instance) return;

        manualStopRef.current = true;
        try {
            instance.stop();
        } catch {
            cleanupRecognition();
            setStatus("idle");
        }
    }, [cleanupRecognition]);

    const startListening = useCallback(() => {
        const SpeechRecognitionCtor = getSpeechRecognitionConstructor();

        if (!SpeechRecognitionCtor) {
            const msg =
                "Trình duyệt của bạn không hỗ trợ nhận diện giọng nói (Web Speech API). Vui lòng dùng Chrome hoặc Edge.";
            setIsSupported(false);
            setStatus("error");
            setErrorMessage(msg);
            callbacksRef.current.onError?.(msg);
            return;
        }

        // Hủy phiên nhận diện cũ nếu còn đang mở
        cleanupRecognition();

        hasFinalResultRef.current = false;
        manualStopRef.current = false;
        setTranscript("");
        setErrorMessage("");

        const recognition = new SpeechRecognitionCtor();
        recognition.lang = lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
            setStatus("listening");
        };

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
            let interimText = "";
            let finalText = "";

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                const text = result[0]?.transcript ?? "";
                if (result.isFinal) {
                    finalText += text;
                } else {
                    interimText += text;
                }
            }

            const combined = (finalText || interimText).trim();
            if (combined) {
                setTranscript(combined);
            }

            if (finalText.trim()) {
                hasFinalResultRef.current = true;
                setStatus("processing");
                callbacksRef.current.onFinalTranscript?.(finalText.trim());
            }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
            // Người dùng chủ động bấm dừng thì không xem là lỗi nghiêm trọng
            if (event.error === "aborted" && manualStopRef.current) {
                setStatus("idle");
                return;
            }

            const msg = mapSpeechError(event.error);
            setStatus("error");
            setErrorMessage(msg);
            callbacksRef.current.onError?.(msg);
        };

        recognition.onend = () => {
            recognitionRef.current = null;

            if (!hasFinalResultRef.current) {
                setStatus((current) =>
                    current === "error" ? "error" : "idle"
                );
            }
        };

        recognitionRef.current = recognition;

        try {
            recognition.start();
        } catch {
            recognitionRef.current = null;
            const msg =
                "Không thể khởi động micro. Vui lòng thử lại.";
            setStatus("error");
            setErrorMessage(msg);
            callbacksRef.current.onError?.(msg);
        }
    }, [lang, cleanupRecognition]);

    const resetState = useCallback(() => {
        cleanupRecognition();
        setStatus("idle");
        setTranscript("");
        setErrorMessage("");
    }, [cleanupRecognition]);

    useEffect(() => {
        return () => {
            cleanupRecognition();
        };
    }, [cleanupRecognition]);

    return {
        isSupported,
        status,
        setStatus,
        transcript,
        errorMessage,
        setErrorMessage,
        startListening,
        stopListening,
        resetState,
    };
}
