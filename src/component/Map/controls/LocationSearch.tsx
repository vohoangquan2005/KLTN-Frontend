"use client";

import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from "react";

import {
    Marker,
    type LngLatBoundsLike,
} from "maplibre-gl";

import {
    Search,
    MapPin,
    X,
    Zap,
} from "lucide-react";

import type {
    LocationResult,
    GeoapifyResponse,
    LocationSearchProps,
} from "@/src/types/location";

import type {
    StationFeature,
} from "@/src/types/station";

import {
    filterStationsByLocation,
    restoreAllStations,
} from "@/src/component/Map/layers/StationLayer";

const DEFAULT_MAP_CENTER: [number, number] = [106.5, 16];
const DEFAULT_MAP_ZOOM = 5;

export interface LocationSearchRef {
    clearFilter: (silent?: boolean) => void;
}

const LocationSearch = forwardRef<LocationSearchRef, LocationSearchProps>(
    function LocationSearch(
        {
            map,
            onStationSelect,
            onNotification,
            onFilterChange,
        },
        ref
    ) {
    const [query, setQuery] = useState("");

    const [results, setResults] =
        useState<LocationResult[]>([]);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    const [isOpen, setIsOpen] = useState(false);

    const [activeAreaLabel, setActiveAreaLabel] =
        useState<string | null>(null);

    const [filteredStations, setFilteredStations] =
        useState<StationFeature[]>([]);

    // Marker địa điểm đang được chọn
    const markerRef = useRef<Marker | null>(null);

    // Tránh tìm kiếm lại sau khi chọn địa điểm
    const skipSearchRef = useRef(false);

    const apiKey =
        process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;

    // ------------------------------------------
    // XÓA MARKER KHI COMPONENT BỊ HỦY
    // ------------------------------------------

    useEffect(() => {
        return () => {
            markerRef.current?.remove();
            markerRef.current = null;
        };
    }, []);

    // ------------------------------------------
    // TÌM KIẾM ĐỊA ĐIỂM BẰNG GEOAPIFY
    // ------------------------------------------

    useEffect(() => {
        if (skipSearchRef.current) {
            skipSearchRef.current = false;
            return;
        }

        if (query.trim().length < 2) {
            setResults([]);
            setError("");
            setLoading(false);
            return;
        }

        const controller = new AbortController();

        const timeout = setTimeout(async () => {
            try {
                setLoading(true);
                setError("");

                const params = new URLSearchParams({
                    text: query,
                    format: "json",
                    limit: "6",
                    lang: "vi",
                    filter: "countrycode:vn",
                    apiKey: apiKey || "",
                });

                const response = await fetch(
                    `https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`,
                    {
                        signal: controller.signal,
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        "Không thể tìm kiếm địa điểm."
                    );
                }

                const data: GeoapifyResponse =
                    await response.json();

                setResults(data.results || []);
                setIsOpen(true);
            } catch (err) {
                if (
                    err instanceof Error &&
                    err.name !== "AbortError"
                ) {
                    setError(err.message);
                    setResults([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 400);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [query, apiKey]);

    // ------------------------------------------
    // CHỌN ĐỊA ĐIỂM VÀ LỌC TRẠM THEO KHU VỰC
    // ------------------------------------------

    const handleSelectLocation = (
        location: LocationResult
    ) => {
        if (!map) {
            onNotification?.(
                "warning",
                "Bản đồ chưa sẵn sàng. Vui lòng thử lại.",
                3000
            );
            return;
        }

        const coordinates: [number, number] = [
            location.lon,
            location.lat,
        ];

        // Lọc trạm sạc theo khu vực địa điểm
        const matchedStations = filterStationsByLocation(
            map,
            location
        );

        setFilteredStations(matchedStations);
        setActiveAreaLabel(
            location.address_line1 || location.formatted
        );
        onFilterChange?.(true);

        // Căn khung bản đồ theo các trạm sạc tìm được
        if (matchedStations.length > 1) {
            const lngs = matchedStations.map(
                (station) => station.geometry.coordinates[0]
            );
            const lats = matchedStations.map(
                (station) => station.geometry.coordinates[1]
            );

            const bounds: LngLatBoundsLike = [
                [Math.min(...lngs), Math.min(...lats)],
                [Math.max(...lngs), Math.max(...lats)],
            ];

            map.fitBounds(bounds, {
                padding: 70,
                maxZoom: 14,
                duration: 1000,
            });
        } else if (matchedStations.length === 1) {
            map.flyTo({
                center: matchedStations[0].geometry.coordinates,
                zoom: 15,
                speed: 1.2,
                essential: true,
            });
        } else if (location.bbox) {
            map.fitBounds(
                [
                    [location.bbox.lon1, location.bbox.lat1],
                    [location.bbox.lon2, location.bbox.lat2],
                ],
                {
                    padding: 60,
                    maxZoom: 14,
                    duration: 1000,
                }
            );
        } else {
            map.flyTo({
                center: coordinates,
                zoom: 13,
                speed: 1.2,
                essential: true,
            });
        }

        // Xóa marker cũ
        markerRef.current?.remove();

        // Tạo marker địa điểm mới
        markerRef.current = new Marker({
            color: "#2563eb",
            scale: 1.1,
        })
            .setLngLat(coordinates)
            .addTo(map);

        // Cập nhật ô tìm kiếm
        skipSearchRef.current = true;
        setQuery(location.formatted);
        setResults([]);
        setIsOpen(false);
        setError("");

        const displayName =
            location.address_line1 || location.formatted;

        if (matchedStations.length === 0) {
            onNotification?.(
                "info",
                `Không tìm thấy trạm sạc tại khu vực ${displayName}.`,
                4000
            );
        } else {
            onNotification?.(
                "success",
                `Hiển thị ${matchedStations.length.toLocaleString("vi-VN")} trạm sạc tại khu vực ${displayName}.`,
                4000
            );
        }
    };

    // ------------------------------------------
    // XỬ LÝ PHÍM ENTER VÀ ESCAPE
    // ------------------------------------------

    const handleKeyDown = (
        event: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (event.key === "Enter") {
            event.preventDefault();

            if (results.length > 0) {
                handleSelectLocation(results[0]);
            }
        }

        if (event.key === "Escape") {
            setIsOpen(false);
        }
    };

    // ------------------------------------------
    // XÓA TÌM KIẾM VÀ KHÔI PHỤC BẢN ĐỒ
    // ------------------------------------------

    const handleClear = (silent = false) => {
        const hadActiveFilter = activeAreaLabel !== null;

        setQuery("");
        setResults([]);
        setError("");
        setIsOpen(false);
        setActiveAreaLabel(null);
        setFilteredStations([]);
        onFilterChange?.(false);

        // Xóa marker địa điểm
        markerRef.current?.remove();
        markerRef.current = null;

        // Khôi phục toàn bộ trạm sạc và đưa bản đồ về góc nhìn ban đầu
        if (map) {
            restoreAllStations(map);

            if (hadActiveFilter && !silent) {
                map.flyTo({
                    center: DEFAULT_MAP_CENTER,
                    zoom: DEFAULT_MAP_ZOOM,
                    speed: 1.2,
                    essential: true,
                });
            }
        }

        if (hadActiveFilter && !silent) {
            onNotification?.(
                "info",
                "Đã hiển thị lại toàn bộ trạm sạc.",
                3000
            );
        }
    };

    useImperativeHandle(ref, () => ({
        clearFilter: handleClear,
    }));

    // ------------------------------------------
    // CHỌN TRẠM TỪ DANH SÁCH KHU VỰC
    // ------------------------------------------

    const handleStationClick = (station: StationFeature) => {
        onStationSelect?.(station);

        map?.flyTo({
            center: station.geometry.coordinates,
            zoom: 16,
            speed: 1.2,
            essential: true,
        });
    };

    // ------------------------------------------
    // GIAO DIỆN
    // ------------------------------------------

    return (
        <div className="space-y-4">
            <p className="text-xs text-gray-500">
                Nhập tỉnh/thành phố, quận/huyện hoặc địa điểm để chỉ hiển thị các trạm sạc thuộc khu vực đó.
            </p>

            {/* Ô tìm kiếm */}
            <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 shadow-sm transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                <Search
                    size={18}
                    strokeWidth={2}
                    className="shrink-0 text-gray-500"
                />

                <input
                    type="text"
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => {
                        if (results.length > 0) {
                            setIsOpen(true);
                        }
                    }}
                    placeholder="Nhập địa điểm / khu vực..."
                    className="w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
                />

                {loading && (
                    <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                )}

                {(query || activeAreaLabel) && (
                    <button
                        type="button"
                        onClick={() => handleClear()}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-red-600"
                        title="Xóa tìm kiếm và đặt lại bản đồ"
                        aria-label="Xóa tìm kiếm và đặt lại bản đồ"
                    >
                        <X size={16} strokeWidth={2.5} />
                    </button>
                )}
            </div>

            {/* Danh sách địa điểm gợi ý */}
            {isOpen && results.length > 0 && (
                <div className="max-h-[320px] overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-md">
                    {results.map((location, index) => (
                        <button
                            key={location.place_id || index}
                            type="button"
                            onClick={() =>
                                handleSelectLocation(location)
                            }
                            className="flex w-full items-start gap-3 border-b border-gray-100 px-3.5 py-3 text-left transition last:border-b-0 hover:bg-blue-50"
                        >
                            <MapPin
                                size={17}
                                strokeWidth={2}
                                className="mt-0.5 shrink-0 text-blue-600"
                            />

                            <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-800">
                                    {location.address_line1 ||
                                        location.formatted}
                                </p>

                                {location.address_line2 && (
                                    <p className="mt-0.5 text-xs text-gray-500">
                                        {location.address_line2}
                                    </p>
                                )}

                                <p className="mt-0.5 text-xs text-gray-400">
                                    {[
                                        location.city,
                                        location.county,
                                        location.state,
                                    ]
                                        .filter(Boolean)
                                        .join(", ")}
                                </p>
                            </div>
                        </button>
                    ))}

                    <div className="border-t border-gray-100 px-3.5 py-2 text-right text-[10px] text-gray-400">
                        Powered by Geoapify
                    </div>
                </div>
            )}

            {/* Lỗi tìm kiếm */}
            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
                    {error}
                </div>
            )}

            {/* Không tìm thấy kết quả */}
            {isOpen &&
                !loading &&
                query.trim().length >= 2 &&
                results.length === 0 &&
                !error && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-500">
                        Không tìm thấy địa điểm phù hợp.
                    </div>
                )}

            {/* Kết quả trạm sạc theo khu vực đang lọc */}
            {activeAreaLabel && (
                <div className="border-t border-gray-200 pt-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-xs text-gray-500">
                                Khu vực đang lọc
                            </p>
                            <p className="truncate text-sm font-semibold text-gray-800">
                                {activeAreaLabel}
                            </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
                                {filteredStations.length.toLocaleString("vi-VN")}{" "}
                                trạm
                            </span>

                            <button
                                type="button"
                                onClick={() => handleClear()}
                                title="Xóa bộ lọc khu vực"
                                aria-label="Xóa bộ lọc khu vực"
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition hover:bg-red-50 hover:text-red-600"
                            >
                                <X size={15} strokeWidth={2.5} />
                            </button>
                        </div>
                    </div>

                    {filteredStations.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center">
                            <MapPin
                                size={26}
                                className="mx-auto text-gray-300"
                            />
                            <p className="mt-2 text-sm text-gray-600">
                                Không có trạm sạc trong khu vực này.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {filteredStations.map((station) => (
                                <button
                                    key={station.properties.id}
                                    type="button"
                                    onClick={() =>
                                        handleStationClick(station)
                                    }
                                    className="flex w-full items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 text-left transition hover:border-blue-400 hover:bg-blue-50"
                                >
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                                        <Zap size={16} />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-gray-800">
                                            {station.properties.ten_tram ||
                                                "Chưa có tên trạm"}
                                        </p>

                                        <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                                            {station.properties.dia_chi ||
                                                "Chưa có địa chỉ"}
                                        </p>
                                    </div>

                                    <MapPin
                                        size={16}
                                        className="mt-0.5 shrink-0 text-gray-400"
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

export default LocationSearch;
