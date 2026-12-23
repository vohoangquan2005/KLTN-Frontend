// Hiển thị danh sách các trạm sạc dọc tuyến đường, cho phép chọn trạm để xem chi tiết
"use client";

import {
    MapPin,
    Navigation,
    LoaderCircle,
    BatteryCharging,
} from "lucide-react";

import type { StationFeature } from "@/src/types/station";

interface RouteStationListProps {
    stations: StationFeature[];
    loading: boolean;
    onSelectStation: (station: StationFeature) => void;
}

export default function RouteStationList({
    stations,
    loading,
    onSelectStation,
}: RouteStationListProps) {
    return (
        <div className="mt-5">
            <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-800">
                    Trạm sạc dọc tuyến đường
                </h3>

                <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
                    {stations.length} trạm
                </span>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-8 text-gray-500">
                    <LoaderCircle
                        size={25}
                        className="animate-spin text-blue-500"
                    />

                    <p className="mt-2 text-sm">
                        Đang tìm trạm sạc dọc tuyến...
                    </p>
                </div>
            ) : stations.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-300 px-4 py-6 text-center">
                    <BatteryCharging
                        size={28}
                        className="mx-auto text-gray-400"
                    />

                    <p className="mt-2 text-sm font-medium text-gray-600">
                        Chưa có trạm sạc nào
                    </p>

                    <p className="mt-1 text-xs text-gray-400">
                        Không tìm thấy trạm sạc trong phạm vi đã chọn.
                    </p>
                </div>
            ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                    {stations.map((station) => (
                        <button
                            key={station.properties.id}
                            type="button"
                            onClick={() => onSelectStation(station)}
                            className="w-full rounded-lg border border-gray-200 bg-white p-3 text-left transition hover:border-blue-400 hover:bg-blue-50"
                        >
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100">
                                    <BatteryCharging
                                        size={19}
                                        className="text-blue-600"
                                    />
                                </div>

                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-gray-800">
                                        {station.properties.ten_tram}
                                    </p>

                                    <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                                        {station.properties.dia_chi}
                                    </p>

                                    {station.properties.distance_m !== undefined && (
                                        <p className="mt-2 flex items-center gap-1 text-xs font-medium text-blue-600">
                                            <Navigation size={13} />

                                            Cách tuyến đường{" "}
                                            {station.properties.distance_m < 1000
                                                ? `${Math.round(station.properties.distance_m)} m`
                                                : `${(station.properties.distance_m / 1000).toFixed(1)} km`}
                                        </p>
                                    )}
                                </div>

                                <MapPin
                                    size={17}
                                    className="shrink-0 text-gray-400"
                                />
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
