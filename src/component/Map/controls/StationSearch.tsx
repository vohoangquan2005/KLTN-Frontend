"use client";

import {
    useState,
} from "react";

import {
    MapPin,
    X,
    Zap,
    Search,
} from "lucide-react";

import type {
    StationFeature,
} from "@/src/types/station";

import {
    useStationSearch,
} from "@/src/component/Map/hooks/useStationSearch";

interface StationSearchProps {
    onStationSelect: (station: StationFeature) => void;
}

export default function StationSearch({
    onStationSelect,
}: StationSearchProps) {
    const [query, setQuery] = useState("");
    const [isOpen, setIsOpen] = useState(false);

    const {
        results,
        loading,
        error,
    } = useStationSearch(query);

    const handleSelectStation = (
        station: StationFeature
    ) => {
        onStationSelect(station);

        setQuery(station.properties.ten_tram);
        setIsOpen(false);
    };

    const handleClear = () => {
        setQuery("");
        setIsOpen(false);
    };

    const handleKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (e.key === "Enter") {
            e.preventDefault();

            if (results.length > 0) {
                handleSelectStation(results[0]);
            }
        }

        if (e.key === "Escape") {
            setIsOpen(false);
        }
    };

    return (
        <div className="space-y-4">
            <p className="text-xs text-gray-500">
                Tìm kiếm nhanh trạm sạc theo tên trạm hoặc địa chỉ (hỗ trợ có dấu và không dấu).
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
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setIsOpen(true)}
                    placeholder="Tìm trạm sạc theo tên hoặc địa chỉ..."
                    className="w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
                />

                {loading && (
                    <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                )}

                {query && (
                    <button
                        type="button"
                        onClick={handleClear}
                        title="Xóa tìm kiếm"
                        aria-label="Xóa tìm kiếm"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-red-600"
                    >
                        <X size={16} strokeWidth={2.5} />
                    </button>
                )}
            </div>

            {/* Danh sách kết quả */}
            {isOpen && results.length > 0 && (
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500">
                            Kết quả tìm kiếm
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
                            {results.length} trạm
                        </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        {results.map((station) => (
                            <button
                                key={station.properties.id}
                                type="button"
                                onClick={() => handleSelectStation(station)}
                                className="flex w-full items-start gap-3 border-b border-gray-100 px-3.5 py-3 text-left transition last:border-b-0 hover:bg-blue-50"
                            >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                                    <Zap size={16} />
                                </div>

                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-gray-800">
                                        {station.properties.ten_tram}
                                    </p>

                                    <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                                        {station.properties.dia_chi || "Chưa có địa chỉ"}
                                    </p>
                                </div>

                                <MapPin
                                    size={16}
                                    className="mt-0.5 shrink-0 text-gray-400"
                                />
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Đang tìm kiếm */}
            {isOpen && loading && (
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm text-gray-500">
                    Đang tìm kiếm trạm sạc...
                </div>
            )}

            {/* Lỗi */}
            {isOpen && error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-600">
                    {error}
                </div>
            )}

            {/* Không có kết quả */}
            {isOpen &&
                !loading &&
                !error &&
                query.trim().length >= 2 &&
                results.length === 0 && (
                    <div className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center">
                        <MapPin
                            size={26}
                            className="mx-auto text-gray-300"
                        />
                        <p className="mt-2 text-sm text-gray-600">
                            Không tìm thấy trạm sạc phù hợp.
                        </p>
                    </div>
                )}
        </div>
    );
}
