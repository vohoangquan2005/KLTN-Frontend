
"use client";

import { useState } from "react";

import {
    LoaderCircle,
    Search,
    RotateCcw,
    MapPin,
} from "lucide-react";

import type { Map as MapLibreMap } from "maplibre-gl";

import type { CurrentLocation } from "@/src/types/location";

import type {
    StationFeature,
    StationFeatureCollection,
} from "@/src/types/station";
import { setStationLayerFilter } from "../layers/StationFilter";

const BACKEND_API_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:3001";
const API_URL = `${BACKEND_API_URL}/stations/nearby`;

const STATIONS_LAYER_ID = "stations-layer";

const SEARCH_RADIUS_OPTIONS = [
    { label: "1 km", value: 1000 },
    { label: "3 km", value: 3000 },
    { label: "5 km", value: 5000 },
    { label: "10 km", value: 10000 },
    { label: "20 km", value: 20000 },
];

interface NearbyStationsButtonProps {
    map: MapLibreMap | null;
    location: CurrentLocation | null;

    onStationSelect: (station: StationFeature) => void;

    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
}

// Định dạng khoảng cách
function formatDistance(distance?: number) {
    if (distance === undefined || !Number.isFinite(distance)) {
        return "Không rõ khoảng cách";
    }

    if (distance < 1000) {
        return `${Math.round(distance)} m`;
    }

    return `${(distance / 1000).toFixed(2)} km`;
}

export default function NearbyStationsButton({
    map,
    location,
    onStationSelect,
    onNotification,
}: NearbyStationsButtonProps) {
    const [loading, setLoading] = useState(false);

    const [radius, setRadius] = useState(5000);

    const [isFiltering, setIsFiltering] = useState(false);

    const [nearbyStations, setNearbyStations] = useState<
        StationFeature[]
    >([]);

    // Tìm trạm sạc gần vị trí hiện tại
    const handleSearchNearby = async () => {
        if (!map || !location) {
            onNotification(
                "warning",
                "Vui lòng xác định vị trí hiện tại trước.",
                4000
            );
            return;
        }

        if (!map.isStyleLoaded()) {
            onNotification(
                "warning",
                "Bản đồ chưa sẵn sàng. Vui lòng thử lại.",
                4000
            );
            return;
        }

        if (!map.getLayer(STATIONS_LAYER_ID)) {
            onNotification(
                "error",
                "Không tìm thấy layer trạm sạc trên bản đồ.",
                4000
            );
            return;
        }

        setLoading(true);

        try {
            const params = new URLSearchParams({
                lat: String(location.latitude),
                lon: String(location.longitude),
                radius: String(radius),
            });

            const response = await fetch(
                `${API_URL}?${params.toString()}`
            );

            if (!response.ok) {
                throw new Error(
                    "Không thể tìm kiếm trạm sạc gần đây."
                );
            }

            const stationData: StationFeatureCollection =
                await response.json();

            if (!map.isStyleLoaded()) {
                return;
            }

            // Lấy danh sách ID trạm sạc
            const stationIds = stationData.features.map(
                (feature) => feature.properties.id
            );

            // Chỉ hiển thị các trạm thuộc phạm vi tìm kiếm
            setStationLayerFilter(map, "nearby", stationIds);

            // Sắp xếp trạm từ gần đến xa
            const sortedStations = [
                ...stationData.features,
            ].sort(
                (a, b) =>
                    (a.properties.distance_m ?? Infinity) -
                    (b.properties.distance_m ?? Infinity)
            );

            setNearbyStations(sortedStations);
            setIsFiltering(true);

            const total = sortedStations.length;
            const radiusKm = radius / 1000;

            if (total === 0) {
                onNotification(
                    "info",
                    `Không tìm thấy trạm sạc trong bán kính ${radiusKm} km.`,
                    5000
                );
                return;
            }

            onNotification(
                "success",
                `Tìm thấy ${total} trạm sạc trong bán kính ${radiusKm} km.`,
                5000
            );

        } catch (error) {
            console.error(error);

            onNotification(
                "error",
                error instanceof Error
                    ? error.message
                    : "Đã xảy ra lỗi khi tìm trạm sạc.",
                5000
            );
        } finally {
            setLoading(false);
        }
    };

    // Khôi phục toàn bộ trạm sạc
    const handleShowAllStations = () => {
        if (!map || !map.getLayer(STATIONS_LAYER_ID)) {
            return;
        }

        setStationLayerFilter(map, "nearby", null);

        setIsFiltering(false);
        setNearbyStations([]);

        onNotification(
            "success",
            "Đã hiển thị lại toàn bộ trạm sạc.",
            4000
        );
    };

    // Chọn trạm từ danh sách
    const handleSelectStation = (station: StationFeature) => {
        if (!map) return;

        onStationSelect(station);

        map.flyTo({
            center: station.geometry.coordinates,
            zoom: 16,
            speed: 1.2,
            essential: true,
        });
    };

    return (
        <>
            {/* Các nút điều khiển */}
            <div className="absolute right-4 top-32 z-30 flex items-center gap-2">

                {/* Chọn bán kính */}
                <select
                    value={radius}
                    onChange={(event) =>
                        setRadius(Number(event.target.value))
                    }
                    disabled={loading}
                    title="Chọn phạm vi tìm kiếm"
                    className="
                        h-10 rounded-lg
                        border border-gray-200
                        bg-white px-3
                        text-sm font-medium text-gray-700
                        shadow-md outline-none
                        hover:bg-gray-50
                        focus:border-blue-500
                        disabled:opacity-60
                    "
                >
                    {SEARCH_RADIUS_OPTIONS.map((option) => (
                        <option
                            key={option.value}
                            value={option.value}
                        >
                            {option.label}
                        </option>
                    ))}
                </select>

                {/* Nút tìm kiếm */}
                <button
                    type="button"
                    onClick={handleSearchNearby}
                    disabled={loading || !map}
                    title="Tìm trạm sạc gần tôi"
                    className="
                        flex h-10 w-10
                        items-center justify-center
                        rounded-lg border border-gray-200
                        bg-white text-gray-700
                        shadow-md transition
                        hover:bg-gray-100
                        disabled:cursor-not-allowed
                        disabled:opacity-60
                    "
                >
                    {loading ? (
                        <LoaderCircle
                            size={21}
                            className="animate-spin"
                        />
                    ) : (
                        <Search size={21} />
                    )}
                </button>

                {/* Khôi phục tất cả trạm */}
                {isFiltering && (
                    <button
                        type="button"
                        onClick={handleShowAllStations}
                        title="Hiển thị tất cả trạm sạc"
                        className="
                            flex h-10 w-10
                            items-center justify-center
                            rounded-lg border border-gray-200
                            bg-white text-gray-700
                            shadow-md transition
                            hover:bg-gray-100
                        "
                    >
                        <RotateCcw size={20} />
                    </button>
                )}
            </div>

            {/* Danh sách trạm sạc gần đây */}
            {isFiltering && (
                <div
                    className="
                        absolute left-4 top-32 z-30
                        flex w-[340px] max-w-[calc(100%-32px)]
                        max-h-[65vh] flex-col
                        overflow-hidden rounded-xl
                        border border-gray-200
                        bg-white shadow-xl
                    "
                >
                    {/* Tiêu đề */}
                    <div className="border-b border-gray-200 p-4">
                        <div className="flex items-center justify-between">
                            <h2 className="font-semibold text-gray-800">
                                Trạm sạc xung quanh
                            </h2>

                            <span className="
                                rounded-full bg-blue-50
                                px-2.5 py-1 text-xs
                                font-semibold text-blue-600
                            ">
                                {nearbyStations.length} trạm
                            </span>
                        </div>

                        <p className="mt-1 text-xs text-gray-500">
                            Trong bán kính {radius / 1000} km
                        </p>
                    </div>

                    {/* Nội dung danh sách */}
                    <div className="overflow-y-auto">
                        {nearbyStations.length === 0 ? (
                            <div className="p-6 text-center">
                                <MapPin
                                    size={30}
                                    className="mx-auto text-gray-300"
                                />

                                <p className="mt-2 text-sm font-medium text-gray-600">
                                    Không tìm thấy trạm sạc
                                </p>

                                <p className="mt-1 text-xs text-gray-400">
                                    Hãy thử tăng phạm vi tìm kiếm.
                                </p>
                            </div>
                        ) : (
                            nearbyStations.map((station, index) => (
                                <button
                                    key={station.properties.id}
                                    type="button"
                                    onClick={() =>
                                        handleSelectStation(station)
                                    }
                                    className="
                                        flex w-full items-start gap-3
                                        border-b border-gray-100
                                        p-3 text-left
                                        transition hover:bg-blue-50
                                    "
                                >
                                    {/* Số thứ tự */}
                                    <div className="
                                        flex h-8 w-8 shrink-0
                                        items-center justify-center
                                        rounded-full bg-blue-50
                                        text-sm font-semibold
                                        text-blue-600
                                    ">
                                        {index + 1}
                                    </div>

                                    {/* Thông tin trạm */}
                                    <div className="min-w-0 flex-1">
                                        <p className="
                                            text-sm font-semibold
                                            text-gray-800
                                        ">
                                            {station.properties.ten_tram}
                                        </p>

                                        <p className="
                                            mt-1 line-clamp-2
                                            text-xs text-gray-500
                                        ">
                                            {station.properties.dia_chi}
                                        </p>

                                        <p className="
                                            mt-2 text-xs
                                            font-semibold text-blue-600
                                        ">
                                            Cách vị trí của bạn:{" "}
                                            {formatDistance(
                                                station.properties.distance_m
                                            )}
                                        </p>
                                    </div>

                                    <MapPin
                                        size={18}
                                        className="mt-1 shrink-0 text-blue-500"
                                    />
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
