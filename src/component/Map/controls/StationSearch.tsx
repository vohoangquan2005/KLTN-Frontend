"use client";

import {
    useState,
} from "react";

import {
    Search,
    MapPin,
    X,
    Zap,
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
        <div className="absolute left-4 top-[76px] z-30 w-[380px] max-w-[calc(100%-32px)]">

            {/* Ô tìm kiếm */}
            <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-lg">

                <Zap
                    size={20}
                    strokeWidth={2}
                    className="shrink-0 text-blue-600"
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
                        className="shrink-0 text-gray-400 transition hover:text-gray-700"
                    >
                        <X size={18} />
                    </button>
                )}
            </div>

            {/* Danh sách kết quả */}
            {isOpen && results.length > 0 && (
                <div className="mt-2 max-h-[360px] overflow-y-auto rounded-xl bg-white shadow-lg">

                    {results.map((station) => (
                        <button
                            key={station.properties.id}
                            type="button"
                            onClick={() => handleSelectStation(station)}
                            className="flex w-full items-start gap-3 border-b border-gray-100 px-4 py-3 text-left transition last:border-b-0 hover:bg-blue-50"
                        >
                            <MapPin
                                size={18}
                                className="mt-0.5 shrink-0 text-blue-600"
                            />

                            <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-800">
                                    {station.properties.ten_tram}
                                </p>

                                <p className="mt-1 text-xs text-gray-500">
                                    {station.properties.dia_chi || "Chưa có địa chỉ"}
                                </p>
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* Đang tìm kiếm */}
            {isOpen && loading && (
                <div className="mt-2 rounded-lg bg-white px-4 py-3 text-sm text-gray-500 shadow-lg">
                    Đang tìm kiếm trạm sạc...
                </div>
            )}

            {/* Lỗi */}
            {isOpen && error && (
                <div className="mt-2 rounded-lg bg-white px-4 py-3 text-sm text-red-500 shadow-lg">
                    {error}
                </div>
            )}

            {/* Không có kết quả */}
            {isOpen &&
                !loading &&
                !error &&
                query.trim().length >= 2 &&
                results.length === 0 && (
                    <div className="mt-2 rounded-lg bg-white px-4 py-3 text-sm text-gray-500 shadow-lg">
                        Không tìm thấy trạm sạc phù hợp.
                    </div>
                )}
        </div>
    );
}