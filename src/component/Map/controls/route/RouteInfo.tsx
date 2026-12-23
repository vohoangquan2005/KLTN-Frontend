
// Hiển thị thông tin về tuyến đường và điều khiển dẫn đường
"use client";

import {
    Clock,
    Route,
    Play,
    Square,
    Navigation,
} from "lucide-react";

import type { RouteInfo as RouteInfoType } from "@/src/types/route";

import type {
    NavigationProgress,
} from "@/src/component/Map/utils/NavigationUtils";

interface RouteInfoProps {
    routeInfo: RouteInfoType | null;
    navigationActive: boolean;
    navigationProgress: NavigationProgress | null;
    onStartNavigation: () => void;
    onStopNavigation: () => void;
}

export default function RouteInfo({
    routeInfo,
    navigationActive,
    navigationProgress,
    onStartNavigation,
    onStopNavigation,
}: RouteInfoProps) {
    if (!routeInfo) {
        return null;
    }

    // Định dạng khoảng cách
    const formatDistance = (distance: number) => {
        if (distance < 1000) {
            return `${Math.round(distance)} m`;
        }

        return `${(distance / 1000).toFixed(1)} km`;
    };

    // Định dạng thời gian
    const formatTime = (time: number) => {
        const totalMinutes = Math.round(time / 60);

        if (totalMinutes < 60) {
            return `${totalMinutes} phút`;
        }

        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        return minutes > 0
            ? `${hours} giờ ${minutes} phút`
            : `${hours} giờ`;
    };

    // Tính phần trăm hoàn thành
    const progressPercentage = navigationProgress
        ? Math.min(
            100,
            Math.max(
                0,
                Math.round(navigationProgress.progressPercentage)
            )
        )
        : 0;

    return (
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">

            {/* Thông tin tổng quan tuyến đường */}
            <div className="grid grid-cols-2 gap-3">

                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                        <Route
                            size={20}
                            className="text-blue-600"
                        />
                    </div>

                    <div>
                        <p className="text-xs text-gray-500">
                            Khoảng cách
                        </p>

                        <p className="text-sm font-semibold text-gray-800">
                            {formatDistance(routeInfo.distance)}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                        <Clock
                            size={20}
                            className="text-green-600"
                        />
                    </div>

                    <div>
                        <p className="text-xs text-gray-500">
                            Thời gian dự kiến
                        </p>

                        <p className="text-sm font-semibold text-gray-800">
                            {formatTime(routeInfo.time)}
                        </p>
                    </div>
                </div>

            </div>

            {/* Tiến độ hành trình */}
            {navigationActive && navigationProgress && (
                <div className="mt-5 border-t border-gray-200 pt-4">

                    <div className="mb-3 flex items-center gap-2">
                        <Navigation
                            size={18}
                            className="text-blue-600"
                        />

                        <h3 className="text-sm font-semibold text-gray-800">
                            Tiến độ hành trình
                        </h3>
                    </div>

                    {/* Quãng đường đã đi và còn lại */}
                    <div className="grid grid-cols-2 gap-3">

                        <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">
                                Đã di chuyển
                            </p>

                            <p className="mt-1 text-base font-semibold text-blue-600">
                                {formatDistance(
                                    navigationProgress.traveledDistance
                                )}
                            </p>
                        </div>

                        <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">
                                Quãng đường còn lại
                            </p>

                            <p className="mt-1 text-base font-semibold text-green-600">
                                {formatDistance(
                                    navigationProgress.remainingDistance
                                )}
                            </p>
                        </div>

                    </div>

                    {/* Thanh tiến độ */}
                    <div className="mt-4">

                        <div className="mb-2 flex items-center justify-between">

                            <span className="text-xs font-medium text-gray-600">
                                Hoàn thành tuyến đường
                            </span>

                            <span className="text-sm font-bold text-blue-600">
                                {progressPercentage}%
                            </span>

                        </div>

                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">

                            <div
                                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                style={{
                                    width: `${progressPercentage}%`,
                                }}
                            />

                        </div>

                    </div>

                </div>
            )}

            {/* Điều khiển dẫn đường */}
            <div className="mt-4">

                {navigationActive ? (
                    <button
                        type="button"
                        onClick={onStopNavigation}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
                    >
                        <Square size={17} />
                        Kết thúc dẫn đường
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={onStartNavigation}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        <Play size={18} />
                        Bắt đầu dẫn đường
                    </button>
                )}

            </div>

        </div>
    );
}
