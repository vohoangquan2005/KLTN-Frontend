"use client";

import { useEffect } from "react";

export type NotificationType =
    | "success"
    | "error"
    | "info"
    | "warning";

interface NotificationProps {
    type: NotificationType;
    message: string;
    onClose: () => void;
    duration?: number;
}

const notificationStyles = {
    success: {
        icon: "✓",
        color: "border-green-500",
        iconColor: "text-green-600",
    },
    error: {
        icon: "✕",
        color: "border-red-500",
        iconColor: "text-red-600",
    },
    info: {
        icon: "i",
        color: "border-blue-500",
        iconColor: "text-blue-600",
    },
    warning: {
        icon: "!",
        color: "border-yellow-500",
        iconColor: "text-yellow-600",
    },
};

export default function Notification({
    type,
    message,
    onClose,
    duration = 4000,
}: NotificationProps) {
    useEffect(() => {
        if (duration <= 0) return;

        const timer = setTimeout(onClose, duration);

        return () => clearTimeout(timer);
    }, [duration, onClose]);

    const style = notificationStyles[type];

    return (
        <div
            role={type === "error" ? "alert" : "status"}
            aria-live={type === "error" ? "assertive" : "polite"}
            className={`
                absolute top-5 right-5 z-50
                flex items-center gap-3
                min-w-[280px] max-w-[420px]
                rounded-lg border-l-4 ${style.color}
                bg-white px-4 py-3
                shadow-lg
                animate-in slide-in-from-right-5
            `}
        >
            <div
                className={`
                    flex h-8 w-8 shrink-0
                    items-center justify-center
                    rounded-full bg-gray-100
                    font-bold ${style.iconColor}
                `}
            >
                {style.icon}
            </div>

            <p className="flex-1 text-sm font-medium text-gray-800">
                {message}
            </p>

            <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-700"
                aria-label="Đóng thông báo"
            >
                ✕
            </button>
        </div>
    );
}
