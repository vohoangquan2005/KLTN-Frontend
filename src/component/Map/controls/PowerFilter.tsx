"use client";

import {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from "react";

import {
    Zap,
    X,
    LoaderCircle,
    MapPin,
    RotateCcw,
    PlugZap,
} from "lucide-react";

import type { Map as MapLibreMap } from "maplibre-gl";

import type {
    PowerOption,
    StationFeature,
} from "@/src/types/station";

import {
    fetchPowerOptions,
    fetchStationsByPower,
} from "@/src/component/Map/service/StationPowerService";

import {
    setStationLayerFilter,
} from "@/src/component/Map/layers/StationFilter";

import {
    formatPowerKw,
    getPowerTier,
} from "@/src/component/Map/utils/PowerUtils";

export interface PowerFilterRef {
    filterByPower: (powerKw: number) => Promise<void>;
    clearFilter: (silent?: boolean) => void;
}

interface PowerFilterProps {
    map: MapLibreMap | null;
    onStationSelect: (station: StationFeature) => void;
    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
    onFilterChange?: (active: boolean) => void;
}

const PowerFilter = forwardRef<PowerFilterRef, PowerFilterProps>(
    function PowerFilter(
        {
            map,
            onStationSelect,
            onNotification,
            onFilterChange,
        },
        ref
    ) {
    const [powerOptions, setPowerOptions] =
        useState<PowerOption[]>([]);

    const [loadingOptions, setLoadingOptions] =
        useState(true);

    const [optionsError, setOptionsError] =
        useState("");

    const [selectedPower, setSelectedPower] =
        useState<number | null>(null);

    const [filteredStations, setFilteredStations] =
        useState<StationFeature[]>([]);

    const [loadingStations, setLoadingStations] =
        useState(false);

    const [filterError, setFilterError] =
        useState("");

    const filterAbortRef =
        useRef<AbortController | null>(null);

    // ==========================================
    // 1. TẢI DANH SÁCH MỨC CÔNG SUẤT
    // ==========================================

    const loadPowerOptions = useCallback(
        async (signal?: AbortSignal) => {
            setLoadingOptions(true);
            setOptionsError("");

            try {
                const options = await fetchPowerOptions(signal);
                setPowerOptions(options);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === "AbortError"
                ) {
                    return;
                }

                setOptionsError(
                    error instanceof Error
                        ? error.message
                        : "Không thể tải danh sách công suất."
                );
            } finally {
                if (!signal?.aborted) {
                    setLoadingOptions(false);
                }
            }
        },
        []
    );

    useEffect(() => {
        const controller = new AbortController();
        void loadPowerOptions(controller.signal);

        return () => {
            controller.abort();
            filterAbortRef.current?.abort();
        };
    }, [loadPowerOptions]);

    // ==========================================
    // 2. CHỌN CÔNG SUẤT ĐỂ LỌC TRẠM SẠC
    // ==========================================

    const handleSelectPower = async (powerKw: number) => {
        if (!map) {
            onNotification(
                "warning",
                "Bản đồ chưa sẵn sàng. Vui lòng thử lại.",
                3000
            );
            return;
        }

        // Hủy yêu cầu lọc trước đó nếu còn đang chạy
        filterAbortRef.current?.abort();
        const controller = new AbortController();
        filterAbortRef.current = controller;

        setSelectedPower(powerKw);
        setLoadingStations(true);
        setFilterError("");
        onFilterChange?.(true);

        try {
            const data = await fetchStationsByPower(
                powerKw,
                controller.signal
            );

            if (controller.signal.aborted) return;

            const stations = data.features || [];
            const stationIds = stations.map(
                (station) => station.properties.id
            );

            setStationLayerFilter(map, "power", stationIds);
            setFilteredStations(stations);

            const powerLabel = formatPowerKw(powerKw);

            if (stations.length === 0) {
                onNotification(
                    "info",
                    `Không tìm thấy trạm sạc có công suất ${powerLabel}.`,
                    4000
                );
            } else {
                onNotification(
                    "success",
                    `Tìm thấy ${stations.length.toLocaleString("vi-VN")} trạm sạc có công suất ${powerLabel}.`,
                    4000
                );
            }
        } catch (error) {
            if (
                error instanceof Error &&
                error.name === "AbortError"
            ) {
                return;
            }

            const message =
                error instanceof Error
                    ? error.message
                    : "Đã xảy ra lỗi khi lọc trạm sạc theo công suất.";

            setFilterError(message);
            setFilteredStations([]);

            onNotification("error", message, 4000);
        } finally {
            if (!controller.signal.aborted) {
                setLoadingStations(false);
            }
        }
    };

    // ==========================================
    // 3. XÓA BỘ LỌC CÔNG SUẤT (NÚT X)
    // ==========================================

    const handleClearFilter = (silent = false) => {
        filterAbortRef.current?.abort();
        filterAbortRef.current = null;

        setSelectedPower(null);
        setFilteredStations([]);
        setFilterError("");
        setLoadingStations(false);
        onFilterChange?.(false);

        if (map) {
            setStationLayerFilter(map, "power", null);
        }

        if (!silent) {
            onNotification(
                "info",
                "Đã hiển thị lại toàn bộ trạm sạc.",
                3000
            );
        }
    };

    useImperativeHandle(ref, () => ({
        filterByPower: handleSelectPower,
        clearFilter: handleClearFilter,
    }));

    // ==========================================
    // 4. CHỌN TRẠM TỪ DANH SÁCH
    // ==========================================

    const handleStationClick = (station: StationFeature) => {
        onStationSelect(station);

        map?.flyTo({
            center: station.geometry.coordinates,
            zoom: 16,
            speed: 1.2,
            essential: true,
        });
    };

    // ==========================================
    // 5. GIAO DIỆN
    // ==========================================

    return (
        <div className="space-y-4">
            <p className="text-xs text-gray-500">
                Chọn mức công suất để chỉ hiển thị các trạm sạc hỗ trợ công suất đó trên bản đồ.
            </p>

            {/* Thanh hiển thị bộ lọc đang chọn + nút X */}
            {selectedPower !== null && (
                <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                        <Zap
                            size={16}
                            className="shrink-0 text-blue-600"
                        />

                        <span className="text-sm font-semibold text-blue-800">
                            Đang lọc: {formatPowerKw(selectedPower)}
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => handleClearFilter()}
                        title="Xóa lọc công suất"
                        aria-label="Xóa lọc công suất"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-gray-600 shadow-sm transition hover:bg-red-50 hover:text-red-600"
                    >
                        <X size={16} strokeWidth={2.5} />
                    </button>
                </div>
            )}

            {/* Chọn công suất */}
            {loadingOptions ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 py-8 text-sm text-gray-500">
                    <LoaderCircle
                        size={18}
                        className="animate-spin text-blue-600"
                    />
                    <span>Đang tải danh sách công suất...</span>
                </div>
            ) : optionsError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center">
                    <p className="text-sm text-red-600">
                        {optionsError}
                    </p>

                    <button
                        type="button"
                        onClick={() => void loadPowerOptions()}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm transition hover:bg-red-100"
                    >
                        <RotateCcw size={14} />
                        Thử lại
                    </button>
                </div>
            ) : powerOptions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center">
                    <PlugZap
                        size={28}
                        className="mx-auto text-gray-400"
                    />
                    <p className="mt-2 text-sm text-gray-600">
                        Chưa có dữ liệu công suất trạm sạc.
                    </p>
                </div>
            ) : (
                <div>
                    <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Chọn loại công suất
                        </span>

                        <span className="text-xs text-gray-400">
                            {powerOptions.length} mức
                        </span>
                    </div>

                    <div className="grid max-h-[260px] grid-cols-3 gap-1.5 overflow-y-auto pr-1">
                        {powerOptions.map((option) => {
                            const isSelected =
                                selectedPower === option.power_kw;
                            const tier = getPowerTier(option.power_kw);

                            return (
                                <button
                                    key={option.power_kw}
                                    type="button"
                                    onClick={() =>
                                        void handleSelectPower(
                                            option.power_kw
                                        )
                                    }
                                    className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition ${
                                        isSelected
                                            ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                                            : "border-gray-200 bg-white text-gray-800 hover:border-blue-400 hover:bg-blue-50"
                                    }`}
                                >
                                    <div className="flex w-full items-center justify-between gap-1">
                                        <span className="text-xs font-bold">
                                            {formatPowerKw(option.power_kw)}
                                        </span>

                                        <Zap
                                            size={12}
                                            className={
                                                isSelected
                                                    ? "text-white"
                                                    : tier.textClass
                                            }
                                        />
                                    </div>

                                    <span
                                        className={`mt-0.5 text-[10px] ${
                                            isSelected
                                                ? "text-blue-100"
                                                : "text-gray-500"
                                        }`}
                                    >
                                        {option.station_count.toLocaleString("vi-VN")}{" "}
                                        trạm
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Lỗi lọc */}
            {filterError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                    {filterError}
                </div>
            )}

            {/* Danh sách trạm phù hợp */}
            {selectedPower !== null && (
                <div className="border-t border-gray-200 pt-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-800">
                            Trạm sạc phù hợp
                        </h3>

                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
                            {filteredStations.length.toLocaleString("vi-VN")} trạm
                        </span>
                    </div>

                    {loadingStations ? (
                        <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500">
                            <LoaderCircle
                                size={18}
                                className="animate-spin text-blue-600"
                            />
                            <span>Đang lọc trạm sạc...</span>
                        </div>
                    ) : filteredStations.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center">
                            <MapPin
                                size={26}
                                className="mx-auto text-gray-300"
                            />
                            <p className="mt-2 text-sm text-gray-600">
                                Không có trạm sạc nào phù hợp.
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

                                        {station.properties.matched_ports !==
                                            undefined && (
                                            <p className="mt-1.5 text-xs font-medium text-blue-600">
                                                {station.properties.matched_ports}{" "}
                                                cổng •{" "}
                                                {formatPowerKw(selectedPower)}
                                            </p>
                                        )}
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

export default PowerFilter;

