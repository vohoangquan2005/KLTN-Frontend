"use client";

import { useEffect, useRef, useState } from "react";

import { Map as MapLibreMap, Marker } from "maplibre-gl";

import { Search, MapPin, X } from "lucide-react";

import type {
    LocationResult,
    GeoapifyResponse,
    LocationSearchProps,
} from "@/src/types/location";

export default function LocationSearch({
    map,
}: LocationSearchProps) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<LocationResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [isOpen, setIsOpen] = useState(false);

    // Lưu marker tìm kiếm hiện tại
    const markerRef = useRef<Marker | null>(null);

    // Tránh tìm kiếm lại khi chọn địa điểm
    const skipSearchRef = useRef(false);

    const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;

    // Xóa marker khi component bị hủy
    useEffect(() => {
        return () => {
            markerRef.current?.remove();
            markerRef.current = null;
        };
    }, []);

    // Tìm kiếm địa điểm bằng Geoapify
    useEffect(() => {
        if (skipSearchRef.current) {
            skipSearchRef.current = false;
            return;
        }

        if (query.trim().length < 3) {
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
                    throw new Error("Không thể tìm kiếm địa điểm.");
                }

                const data: GeoapifyResponse = await response.json();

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

    // Chọn địa điểm từ danh sách gợi ý
    const handleSelectLocation = (location: LocationResult) => {
        if (!map) return;

        const coordinates: [number, number] = [
            location.lon,
            location.lat,
        ];

        // Di chuyển bản đồ đến địa điểm
        map.flyTo({
            center: coordinates,
            zoom: 15,
            speed: 1.2,
            essential: true,
        });

        // Xóa marker tìm kiếm cũ
        markerRef.current?.remove();

        // Tạo marker mới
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
    };

    // Xử lý khi nhấn Enter
    const handleKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (e.key === "Enter") {
            e.preventDefault();

            // Nếu đang có kết quả gợi ý, chọn kết quả đầu tiên
            if (results.length > 0) {
                handleSelectLocation(results[0]);
            }
        }
    };
    // Xóa nội dung tìm kiếm
    const handleClear = () => {
        setQuery("");
        setResults([]);
        setError("");
        setIsOpen(false);

        markerRef.current?.remove();
        markerRef.current = null;
    };

    return (
        <div className="absolute left-4 top-4 z-30 w-[380px] max-w-[calc(100%-32px)]">

            {/* Search input */}
            <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-lg">

                <Search
                    size={20}
                    strokeWidth={2}
                    className="shrink-0 text-gray-500"
                />

                <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => {
                        if (results.length > 0) {
                            setIsOpen(true);
                        }
                    }}
                    placeholder="Tìm kiếm địa điểm..."
                    className="w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
                />

                {loading && (
                    <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                )}

                {query && (
                    <button
                        type="button"
                        onClick={handleClear}
                        className="shrink-0 text-gray-400 transition hover:text-gray-700"
                        title="Xóa tìm kiếm"
                    >
                        <X size={18} strokeWidth={2} />
                    </button>
                )}
            </div>

            {/* Dropdown gợi ý */}
            {isOpen && results.length > 0 && (
                <div className="mt-2 overflow-hidden rounded-xl bg-white shadow-lg">

                    {results.map((location, index) => (
                        <button
                            key={location.place_id || index}
                            type="button"
                            onClick={() => handleSelectLocation(location)}
                            className="flex w-full items-start gap-3 border-b border-gray-100 px-4 py-3 text-left transition last:border-b-0 hover:bg-blue-50"
                        >
                            <MapPin
                                size={18}
                                strokeWidth={2}
                                className="mt-0.5 shrink-0 text-blue-600"
                            />

                            <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-800">
                                    {location.address_line1 ||
                                        location.formatted}
                                </p>

                                {location.address_line2 && (
                                    <p className="mt-1 text-xs text-gray-500">
                                        {location.address_line2}
                                    </p>
                                )}
                            </div>
                        </button>
                    ))}

                    <div className="border-t border-gray-100 px-4 py-2 text-right text-[10px] text-gray-400">
                        Powered by Geoapify
                    </div>
                </div>
            )}

            {/* Thông báo lỗi */}
            {error && (
                <div className="mt-2 rounded-lg bg-white px-4 py-3 text-sm text-red-500 shadow-lg">
                    {error}
                </div>
            )}

            {/* Không tìm thấy kết quả */}
            {isOpen &&
                !loading &&
                query.trim().length >= 3 &&
                results.length === 0 &&
                !error && (
                    <div className="mt-2 rounded-lg bg-white px-4 py-3 text-sm text-gray-500 shadow-lg">
                        Không tìm thấy địa điểm phù hợp.
                    </div>
                )}
        </div>
    );
}
