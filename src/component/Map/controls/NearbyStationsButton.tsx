"use client";

import {
    forwardRef,
    useImperativeHandle,
    useState,
} from "react";

import {
    LoaderCircle,
    Search,
    X,
    MapPin,
    LocateFixed,
} from "lucide-react";

import type { Map as MapLibreMap } from "maplibre-gl";

import type { CurrentLocation } from "@/src/types/location";

import type {
    StationFeature,
    StationFeatureCollection,
} from "@/src/types/station";
import { setStationLayerFilter } from "../layers/StationFilter";

const BACKEND_API_URL =
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    "http://localhost:3001";
const API_URL = `${BACKEND_API_URL}/stations/nearby`;

const STATIONS_LAYER_ID = "stations-layer";

const SEARCH_RADIUS_OPTIONS = [
    { label: "1 km", value: 1000 },
    { label: "3 km", value: 3000 },
    { label: "5 km", value: 5000 },
    { label: "10 km", value: 10000 },
    { label: "20 km", value: 20000 },
];

export interface NearbyStationsButtonRef {
    searchNearby: () => Promise<void>;
    clearFilter: (silent?: boolean) => void;
}

interface NearbyStationsButtonProps {
    map: MapLibreMap | null;
    location: CurrentLocation | null;

    onStationSelect: (station: StationFeature) => void;

    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;

    onFilterChange?: (active: boolean) => void;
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

const NearbyStationsButton = forwardRef<
    NearbyStationsButtonRef,
    NearbyStationsButtonProps
>(function NearbyStationsButton(
    {
        map,
        location,
        onStationSelect,
        onNotification,
        onFilterChange,
    },
    ref
) {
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
                "Vui lòng nhấn nút định vị ở góc phải bản đồ để xác định vị trí hiện tại trước.",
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
            onFilterChange?.(true);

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
    const handleShowAllStations = (silent = false) => {
        if (map && map.getLayer(STATIONS_LAYER_ID)) {
            setStationLayerFilter(map, "nearby", null);
        }

        setIsFiltering(false);
        setNearbyStations([]);
        onFilterChange?.(false);

        if (!silent) {
            onNotification(
                "info",
                "Đã hiển thị lại toàn bộ trạm sạc.",
                3000
            );
        }
    };

    useImperativeHandle(ref, () => ({
        searchNearby: handleSearchNearby,
        clearFilter: handleShowAllStations,
    }));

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
        <div className="space-y-4">
            <p className="text-xs text-gray-500">
                Xác định vị trí hiện tại trên bản đồ và tìm các trạm sạc nằm trong bán kính mong muốn.
            </p>

            {/* Trạng thái vị trí hiện tại */}
            <div
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                    location
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
            >
                <LocateFixed size={16} className="shrink-0" />
                <span>
                    {location
                        ? `Đã xác định vị trí (${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)})`
                        : "Chưa xác định vị trí. Hãy nhấn nút định vị ở góc phải bản đồ."}
                </span>
            </div>

            {/* Chọn bán kính */}
            <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                    Bán kính tìm kiếm
                </label>

                <select
                    value={radius}
                    onChange={(event) =>
                        setRadius(Number(event.target.value))
                    }
                    disabled={loading}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 outline-none focus:border-blue-500 disabled:opacity-60"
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
            </div>

            {/* Nút hành động */}
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleSearchNearby}
                    disabled={loading || !map}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {loading ? (
                        <>
                            <LoaderCircle
                                size={16}
                                className="animate-spin"
                            />
                            Đang tìm...
                        </>
                    ) : (
                        <>
                            <Search size={16} />
                            Tìm trạm sạc gần tôi
                        </>
                    )}
                </button>

                {isFiltering && (
                    <button
                        type="button"
                        onClick={() => handleShowAllStations()}
                        title="Xóa lọc và hiển thị tất cả trạm sạc"
                        aria-label="Xóa lọc và hiển thị tất cả trạm sạc"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:bg-red-50 hover:text-red-600"
                    >
                        <X size={18} strokeWidth={2.5} />
                    </button>
                )}
            </div>

            {/* Danh sách trạm sạc gần đây */}
            {isFiltering && (
                <div className="border-t border-gray-200 pt-4">
                    <div className="mb-3 flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-800">
                                Trạm sạc xung quanh
                            </h3>
                            <p className="text-xs text-gray-500">
                                Trong bán kính {radius / 1000} km
                            </p>
                        </div>

                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
                            {nearbyStations.length} trạm
                        </span>
                    </div>

                    {nearbyStations.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center">
                            <MapPin
                                size={28}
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
                        <div className="space-y-2">
                            {nearbyStations.map((station, index) => (
                                <button
                                    key={station.properties.id}
                                    type="button"
                                    onClick={() =>
                                        handleSelectStation(station)
                                    }
                                    className="flex w-full items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 text-left transition hover:border-blue-400 hover:bg-blue-50"
                                >
                                    {/* Số thứ tự */}
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-600">
                                        {index + 1}
                                    </div>

                                    {/* Thông tin trạm */}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-gray-800">
                                            {station.properties.ten_tram}
                                        </p>

                                        <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                                            {station.properties.dia_chi}
                                        </p>

                                        <p className="mt-1.5 text-xs font-semibold text-blue-600">
                                            Cách vị trí của bạn:{" "}
                                            {formatDistance(
                                                station.properties.distance_m
                                            )}
                                        </p>
                                    </div>

                                    <MapPin
                                        size={16}
                                        className="mt-1 shrink-0 text-blue-500"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
});

export default NearbyStationsButton;
