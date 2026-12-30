"use client";

import { useCallback, useEffect, useState } from "react";

import {
    Mic,
    MicOff,
    LoaderCircle,
    CheckCircle2,
    AlertCircle,
    Square,
} from "lucide-react";

import type {
    VoiceControlProps,
    VoiceStatus,
} from "@/src/types/voice";

import {
    useSpeechRecognition,
} from "@/src/component/Map/hooks/useSpeechRecognition";

import {
    VOICE_SAMPLE_COMMANDS,
    parseVoiceCommand,
} from "@/src/component/Map/utils/VoiceCommandUtils";

const STATUS_META: Record<
    VoiceStatus,
    { label: string; badgeClass: string }
> = {
    idle: {
        label: "Sẵn sàng",
        badgeClass: "bg-gray-100 text-gray-700",
    },
    listening: {
        label: "Đang nghe...",
        badgeClass: "bg-red-50 text-red-600",
    },
    processing: {
        label: "Đang xử lý...",
        badgeClass: "bg-blue-50 text-blue-600",
    },
    completed: {
        label: "Hoàn thành",
        badgeClass: "bg-emerald-50 text-emerald-700",
    },
    error: {
        label: "Lỗi",
        badgeClass: "bg-red-50 text-red-700",
    },
};

export default function VoiceControl({
    onExecuteCommand,
    onNotification,
    onListeningChange,
}: VoiceControlProps) {
    const [resultMessage, setResultMessage] = useState("");

    const handleFinalTranscript = useCallback(
        async (spokenText: string) => {
            setResultMessage("");
            const command = parseVoiceCommand(spokenText);

            try {
                const execution = await onExecuteCommand(command);

                setResultMessage(execution.message);

                if (execution.success) {
                    setStatus("completed");
                } else {
                    setStatus("error");
                    setErrorMessage(execution.message);
                }
            } catch (err) {
                const message =
                    err instanceof Error
                        ? err.message
                        : "Đã xảy ra lỗi khi thực hiện câu lệnh giọng nói.";
                setStatus("error");
                setErrorMessage(message);
                setResultMessage(message);
                onNotification?.("error", message, 4000);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [onExecuteCommand, onNotification]
    );

    const handleSpeechError = useCallback(
        (message: string) => {
            setResultMessage("");
            onNotification?.("error", message, 4000);
        },
        [onNotification]
    );

    const {
        isSupported,
        status,
        setStatus,
        transcript,
        errorMessage,
        setErrorMessage,
        startListening,
        stopListening,
    } = useSpeechRecognition({
        lang: "vi-VN",
        onFinalTranscript: (text) => {
            void handleFinalTranscript(text);
        },
        onError: handleSpeechError,
    });

    const isListening = status === "listening";
    const statusMeta = STATUS_META[status];

    useEffect(() => {
        onListeningChange?.(isListening);
    }, [isListening, onListeningChange]);

    const handleMicClick = () => {
        if (isListening) {
            stopListening();
            return;
        }

        setResultMessage("");
        startListening();
    };

    return (
        <div className="space-y-4">
            <p className="text-xs text-gray-500">
                Nhấn nút micro và nói câu lệnh tiếng Việt để điều khiển bản đồ nhanh chóng.
            </p>

            {!isSupported && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span>
                        Trình duyệt không hỗ trợ SpeechRecognition. Vui lòng sử dụng Chrome hoặc Microsoft Edge.
                    </span>
                </div>
            )}

            {/* Trạng thái & nút micro chính */}
            <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-slate-50 px-4 py-6 text-center">
                <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
                >
                    {statusMeta.label}
                </span>

                <button
                    type="button"
                    onClick={handleMicClick}
                    title={
                        isListening
                            ? "Dừng nhận diện giọng nói"
                            : "Bắt đầu nhận diện giọng nói"
                    }
                    aria-label={
                        isListening
                            ? "Dừng nhận diện giọng nói"
                            : "Bắt đầu nhận diện giọng nói"
                    }
                    className={`flex h-16 w-16 items-center justify-center rounded-full shadow-lg transition focus:outline-none focus:ring-4 ${
                        isListening
                            ? "animate-pulse bg-red-600 text-white ring-4 ring-red-200 hover:bg-red-700 focus:ring-red-300"
                            : "bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-200"
                    }`}
                >
                    {isListening ? (
                        <MicOff size={28} strokeWidth={2.2} />
                    ) : status === "processing" ? (
                        <LoaderCircle size={28} className="animate-spin" />
                    ) : (
                        <Mic size={28} strokeWidth={2.2} />
                    )}
                </button>

                <p className="text-xs font-medium text-gray-600">
                    {isListening
                        ? "Đang lắng nghe... Nhấn để dừng"
                        : "Nhấn vào biểu tượng micro để nói"}
                </p>

                {isListening && (
                    <button
                        type="button"
                        onClick={stopListening}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                    >
                        <Square size={12} fill="currentColor" />
                        Dừng nhận diện
                    </button>
                )}
            </div>

            {/* Nội dung đã nhận diện */}
            <div className="rounded-xl border border-gray-200 bg-white px-3.5 py-3">
                <p className="text-xs font-medium text-gray-500">
                    Nội dung bạn đã nói
                </p>
                <p className="mt-1 min-h-[20px] text-sm font-semibold text-gray-900">
                    {transcript
                        ? `"${transcript}"`
                        : isListening
                          ? "Hãy nói câu lệnh tiếng Việt..."
                          : "Chưa có nội dung nhận diện."}
                </p>
            </div>

            {/* Trạng thái xử lý */}
            {status === "processing" && (
                <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3.5 py-2.5 text-xs text-blue-700">
                    <LoaderCircle size={15} className="animate-spin" />
                    <span>Đang phân tích và thực hiện câu lệnh...</span>
                </div>
            )}

            {/* Kết quả thành công */}
            {status === "completed" && resultMessage && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    <CheckCircle2
                        size={16}
                        className="mt-0.5 shrink-0 text-emerald-600"
                    />
                    <span>{resultMessage}</span>
                </div>
            )}

            {/* Thông báo lỗi */}
            {status === "error" && (errorMessage || resultMessage) && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    <AlertCircle
                        size={16}
                        className="mt-0.5 shrink-0 text-red-600"
                    />
                    <span>{errorMessage || resultMessage}</span>
                </div>
            )}

            {/* Danh sách câu lệnh mẫu */}
            <div className="border-t border-gray-200 pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Câu lệnh mẫu
                </p>
                <ul className="space-y-1.5">
                    {VOICE_SAMPLE_COMMANDS.map((sample) => (
                        <li
                            key={sample}
                            className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-800"
                        >
                            <Mic size={13} className="shrink-0 text-blue-600" />
                            <span>“{sample}”</span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
